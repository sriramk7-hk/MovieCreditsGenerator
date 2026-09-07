import { Request, Response, NextFunction } from 'express';
import { ProjectModel } from '../models/Project.model';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE, TemplateObject } from '../types/template.types';
import { v4 as uuidv4 } from 'uuid';
import { getPlanFeatures } from '../config/plans.config';
import { isDeveloperEmail } from '../middleware/developer.middleware';
import { cloneVideoComposition } from '@shared/utils/cloneVideoComposition';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { getUserUsage, incrementUsage } from '../utils/entitlements';
import { applyTemplateWithAgent } from '../services/agents/template-apply-agent/runner';
import {
  cloneCreditForTemplate,
  remapOverridesById,
  remapSequenceManifestIds,
  deriveStructuralPrompt,
} from '../services/template-apply.service';

type AuthRequest = Request & { userId: string; email?: string; plan: 'free' | 'basic' | 'pro' };

export async function createProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectName, creditId } = req.body;
    if (!projectName || !creditId) throw createError('projectName and creditId are required', 400);

    // Project quota check
    const limits = getPlanFeatures(authReq.plan ?? 'free');
    if (limits.maxProjects < 999) {
      const existingCount = await ProjectModel.countDocuments({ userId: authReq.userId });
      if (existingCount >= limits.maxProjects) {
        throw createError(
          `Project limit reached. Your ${limits.planName} plan allows up to ${limits.maxProjects} projects. Upgrade to Pro for unlimited projects.`,
          403,
        );
      }
    }

    const credit = await CreditModel.findById(creditId);
    if (!credit) throw createError('Credit not found', 404);

    const template = await TemplateModel.findOne({ isBuiltIn: true }) || { _id: null };

    // Create project with one default video deliverable
    const project = new ProjectModel({
      userId: authReq.userId,
      projectName,
      creditId,
      videos: [
        {
          videoName: 'Default Export',
          baseTemplateId: template._id,
          templateModifications: {},
          departmentOverrides: [],
          roleOverrides: [],
          entryOverrides: [],
          sequences: [
            {
              id: uuidv4(),
              type: 'scroll',
              durationInSeconds: 120,
              label: 'Credits Roll',
            },
          ],
        }
      ]
    });

    await project.save();

    res.status(201).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function listProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const projects = await ProjectModel.find({ userId: authReq.userId, status: 'active', isBuiltIn: { $ne: true } }).sort({ updatedAt: -1 }).populate('creditId', 'status totalEntries');
    res.status(200).json({ success: true, data: { projects } });
  } catch (error) {
    next(error);
  }
}

export async function getBuiltInProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Populate `creditId` so the templates gallery can inject the built-in's
    // own Credit into the preview store — `renderManifest.targetId` values in
    // the built-in's sequences reference the cloned Credit's role IDs (see
    // `cloneCreditForTemplate` in template-apply.service). Without this,
    // manifest-driven previews resolve to nothing.
    const projects = await ProjectModel.find({ isBuiltIn: true })
      .populate('videos.baseTemplateId')
      .populate('creditId')
      .sort({ createdAt: 1 });
    res.status(200).json({ success: true, data: { projects } });
  } catch (error) {
    next(error);
  }
}

