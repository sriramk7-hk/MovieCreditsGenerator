import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ProjectModel } from '../models/Project.model';
import { CreditModel } from '../models/Credit.model';
import { createError } from '../middleware/error.middleware';
import { getPlanFeatures } from '../config/plans.config';
import { getUserUsage, incrementUsage } from '../utils/entitlements';
import { generateAIHtmlScene, refineAIHtmlScene, SceneContext } from '../services/agents/ai-scene-agent';
import { retrieveAISceneReferences } from '../services/embedding.service';
import { selectReferences } from '../services/agents/ai-scene-agent/html-references';

const GenerateSchema = z.object({
  projectId:  z.string().min(1),
  videoId:    z.string().min(1),
  sequenceId: z.string().optional(),
  overlayId:  z.string().optional(),
  prompt:     z.string().min(1).max(2000),
}).refine(v => !!v.sequenceId || !!v.overlayId, { message: 'sequenceId or overlayId is required' });

const RefineSchema = z.object({
  projectId:  z.string().min(1),
  videoId:    z.string().min(1),
  sequenceId: z.string().optional(),
  overlayId:  z.string().optional(),
  message:    z.string().min(1).max(2000),
}).refine(v => !!v.sequenceId || !!v.overlayId, { message: 'sequenceId or overlayId is required' });

// Resolve the target ai-html carrier (sequence OR overlay free element)
// and return the fields needed to read + write it.
function resolveTarget(
  video: any,
  sequenceId?: string,
  overlayId?: string,
): { kind: 'sequence' | 'overlay'; idx: number; item: any; basePath: string } | null {
  if (overlayId) {
    const overlays: any[] = video.freeElements ?? [];
    const idx = overlays.findIndex((f: any) => f.id === overlayId);
    if (idx === -1) return null;
    return { kind: 'overlay', idx, item: overlays[idx], basePath: `freeElements.${idx}` };
  }
  const sequences: any[] = video.sequences ?? [];
  const idx = sequences.findIndex((s: any) => s.id === sequenceId);
  if (idx === -1) return null;
  return { kind: 'sequence', idx, item: sequences[idx], basePath: `sequences.${idx}` };
}

/** Resolve the render manifest into a human-readable summary for the AI. */
async function buildManifestSummary(
  manifest: any[],
  creditId?: string | null,
): Promise<string | undefined> {
  if (!manifest || manifest.length === 0) return undefined;

  let creditDoc: any = null;
  if (creditId) {
    creditDoc = await CreditModel.findById(creditId).lean();
  }

  const sorted = [...manifest].sort((a: any, b: any) => a.order - b.order);
  const lines: string[] = [];

  for (const item of sorted) {
    if (item.itemType === 'text-block') {
      const text = item.textContent ? `"${item.textContent}"` : '(empty text block)';
      lines.push(`  • Text block: ${text}`);
    } else if (item.itemType === 'image') {
      lines.push(`  • Image element`);
    } else if (item.itemType === 'role' && creditDoc) {
      for (const dept of creditDoc.departments) {
        const role = dept.roles.find((r: any) => String(r._id) === item.targetId);
        if (!role) continue;
        const names = (role.entries as any[])
          .filter((e) => e.itemType !== 'text-block')
          .map((e) => (e.characterName ? `${e.name} as ${e.characterName}` : e.name))
          .filter(Boolean)
          .join(', ');
        lines.push(`  • Role: ${role.title} — ${names || '(no entries)'}`);
        break;
      }
    }
  }

  return lines.length > 0 ? lines.join('\n') : undefined;
}

/** Fetch the top 2 AI scene references matching the given prompt text. */
async function fetchReferenceExamples(
  promptText: string,
): Promise<{ name: string; html: string }[]> {
  try {
    const dbRefs = await retrieveAISceneReferences(promptText, 2);
    if (dbRefs.length > 0) {
      return dbRefs
        .filter((r) => r.htmlExample)
        .map((r) => ({ name: r.name, html: r.htmlExample! }));
    }
  } catch {
    // DB retrieval failed — fall through to static fallback
  }
  // Static keyword-matched fallback (always works without Atlas)
  return selectReferences(promptText, 2).map((r) => ({ name: r.name, html: r.html }));
}

