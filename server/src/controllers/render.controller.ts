import { Request, Response, NextFunction } from 'express';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { calculateLayout } from '../services/layout.service';
import { enqueueRenderJob } from '../services/render.service';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE, TemplateObject } from '../types/template.types';
import { v4 as uuidv4 } from 'uuid';

type AuthRequest = Request & { userId: string; plan: 'basic' | 'pro' };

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

    // Plan validation
    if (authReq.plan === 'basic' && (codec === 'prores422' || codec === 'prores4444')) {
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
    
    // Merge modifications deeply to preserve base settings
    const baseTemplate = dbTemplate.toObject();
    const template: any = {
      ...baseTemplate,
      colors: { ...baseTemplate.colors, ...(video.templateModifications?.colors || {}) },
      fonts: { ...baseTemplate.fonts, ...(video.templateModifications?.fonts || {}) },
      spacing: { ...baseTemplate.spacing, ...(video.templateModifications?.spacing || {}) },
      layout: { ...baseTemplate.layout, ...(video.templateModifications?.layout || {}) },
    };

    // Calculate layout
    const layout = calculateLayout(
      credit.toObject() as Parameters<typeof calculateLayout>[0], 
      template, 
      audioDuration,
      {
        department: video.departmentOverrides,
        role: video.roleOverrides,
        entry: video.entryOverrides
      }
    );

    const resolution = authReq.plan === 'basic'
      ? { width: 1920 as const, height: 1080 as const }
      : template.layout.resolution;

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

    const baseTemplate = dbTemplate.toObject();
    const template: any = {
      ...baseTemplate,
      colors: { ...baseTemplate.colors, ...(video.templateModifications?.colors || {}) },
      fonts: { ...baseTemplate.fonts, ...(video.templateModifications?.fonts || {}) },
      spacing: { ...baseTemplate.spacing, ...(video.templateModifications?.spacing || {}) },
      layout: { ...baseTemplate.layout, ...(video.templateModifications?.layout || {}) },
    };

    const layout = calculateLayout(
      credit.toObject() as Parameters<typeof calculateLayout>[0],
      template,
      audioDuration ? Number(audioDuration) : undefined,
      {
        department: video.departmentOverrides,
        role: video.roleOverrides,
        entry: video.entryOverrides
      }
    );

    res.json({ success: true, data: layout });
  } catch (error) {
    next(error);
  }
}
