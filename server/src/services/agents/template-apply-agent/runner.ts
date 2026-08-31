import { ProjectModel } from '../../../models/Project.model';
import { CreditModel } from '../../../models/Credit.model';
import { TemplateModel } from '../../../models/Template.model';
import { createError } from '../../../middleware/error.middleware';
import { VideoDeliverableZSchema, type ActionContext } from '../states';
import {
  preRemapTemplate,
  formatRemapBriefing,
  deriveStructuralPrompt,
} from '../../template-apply.service';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import type { TemplateObject } from '@shared/types/template.types';
import { runTemplateApplyAgent } from './index';

export interface ApplyResult {
  video: any;
  summary: string;
  notes: ReturnType<typeof formatRemapBriefing>;
  tokensUsed: number;
}

/**
 * End-to-end template apply:
 *   1. Load user project + video + user's credit schema
 *   2. Load source built-in project + its credit schema (if any)
 *   3. Run deterministic pre-remap (name-based override + manifest retarget)
 *   4. Write the remapped video onto the user's project and persist — so the
 *      agent's tool handlers see the fresh state via their loadProjectVideo helper.
 *   5. Run the template-apply agent with a briefing that includes user credit
 *      summary + remap notes. The agent's tool calls persist their own changes.
 *   6. Reload + return the final video + a summary.
 */