export async function generateScene(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = GenerateSchema.safeParse(req.body);
    if (!parsed.success) throw createError(parsed.error.errors[0].message, 400);

    const { projectId, videoId, sequenceId, overlayId, prompt } = parsed.data;
    const userId = (req as any).userId as string;
    const plan   = (req as any).plan ?? 'free';

    // Quota check
    const [limits, usage] = await Promise.all([
      Promise.resolve(getPlanFeatures(plan)),
      getUserUsage(userId),
    ]);
    if (usage.aiCreditsUsed >= limits.monthlyAiCreditsAllowed) {
      throw createError(
        `AI credits exhausted. You have used all ${limits.monthlyAiCreditsAllowed.toLocaleString()} tokens for this month.`,
        429,
      );
    }

    const projectDoc = await ProjectModel.findOne({ _id: projectId, userId }).lean();
    if (!projectDoc) throw createError('Project not found', 404);

    const videos = (projectDoc as any).videos as any[];
    const videoIdx = videos.findIndex((v: any) => String(v._id) === videoId);
    if (videoIdx === -1) throw createError('Video not found', 404);

    const target = resolveTarget(videos[videoIdx], sequenceId, overlayId);
    if (!target) throw createError('AI scene target not found', 404);
    if (target.item.type !== 'ai-html') throw createError('Target is not of type ai-html', 400);

    const targetItem = target.item;
    const durationInSeconds =
      target.kind === 'sequence' ? targetItem.durationInSeconds : (targetItem.durationInSeconds ?? 5);

    // Build scene context so the AI knows duration, what credits appear, and director vision
    const [manifestSummary, referenceExamples] = await Promise.all([
      buildManifestSummary(targetItem.renderManifest ?? [], (projectDoc as any).creditId),
      fetchReferenceExamples(prompt),
    ]);

    const ctx: SceneContext = {
      durationInSeconds,
      fps: 30,
      manifestSummary,
      directorBrief: (projectDoc as any).directorBrief ?? undefined,
      referenceExamples,
    };

    // Build style context from the video's template modifications so the AI
    // can match the overall palette and typography of the production.
    const videoDoc = videos[videoIdx];
    const mods = videoDoc.templateModifications ?? {};
    const styleContextParts: string[] = [];
    if (mods.colors) {
      const colorEntries = Object.entries(mods.colors)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      styleContextParts.push(`Color palette — ${colorEntries}`);
    }
    if (mods.fonts?.primaryFont) {
      styleContextParts.push(`Primary font: ${mods.fonts.primaryFont}`);
    }
    if (styleContextParts.length > 0) {
      ctx.styleContext = styleContextParts.join('; ');
    }

    const { html, tokensUsed } = await generateAIHtmlScene(prompt, ctx);

    // Prepend prior version to history (cap at 5)
    const existingHistory: any[] = targetItem.htmlConfig?.history ?? [];
    const prevEntry = targetItem.htmlConfig?.html
      ? { html: targetItem.htmlConfig.html, prompt: targetItem.htmlConfig.prompt, timestamp: Date.now() }
      : null;
    const updatedHistory = prevEntry
      ? [prevEntry, ...existingHistory].slice(0, 5)
      : existingHistory.slice(0, 5);

    const base = `videos.${videoIdx}.${target.basePath}`;
    await ProjectModel.findByIdAndUpdate(projectId, {
      $set: { [`${base}.htmlConfig`]: { prompt, html, history: updatedHistory } },
    });

    await incrementUsage(userId, 'aiCreditsUsed', tokensUsed).catch((e) =>
      console.error('[aiScene] incrementUsage failed:', e),
    );

    res.json({ success: true, htmlConfig: { prompt, html, chatHistory: [], history: updatedHistory } });
  } catch (error) {
    next(error);
  }
}