export async function getProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId } = req.params;
    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId }).populate('creditId');
    if (!project) throw createError('Project not found', 404);
    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function addVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId } = req.params;
    const { videoName, baseTemplateId } = req.body;

    if (!videoName || !baseTemplateId) throw createError('videoName and baseTemplateId required', 400);

    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId });
    if (!project) throw createError('Project not found', 404);

    project.videos.push({
      videoName,
      baseTemplateId,
      templateModifications: {},
      departmentOverrides: [],
      roleOverrides: [],
      entryOverrides: [],
      sequences: [
        {
          id: uuidv4(),
          type: 'scroll',
          durationInSeconds: 120,
          label: 'Credits Roll',
        },
      ],
    } as any);

    await project.save();

    res.status(201).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function updateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId } = req.params;
    const { projectName, directorBrief } = req.body as { projectName?: string; directorBrief?: string };

    if (!projectName?.trim() && directorBrief === undefined) {
      throw createError('projectName or directorBrief is required', 400);
    }

    const $set: Record<string, unknown> = {};
    if (projectName?.trim()) $set.projectName = projectName.trim();
    if (directorBrief !== undefined) $set.directorBrief = directorBrief;

    const project = await ProjectModel.findOneAndUpdate(
      { _id: projectId, userId: authReq.userId },
      { $set },
      { new: true },
    );
    if (!project) throw createError('Project not found', 404);

    res.json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function getDeveloperStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const email = (req as AuthRequest).email ?? '';
    res.status(200).json({ success: true, data: { isDeveloper: isDeveloperEmail(email) } });
  } catch (error) {
    next(error);
  }
}

/**
 * Snapshot the current base template + modifications into a single fully-resolved
 * template Doc-shape ready for `new TemplateModel(...)`. Delegates the actual
 * merge to the shared `mergeTemplate` so render output and saved-template output
 * can't diverge for the same inputs. Returns the merged template alongside the
 * snapshot so callers can feed it to `deriveStructuralPrompt` without merging
 * a second time.
 */
function snapshotTemplate(
  base: Partial<TemplateObject>,
  mods: Partial<TemplateObject> | undefined,
  meta: { name: string; description?: string; genre?: string; applyPrompt?: string },
): { snapshot: Record<string, unknown>; merged: TemplateObject } {
  // Double-merge through DEFAULT_TEMPLATE first so required fields (colors.*,
  // spacing.*, layout.resolution.*) always have a value even when the DB base
  // template was persisted with holes (e.g. an older doc missing bottomPadding).
  // Without this fallback, `new TemplateModel({ ...snapshot })` blows up strict
  // schema validation with "spacing.bottomPadding: Path ... is required" and
  // friends.
  //
  // JSON round-trip both inputs first: `video.templateModifications` may be a
  // Mongoose subdocument whose schema paths are enumerable getters returning
  // `undefined` for unset fields. Spreading that into mergeObj *overwrites*
  // the DEFAULT_TEMPLATE values with undefined and re-breaks validation. The
  // round-trip drops all undefineds and detaches from the Mongoose wrapper.
  const basePlain: Partial<TemplateObject> = base ? JSON.parse(JSON.stringify(base)) : {};
  const modsPlain: Partial<TemplateObject> = mods ? JSON.parse(JSON.stringify(mods)) : {};
  const withDefaults = mergeTemplate(DEFAULT_TEMPLATE as TemplateObject, basePlain);
  const merged = mergeTemplate(withDefaults, modsPlain);
  const snapshot: Record<string, unknown> = {
    ...merged,
    name: meta.name,
    description: meta.description ?? merged.description ?? '',
    genre: meta.genre ?? merged.genre ?? 'custom',
    isBuiltIn: true,
  };
  if (meta.applyPrompt !== undefined) snapshot.applyPrompt = meta.applyPrompt;
  return { snapshot, merged };
}