export async function applyTemplateWithAgent(params: {
  userId: string;
  projectId: string;
  videoId: string;
  sourceProjectId: string;
}): Promise<ApplyResult> {
  const [userProject, sourceProject] = await Promise.all([
    ProjectModel.findOne({ _id: params.projectId, userId: params.userId }),
    ProjectModel.findOne({ _id: params.sourceProjectId, isBuiltIn: true }),
  ]);
  if (!userProject)   throw createError('Project not found', 404);
  if (!sourceProject) throw createError('Built-in template project not found', 404);

  const userVideo = (userProject.videos as any).id(params.videoId);
  if (!userVideo) throw createError('Video not found', 404);

  const sourceVideo = (sourceProject.videos as any)[0];
  if (!sourceVideo) throw createError('Built-in template has no video', 400);

  const [userCredit, sourceCredit] = await Promise.all([
    userProject.creditId
      ? CreditModel.findById(userProject.creditId).lean()
      : Promise.resolve(null),
    sourceProject.creditId
      ? CreditModel.findById(sourceProject.creditId).lean()
      : Promise.resolve(null),
  ]);

  // Determine baseTemplateId — source video stores it, either as ObjectId ref or embedded
  const srcBaseTemplateId = typeof sourceVideo.baseTemplateId === 'string'
    ? sourceVideo.baseTemplateId
    : sourceVideo.baseTemplateId?._id
      ? String(sourceVideo.baseTemplateId._id)
      : String(sourceVideo.baseTemplateId);

  // Fetch the source Template so we can read its authored (or auto-derived) applyPrompt
  // and, as a fallback, run deriveStructuralPrompt against the merged template.
  const srcTemplateDoc = await TemplateModel.findById(srcBaseTemplateId).lean();
  const authorPrompt = (srcTemplateDoc as any)?.applyPrompt?.trim?.() as string | undefined;

  // ── 1. Deterministic pre-remap ────────────────────────────────────────────
  const { video: remapped, notes } = preRemapTemplate(
    {
      sequences:            sourceVideo.sequences,
      freeElements:         sourceVideo.freeElements,
      layerOrder:           sourceVideo.layerOrder,
      templateModifications: sourceVideo.templateModifications,
      departmentOverrides:  sourceVideo.departmentOverrides,
      roleOverrides:        sourceVideo.roleOverrides,
      entryOverrides:       sourceVideo.entryOverrides,
    },
    sourceCredit as any,
    userCredit as any,
    { newBaseTemplateId: srcBaseTemplateId },
  );

  // ── 2. Persist pre-remap onto user's video ────────────────────────────────
  // Mutate the subdocument in place so the agent's handlers see it via loadProjectVideo.
  userVideo.sequences            = remapped.sequences;
  userVideo.freeElements         = remapped.freeElements;
  userVideo.layerOrder           = remapped.layerOrder;
  userVideo.templateModifications = remapped.templateModifications;
  userVideo.departmentOverrides  = remapped.departmentOverrides;
  userVideo.roleOverrides        = remapped.roleOverrides;
  userVideo.entryOverrides       = remapped.entryOverrides;
  if (remapped.baseTemplateId) userVideo.baseTemplateId = remapped.baseTemplateId;
  await userProject.save();

  // ── 3. Build the agent's briefing ─────────────────────────────────────────
  const briefingLines: string[] = [];
  briefingLines.push(`TEMPLATE APPLY TASK — refining "${sourceProject.projectName}" onto user's project.`);
  briefingLines.push('');

  // Author-intent section: prefer the persisted prompt (typed or backfilled).
  // Rare fallback for very old data with a still-empty prompt — derive on the fly.
  let intentPrompt = authorPrompt && authorPrompt.length > 0 ? authorPrompt : '';
  if (!intentPrompt) {
    const mergedSrcTemplate = mergeTemplate(
      (srcTemplateDoc ?? {}) as TemplateObject,
      (sourceVideo.templateModifications ?? {}) as Partial<TemplateObject>,
    );
    intentPrompt = deriveStructuralPrompt(
      { sequences: sourceVideo.sequences, freeElements: sourceVideo.freeElements },
      mergedSrcTemplate,
    );
  }
  if (intentPrompt) {
    briefingLines.push("=== TEMPLATE AUTHOR'S INTENT ===");
    briefingLines.push(intentPrompt);
    briefingLines.push('');
  }

  briefingLines.push('=== REMAP RESULTS ===');
  briefingLines.push(formatRemapBriefing(notes));
  briefingLines.push('');

  if (userCredit) {
    briefingLines.push('=== USER CREDIT SCHEMA (use these exact names for tools) ===');
    briefingLines.push(JSON.stringify(
      (userCredit as any).departments?.map((d: any) => ({
        department: d.name,
        roles: (d.roles ?? []).filter((r: any) => r.itemType !== 'text-block').map((r: any) => ({
          role: r.title,
          entries: (r.entries ?? []).filter((e: any) => e.itemType !== 'text-block').map((e: any) => e.name),
        })),
      })) ?? [],
      null,
      2,
    ));
    briefingLines.push('');
  }

  briefingLines.push('=== CURRENT VIDEO SEQUENCES (post-pre-remap; you can adjust these) ===');
  briefingLines.push(JSON.stringify(
    (remapped.sequences ?? []).map((s) => ({
      id:                s.id,
      type:              s.type,
      label:             s.label,
      durationInSeconds: s.durationInSeconds,
      manifestCount:     s.renderManifest?.length ?? 0,
      manifestPreview:   s.renderManifest?.slice(0, 5).map((m) => ({
        itemType: m.itemType,
        targetId: m.targetId,
        rowGroup: m.rowGroup,
        rowVariant: m.rowVariant,
      })),
    })),
    null,
    2,
  ));
  briefingLines.push('');
  briefingLines.push('Now refine the composition per your objectives, then emit one short summary sentence.');

  const briefing = briefingLines.join('\n');

  // ── 4. Invoke the agent ───────────────────────────────────────────────────
  const ctx: ActionContext = {
    projectId:  params.projectId,
    videoId:    params.videoId,
    creditId:   userProject.creditId ? String(userProject.creditId) : undefined,
    userId:     params.userId,
    userPrompt: 'Apply template',
    // Feed the freshly-remapped video state so agent tools that read from ctx
    // (should any need to) get the current shape.
    videoDeliverable: (() => {
      const reloadedRaw = (userProject.videos as any).id(params.videoId)?.toObject?.() ?? userVideo;
      return VideoDeliverableZSchema.safeParse(reloadedRaw).data;
    })(),
  };

  const agentResult = await runTemplateApplyAgent({ ctx, briefing });

  // ── 5. Reload final state ─────────────────────────────────────────────────
  const finalProject = await ProjectModel.findById(params.projectId).lean();
  const finalVideo   = (finalProject?.videos as any[])?.find(
    (v: any) => (v._id?.toString() || v.id) === params.videoId,
  );

  return {
    video:      finalVideo,
    summary:    agentResult.content || 'Template applied.',
    notes:      formatRemapBriefing(notes),
    tokensUsed: agentResult.tokensUsed,
  };
}