export async function refineScene(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = RefineSchema.safeParse(req.body);
    if (!parsed.success) throw createError(parsed.error.errors[0].message, 400);

    const { projectId, videoId, sequenceId, overlayId, message } = parsed.data;
    const userId = (req as any).userId as string;
    const plan   = (req as any).plan ?? 'free';

    const [limits, usage] = await Promise.all([
      Promise.resolve(getPlanFeatures(plan)),
      getUserUsage(userId),
    ]);
    if (usage.aiCreditsUsed >= limits.monthlyAiCreditsAllowed) {
      throw createError(
        `AI credits exhausted. You have used all ${limits.monthlyAiCreditsAllowed.toLocaleString()} tokens for this month.`,
        429,
      );
    }

    const projectDoc = await ProjectModel.findOne({ _id: projectId, userId }).lean();
    if (!projectDoc) throw createError('Project not found', 404);

    const videos = (projectDoc as any).videos as any[];
    const videoIdx = videos.findIndex((v: any) => String(v._id) === videoId);
    if (videoIdx === -1) throw createError('Video not found', 404);

    const target = resolveTarget(videos[videoIdx], sequenceId, overlayId);
    if (!target) throw createError('AI scene target not found', 404);
    if (target.item.type !== 'ai-html') throw createError('Target is not of type ai-html', 400);

    const targetItem = target.item;
    if (!targetItem.htmlConfig?.html) {
      throw createError('Generate a scene first before refining', 400);
    }
    const durationInSeconds =
      target.kind === 'sequence' ? targetItem.durationInSeconds : (targetItem.durationInSeconds ?? 5);

    const [manifestSummary, referenceExamples] = await Promise.all([
      buildManifestSummary(targetItem.renderManifest ?? [], (projectDoc as any).creditId),
      fetchReferenceExamples(message),
    ]);

    const videoDoc2 = videos[videoIdx];
    const mods2 = videoDoc2.templateModifications ?? {};
    const styleCtxParts2: string[] = [];
    if (mods2.colors) {
      styleCtxParts2.push(`Color palette — ${Object.entries(mods2.colors).map(([k, v]) => `${k}: ${v}`).join(', ')}`);
    }
    if (mods2.fonts?.primaryFont) {
      styleCtxParts2.push(`Primary font: ${mods2.fonts.primaryFont}`);
    }

    const ctx: SceneContext = {
      durationInSeconds,
      fps: 30,
      manifestSummary,
      directorBrief: (projectDoc as any).directorBrief ?? undefined,
      referenceExamples,
      styleContext: styleCtxParts2.length > 0 ? styleCtxParts2.join('; ') : undefined,
    };

    const existingHistory: any[] = targetItem.htmlConfig.chatHistory ?? [];
    const { html, summary, tokensUsed } = await refineAIHtmlScene(
      message,
      targetItem.htmlConfig.html,
      existingHistory,
      ctx,
    );

    const updatedHistory = [
      ...existingHistory,
      { role: 'user', text: message },
      { role: 'model', text: summary },
    ];

    // Prepend prior version to history before overwriting (cap at 5)
    const priorHistory: any[] = targetItem.htmlConfig.history ?? [];
    const priorEntry = { html: targetItem.htmlConfig.html, prompt: targetItem.htmlConfig.prompt, timestamp: Date.now() };
    const newHistory = [priorEntry, ...priorHistory].slice(0, 5);

    const base = `videos.${videoIdx}.${target.basePath}`;
    await ProjectModel.findByIdAndUpdate(projectId, {
      $set: {
        [`${base}.htmlConfig`]: {
          prompt: targetItem.htmlConfig.prompt,
          html,
          chatHistory: updatedHistory,
          history: newHistory,
        },
      },
    });

    await incrementUsage(userId, 'aiCreditsUsed', tokensUsed).catch((e) =>
      console.error('[aiScene] incrementUsage failed:', e),
    );

    res.json({
      success: true,
      htmlConfig: { prompt: targetItem.htmlConfig.prompt, html, chatHistory: updatedHistory, history: newHistory },
    });
  } catch (error) {
    next(error);
  }
}