export async function saveAsBuiltInProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { sourceProjectId, sourceVideoId, name, description, genre, applyPrompt } = req.body as {
      sourceProjectId?: string;
      sourceVideoId?: string;
      name?: string;
      description?: string;
      genre?: string;
      applyPrompt?: string;
    };

    if (!sourceProjectId || !sourceVideoId) throw createError('sourceProjectId and sourceVideoId are required', 400);
    if (!name?.trim()) throw createError('name is required', 400);

    const sourceProject = await ProjectModel.findOne({ _id: sourceProjectId, userId: authReq.userId });
    if (!sourceProject) throw createError('Source project not found', 404);

    const video = (sourceProject.videos as any).id(sourceVideoId);
    if (!video) throw createError('Source video not found', 404);

    const baseTemplate = await TemplateModel.findById(video.baseTemplateId);
    const baseTemplateObj = (baseTemplate?.toObject() ?? DEFAULT_TEMPLATE) as Partial<TemplateObject>;

    // Auto-derive an author-intent prompt from the source video's structure when
    // the developer didn't type one. Same helper is used by the backfill script.
    const typedPrompt = applyPrompt?.trim();
    const { snapshot, merged: mergedForPrompt } = snapshotTemplate(
      baseTemplateObj,
      video.templateModifications as Partial<TemplateObject> | undefined,
      { name: name.trim(), description, genre, applyPrompt: typedPrompt },
    );
    const resolvedPrompt = typedPrompt && typedPrompt.length > 0
      ? typedPrompt
      : deriveStructuralPrompt(
          { sequences: video.sequences, freeElements: video.freeElements },
          mergedForPrompt,
        );
    snapshot.applyPrompt = resolvedPrompt;

    // Always create a fresh Template document with a new unique _id — no overwrite path.
    const newTemplate = new TemplateModel({ ...snapshot, userId: undefined });
    // Diagnostic: log the resolved shape of the required subdocs before save.
    // If TemplateModel validation still complains about missing spacing/colors
    // fields, this shows exactly what the snapshot handed to the constructor.
    console.log('[saveAsBuiltInProject] snapshot subdocs:', {
      spacing: (snapshot as any).spacing,
      colors: (snapshot as any).colors,
      layoutResolution: (snapshot as any).layout?.resolution,
    });
    await newTemplate.save();

    // Clone the source project's credit into a fresh Credit doc owned by the built-in
    // project. Build an idMap so we can carry over overrides + renderManifest role
    // targetIds — otherwise the built-in's structure would land empty and the smart
    // apply's pre-remap would have nothing to name-match against.
    const sourceCredit = sourceProject.creditId
      ? await CreditModel.findById(sourceProject.creditId)
      : null;
    const { credit: clonedCredit, idMap } = sourceCredit
      ? await cloneCreditForTemplate(sourceCredit)
      : { credit: null, idMap: new Map<string, string>() };

    // Preserve renderManifest.targetId (resetCreditReferences=false) so the clone
    // keeps the source's targetIds; we then remap them through the idMap below.
    const clonedVideo = cloneVideoComposition(
      {
        sequences: video.sequences,
        freeElements: video.freeElements,
        layerOrder: video.layerOrder as any,
        templateModifications: {},
      },
      { newBaseTemplateId: String(newTemplate._id), regenerateIds: true, resetCreditReferences: false },
    );

    const sequencesForBuiltIn = idMap.size
      ? remapSequenceManifestIds(clonedVideo.sequences as any, idMap)
      : (clonedVideo.sequences ?? []);
    const departmentOverridesForBuiltIn = remapOverridesById(video.departmentOverrides as any, idMap);
    const roleOverridesForBuiltIn       = remapOverridesById(video.roleOverrides as any,       idMap);
    const entryOverridesForBuiltIn      = remapOverridesById(video.entryOverrides as any,      idMap);

    // Always create a fresh Project document with a new unique _id — no overwrite path.
    const created = new ProjectModel({
      userId: undefined,
      projectName: name.trim(),
      isBuiltIn: true,
      status: 'active',
      creditId: clonedCredit?._id,
      videos: [
        {
          videoName: 'Template Preview',
          baseTemplateId: newTemplate._id,
          // Preserve per-video style tweaks the user made on top of the base template
          // so they travel with the built-in and get reapplied on next apply.
          templateModifications: video.templateModifications ?? {},
          departmentOverrides:  departmentOverridesForBuiltIn,
          roleOverrides:        roleOverridesForBuiltIn,
          entryOverrides:       entryOverridesForBuiltIn,
          sequences:            sequencesForBuiltIn,
          freeElements:         clonedVideo.freeElements ?? [],
          layerOrder:           clonedVideo.layerOrder ?? [],
        } as any,
      ] as any,
    });
    await created.save();
    const savedProject = await ProjectModel.findById(created._id).populate('videos.baseTemplateId');

    res.status(201).json({
      success: true,
      data: {
        project: savedProject,
        templateId: String(newTemplate._id),
        projectId: String(created._id),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteBuiltInProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId } = req.params;
    const project = await ProjectModel.findOne({ _id: projectId, isBuiltIn: true });
    if (!project) throw createError('Built-in project not found', 404);

    const templateId = (project.videos?.[0] as any)?.baseTemplateId;
    await project.deleteOne();

    if (templateId) {
      const template = await TemplateModel.findById(templateId);
      if (template?.isBuiltIn) {
        const stillReferenced = await ProjectModel.exists({ 'videos.baseTemplateId': template._id });
        if (!stillReferenced) await template.deleteOne();
      }
    }

    res.status(200).json({ success: true, data: { deleted: projectId } });
  } catch (error) {
    next(error);
  }
}

