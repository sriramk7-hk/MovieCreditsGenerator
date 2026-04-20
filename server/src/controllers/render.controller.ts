import { Request, Response, NextFunction } from 'express';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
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
    const { creditId, templateId, outputFormat = 'mp4', codec = 'h264', audioUrl, audioDuration } = req.body as {
      creditId: string;
      templateId?: string;
      outputFormat?: 'mp4' | 'mov';
      codec?: 'h264' | 'h265' | 'prores422' | 'prores4444';
      audioUrl?: string;
      audioDuration?: number;
    };

    if (!creditId) throw createError('creditId is required', 400);

    // Plan validation
    if (authReq.plan === 'basic' && (codec === 'prores422' || codec === 'prores4444')) {
      throw createError('ProRes codecs require a Pro plan', 403);
    }

    const credit = await CreditModel.findById(creditId);
    if (!credit) throw createError('Credit not found', 404);

    // Resolve template
    let template: TemplateObject;
    if (templateId) {
      const dbTemplate = await TemplateModel.findById(templateId);
      if (!dbTemplate) throw createError('Template not found', 404);
      template = dbTemplate.toObject() as TemplateObject;
    } else {
      template = {
        ...DEFAULT_TEMPLATE,
        id: 'default',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    // Calculate layout
    const layout = calculateLayout(credit.toObject() as Parameters<typeof calculateLayout>[0], template, audioDuration);

    const resolution = authReq.plan === 'basic'
      ? { width: 1920 as const, height: 1080 as const }
      : template.layout.resolution;

    const jobId = await enqueueRenderJob(
      {
        creditId,
        templateId: templateId ?? 'default',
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
 * GET /api/render/layout/:creditId
 * Preview the calculated layout without starting a render.
 */
export async function previewLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { creditId } = req.params;
    const { templateId, audioDuration } = req.query as { templateId?: string; audioDuration?: string };

    const credit = await CreditModel.findById(creditId);
    if (!credit) throw createError('Credit not found', 404);

    let template: TemplateObject;
    if (templateId) {
      const dbTemplate = await TemplateModel.findById(templateId);
      if (!dbTemplate) throw createError('Template not found', 404);
      template = dbTemplate.toObject() as TemplateObject;
    } else {
      template = { ...DEFAULT_TEMPLATE, id: 'default', createdAt: '', updatedAt: '' };
    }

    const layout = calculateLayout(
      credit.toObject() as Parameters<typeof calculateLayout>[0],
      template,
      audioDuration ? Number(audioDuration) : undefined
    );

    res.json({ success: true, data: layout });
  } catch (error) {
    next(error);
  }
}
