import { Request, Response, NextFunction } from 'express';
import mongoose, { Types } from 'mongoose';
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
import { getUserUsage, recalculateStorageUsed } from '../utils/entitlements';
import { deleteFromR2 } from '../utils/r2Delete';
import { getJobProgress } from '../utils/progressStore';
import { renderAssembleQueue } from '../services/render.service';

type AuthRequest = Request & { userId: string; plan: 'free' | 'basic' | 'pro' };

/**
 * POST /api/render/start
 * Enqueue a render job for a given credit + template combination.
 */
export async function startRender(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId, videoId, outputFormat = 'mp4', codec = 'h264', resolution: clientResolution, audioUrl, audioDuration } = req.body as {
      projectId: string;
      videoId: string;
      outputFormat?: 'mp4' | 'mov';
      codec?: 'h264' | 'h265' | 'prores422' | 'prores4444';
      resolution?: { width: number; height: number };
      audioUrl?: string;
      audioDuration?: number;
    };

    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    // Plan validation — ProRes requires Pro
    if (authReq.plan !== 'pro' && (codec === 'prores422' || codec === 'prores4444')) {
      throw createError('ProRes codecs require a Pro plan', 403);
    }

    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId }).populate('creditId');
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

    // Plan-gated resolution: cap based on plan, prefer client-selected resolution within allowed range
    const templateResolution = template.layout.resolution ?? { width: 1920, height: 1080 };
    const isPortrait = templateResolution.height > templateResolution.width;

    let resolution: { width: number; height: number };
    let scale: number;

    if (isPortrait) {
      // Portrait (9:16, 1:1): use template resolution directly at native scale.
      // All plan tiers get 1080-wide mobile (same pixel budget as 1080p landscape).
      resolution = { width: templateResolution.width, height: templateResolution.height };
      scale = 1;
    } else {
      const PLAN_MAX_WIDTH: Record<string, number> = { free: 1920, basic: 2560, pro: 7680 };
      const maxWidth = PLAN_MAX_WIDTH[authReq.plan] ?? 1920;
      const requestedWidth = clientResolution?.width ?? 1920;
      const clampedWidth = Math.min(requestedWidth, maxWidth);

      const SCALE_MAP: Record<number, { width: number; height: number }> = {
        1920: { width: 1920, height: 1080 },
        2560: { width: 2560, height: 1440 },
        3840: { width: 3840, height: 2160 },
        7680: { width: 7680, height: 4320 },
      };
      resolution = SCALE_MAP[clampedWidth] ?? { width: 1920, height: 1080 };
      scale = resolution.width / 1920;
    }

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
        scale,
        audioUrl,
        userId: authReq.userId,
        plan: authReq.plan,
        estimatedRenderMinutes: incomingMinutes,
        totalDurationFrames: layout.totalFrames,
        totalHeightPx: layout.totalHeightPx,
        fps: template.layout.fps,
      },
      authReq.plan
    );

    // Mark video as rendering and store active job ID for socket subscription
    await ProjectModel.updateOne(
      { _id: String(project._id), 'videos._id': video._id },
      { $set: { 'videos.$.renderStatus': 'rendering', 'videos.$.currentJobId': jobId } },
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

/**
 * GET /api/render/progress/:jobId
 * Returns the latest known progress for a render job.
 * Works via the in-memory store (populated by QueueEvents) and falls back
 * to querying BullMQ directly for the assembler job state.
 */
export async function getRenderProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const jobId = String(req.params.jobId);

    // 1. Check the in-memory progress store (fast path, populated by QueueEvents)
    const cached = getJobProgress(jobId);
    if (cached) {
      res.json({ success: true, data: { jobId, ...cached } });
      return;
    }

    // 2. Fall back to querying BullMQ directly (e.g., just after server restart)
    const job = await renderAssembleQueue.getJob(jobId);
    if (!job) {
      res.json({ success: true, data: { jobId, status: 'unknown', progress: 0, message: '' } });
      return;
    }

    const state = await job.getState();

    if (state === 'completed') {
      const rv = typeof job.returnvalue === 'string'
        ? (() => { try { return JSON.parse(job.returnvalue); } catch { return {}; } })()
        : (job.returnvalue ?? {});
      res.json({
        success: true,
        data: { jobId, status: 'completed', progress: 100, message: 'Completed', outputUrl: (rv as any)?.outputUrl },
      });
      return;
    }

    if (state === 'failed') {
      res.json({
        success: true,
        data: { jobId, status: 'failed', progress: 0, message: job.failedReason ?? 'Failed' },
      });
      return;
    }

    // active / waiting / delayed
    const raw = job.progress as any;
    const progress = typeof raw === 'number' ? raw : (raw?.progress ?? 0);
    const message  = typeof raw === 'object' ? (raw?.message ?? '') : '';
    res.json({ success: true, data: { jobId, status: 'active', progress, message } });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/render/:projectId/:videoId/:renderId
 * Update the label of a render record.
 */
export async function updateRenderLabel(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId, videoId, renderId } = req.params;
    const { label } = req.body as { label?: string };

    if (label === undefined) throw createError('label is required', 400);

    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId });
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    const render = (video.renders as any[]).find((r: any) => r._id.toString() === renderId);
    if (!render) throw createError('Render record not found', 404);

    render.label = label.trim();
    await project.save();

    res.json({ success: true, data: { label: render.label } });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/render/:projectId/:videoId/:renderId
 * Delete a specific render record: removes from R2, DB, and decrements storage quota.
 */
export async function deleteRender(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const projectId = String(req.params.projectId);
    const videoId = String(req.params.videoId);
    const renderId = String(req.params.renderId);

    // Ownership check is built into the query via userId
    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId });
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    const render = (video.renders as any[]).find(
      (r: any) => r._id.toString() === renderId
    );
    if (!render) throw createError('Render record not found', 404);

    const { r2Key } = render;

    // Delete from R2
    await deleteFromR2(r2Key);

    const col = mongoose.connection.collection('projects');

    // Remove record from the nested renders array
    await col.updateOne(
      { _id: new Types.ObjectId(projectId) },
      { $pull: { 'videos.$[v].renders': { _id: new Types.ObjectId(renderId) } } } as any,
      { arrayFilters: [{ 'v._id': new Types.ObjectId(videoId) }] }
    );

    // Update exportUrl to the latest remaining render (or clear it)
    const updatedDoc = await col.findOne({ _id: new Types.ObjectId(projectId), userId: authReq.userId });
    if (updatedDoc) {
      const videos = (updatedDoc.videos as any[]) ?? [];
      const updatedVideo = videos.find((v: any) => v._id.toString() === videoId);
      if (updatedVideo) {
        const renders = (updatedVideo.renders as any[]) ?? [];
        const latestUrl = renders.length > 0 ? renders[renders.length - 1].url : '';
        await col.updateOne(
          { _id: new Types.ObjectId(projectId) },
          { $set: { 'videos.$[v].exportUrl': latestUrl } } as any,
          { arrayFilters: [{ 'v._id': new Types.ObjectId(videoId) }] }
        );
      }
    }

    // Full recount for accuracy
    const storageUsedGb = await recalculateStorageUsed(authReq.userId);

    res.json({ success: true, data: { storageUsedGb } });
  } catch (error) {
    next(error);
  }
}