export async function updateVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId, videoId } = req.params;
    const {
      templateModifications,
      departmentOverrides,
      roleOverrides,
      entryOverrides,
      freeElements,
      sequences,
      layerOrder,
      videoName,
      baseTemplateId,
      appliedLayoutPresetId,
    } = req.body;

    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId });
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    console.log(req.body)

    if (videoName !== undefined) video.videoName = videoName;
    if (baseTemplateId) video.baseTemplateId = baseTemplateId;
    if (templateModifications) video.templateModifications = templateModifications;
    if (departmentOverrides) video.departmentOverrides = departmentOverrides;
    if (roleOverrides) video.roleOverrides = roleOverrides;
    if (entryOverrides) video.entryOverrides = entryOverrides;
    if (freeElements !== undefined) video.freeElements = freeElements;
    if (sequences !== undefined) video.sequences = sequences;
    if (layerOrder !== undefined) video.layerOrder = layerOrder;
    if (appliedLayoutPresetId !== undefined) video.appliedLayoutPresetId = appliedLayoutPresetId;

    await project.save();

    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

// POST /projects/:projectId/videos/:videoId/apply-template
// Body: { sourceProjectId: string }
//
// AI-driven "smart" template apply. Runs a deterministic remap first (name-based
// override + manifest retarget), then invokes the template-apply-agent to refine
// the composition against the user's actual credit schema. Debits AI credits.
export async function applyTemplateSmart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId, videoId } = req.params;
    const { sourceProjectId } = req.body as { sourceProjectId?: string };
    if (!sourceProjectId) throw createError('sourceProjectId is required', 400);

    // AI quota check (same pattern as chat.controller.ts)
    const [limits, usage] = await Promise.all([
      Promise.resolve(getPlanFeatures(authReq.plan ?? 'free')),
      getUserUsage(authReq.userId),
    ]);
    if (usage.aiCreditsUsed >= limits.monthlyAiCreditsAllowed) {
      throw createError(
        `AI credits exhausted. You have used all ${limits.monthlyAiCreditsAllowed.toLocaleString()} tokens for this month.`,
        429,
      );
    }

    const result = await applyTemplateWithAgent({
      userId: authReq.userId,
      projectId: String(projectId),
      videoId:   String(videoId),
      sourceProjectId,
    });

    if (result.tokensUsed > 0) {
      await incrementUsage(authReq.userId, 'aiCreditsUsed', result.tokensUsed).catch((e) =>
        console.error('[applyTemplateSmart] aiCreditsUsed increment failed:', e),
      );
    }

    res.status(200).json({
      success: true,
      data: {
        video:      result.video,
        summary:    result.summary,
        notes:      result.notes,
        tokensUsed: result.tokensUsed,
      },
    });
  } catch (error) {
    next(error);
  }
}
