import { Request, Response, NextFunction } from 'express';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { calculateLayout, calculateSequenceLayout } from '../services/layout.service';
import { enqueueRenderJob } from '../services/render.service';
import { createError } from '../middleware/error.middleware';
import { TemplateObject } from '../types/template.types';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { v4 as uuidv4 } from 'uuid';
import { getPlanFeatures } from '../config/plans.config';
import { getUserUsage } from '../utils/entitlements';

type AuthRequest = Request & { userId: string; plan: 'free' | 'basic' | 'pro' };

/**
 * POST /api/render/start
 * Enqueue a render job for a given credit + template combination.
 */
export async function startRender(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId, videoId, outputFormat = 'mp4', codec = 'h264', audioUrl, audioDuration } = req.body as {
      projectId: string;
      videoId: string;
      outputFormat?: 'mp4' | 'mov';
      codec?: 'h264' | 'h265' | 'prores422' | 'prores4444';
      audioUrl?: string;
      audioDuration?: number;
    };

    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    // Plan validation — ProRes requires Pro
    if (authReq.plan !== 'pro' && (codec === 'prores422' || codec === 'prores4444')) {
      throw createError('ProRes codecs require a Pro plan', 403);
    }

    const project = await ProjectModel.findById(projectId).populate('creditId');
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    const credit = project.creditId as any; // Populated CreditDocument

    // Resolve template
    const dbTemplate = await TemplateModel.findById(video.baseTemplateId);
    if (!dbTemplate) throw createError('Base Template not found', 404);
    
    const template = mergeTemplate(dbTemplate.toObject() as unknown as TemplateObject, video.templateModifications);

    // Calculate layout — sequence mode or legacy single-composition mode
    const hasSequences = Array.isArray(video.sequences) && video.sequences.length > 0;
    const layout = hasSequences
      ? calculateSequenceLayout(video.sequences, template.layout.fps)
      : calculateLayout(
          credit.toObject() as Parameters<typeof calculateLayout>[0],
          template,
          audioDuration,
          {
            department: video.departmentOverrides,
            role: video.roleOverrides,
            entry: video.entryOverrides,
          }
        );

    const resolution = authReq.plan === 'pro'
      ? template.layout.resolution
      : { width: 1920 as const, height: 1080 as const };

    // Quota check — pre-flight before queueing
    const incomingMinutes = layout.totalDurationSeconds / 60;
    const [limits, usage] = await Promise.all([
      Promise.resolve(getPlanFeatures(authReq.plan)),
      getUserUsage(authReq.userId),
    ]);
    if (usage.renderMinutesUsed + incomingMinutes > limits.monthlyRenderMinutesAllowed) {
      const remaining = Math.max(0, limits.monthlyRenderMinutesAllowed - usage.renderMinutesUsed).toFixed(1);
      throw createError(
        `Render quota exceeded. This job needs ${incomingMinutes.toFixed(1)} min but you only have ${remaining} min remaining this month.`,
        403,
      );
    }

    const jobId = await enqueueRenderJob(
      {
        creditId: String(credit._id),
        projectId: String(project._id),
        videoId: String(video._id),
        templateId: String(video.baseTemplateId),
        outputFormat,
        codec,
        resolution,
        audioUrl,
        userId: authReq.userId,
        plan: authReq.plan,
        estimatedRenderMinutes: incomingMinutes,
        totalDurationFrames: layout.totalFrames,
        totalHeightPx: layout.totalHeightPx,
      },
      authReq.plan
    );

    res.status(202).json({
      success: true,
      data: {
        jobId,
        layout,
        message: layout.autoSwitchedToMultiColumn
          ? `⚠️ Auto-switched to ${layout.columns}-column layout to fit audio duration`
          : 'Render job queued successfully',
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/render/layout/:projectId/:videoId
 * Preview the calculated layout without starting a render.
 */
export async function previewLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId, videoId } = req.params;
    const { audioDuration } = req.query as { audioDuration?: string };

    const project = await ProjectModel.findById(projectId).populate('creditId');
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    const credit = project.creditId as any;

    const dbTemplate = await TemplateModel.findById(video.baseTemplateId);
    if (!dbTemplate) throw createError('Base Template not found', 404);

    const template = mergeTemplate(dbTemplate.toObject() as unknown as TemplateObject, video.templateModifications);

    const hasSequences = Array.isArray(video.sequences) && video.sequences.length > 0;
    const layout = hasSequences
      ? calculateSequenceLayout(video.sequences, template.layout.fps)
      : calculateLayout(
          credit.toObject() as Parameters<typeof calculateLayout>[0],
          template,
          audioDuration ? Number(audioDuration) : undefined,
          {
            department: video.departmentOverrides,
            role: video.roleOverrides,
            entry: video.entryOverrides,
          }
        );

    res.json({ success: true, data: layout });
  } catch (error) {
    next(error);
  }
}
