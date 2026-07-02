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
  sequenceId: z.string().min(1),
  prompt:     z.string().min(1).max(2000),
});

const RefineSchema = z.object({
  projectId:  z.string().min(1),
  videoId:    z.string().min(1),
  sequenceId: z.string().min(1),
  message:    z.string().min(1).max(2000),
});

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

    const { projectId, videoId, sequenceId, prompt } = parsed.data;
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

    const sequences: any[] = videos[videoIdx].sequences ?? [];
    const seqIdx = sequences.findIndex((s: any) => s.id === sequenceId);
    if (seqIdx === -1) throw createError('Sequence not found', 404);
    if (sequences[seqIdx].type !== 'ai-html') throw createError('Sequence is not of type ai-html', 400);

    const sequence = sequences[seqIdx];

    // Build scene context so the AI knows duration, what credits appear, and director vision
    const [manifestSummary, referenceExamples] = await Promise.all([
      buildManifestSummary(sequence.renderManifest ?? [], (projectDoc as any).creditId),
      fetchReferenceExamples(prompt),
    ]);

    const ctx: SceneContext = {
      durationInSeconds: sequence.durationInSeconds,
      fps: 30,
      manifestSummary,
      directorBrief: (projectDoc as any).directorBrief ?? undefined,
      referenceExamples,
    };

    const { html, tokensUsed } = await generateAIHtmlScene(prompt, ctx);

    const base = `videos.${videoIdx}.sequences.${seqIdx}`;
    await ProjectModel.findByIdAndUpdate(projectId, {
      $set: { [`${base}.htmlConfig`]: { prompt, html } },
    });

    await incrementUsage(userId, 'aiCreditsUsed', tokensUsed).catch((e) =>
      console.error('[aiScene] incrementUsage failed:', e),
    );

    res.json({ success: true, htmlConfig: { prompt, html, chatHistory: [] } });
  } catch (error) {
    next(error);
  }
}

export async function refineScene(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = RefineSchema.safeParse(req.body);
    if (!parsed.success) throw createError(parsed.error.errors[0].message, 400);

    const { projectId, videoId, sequenceId, message } = parsed.data;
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

    const sequences: any[] = videos[videoIdx].sequences ?? [];
    const seqIdx = sequences.findIndex((s: any) => s.id === sequenceId);
    if (seqIdx === -1) throw createError('Sequence not found', 404);
    if (sequences[seqIdx].type !== 'ai-html') throw createError('Sequence is not of type ai-html', 400);

    const sequence = sequences[seqIdx];
    if (!sequence.htmlConfig?.html) {
      throw createError('Generate a scene first before refining', 400);
    }

    const [manifestSummary, referenceExamples] = await Promise.all([
      buildManifestSummary(sequence.renderManifest ?? [], (projectDoc as any).creditId),
      fetchReferenceExamples(message),
    ]);

    const ctx: SceneContext = {
      durationInSeconds: sequence.durationInSeconds,
      fps: 30,
      manifestSummary,
      directorBrief: (projectDoc as any).directorBrief ?? undefined,
      referenceExamples,
    };

    const existingHistory: any[] = sequence.htmlConfig.chatHistory ?? [];
    const { html, summary, tokensUsed } = await refineAIHtmlScene(
      message,
      sequence.htmlConfig.html,
      existingHistory,
      ctx,
    );

    const updatedHistory = [
      ...existingHistory,
      { role: 'user', text: message },
      { role: 'model', text: summary },
    ];

    const base = `videos.${videoIdx}.sequences.${seqIdx}`;
    await ProjectModel.findByIdAndUpdate(projectId, {
      $set: {
        [`${base}.htmlConfig`]: {
          prompt: sequence.htmlConfig.prompt,
          html,
          chatHistory: updatedHistory,
        },
      },
    });

    await incrementUsage(userId, 'aiCreditsUsed', tokensUsed).catch((e) =>
      console.error('[aiScene] incrementUsage failed:', e),
    );

    res.json({
      success: true,
      htmlConfig: { prompt: sequence.htmlConfig.prompt, html, chatHistory: updatedHistory },
    });
  } catch (error) {
    next(error);
  }
}
