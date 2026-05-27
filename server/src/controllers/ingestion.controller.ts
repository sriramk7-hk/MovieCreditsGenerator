import { Request, Response, NextFunction } from 'express';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { geminiService } from '../services/gemini.service';
import { enqueueParseJob, parseQueue } from '../services/render.service';
import { createError } from '../middleware/error.middleware';
import mockCredits from '../data/mock-credits.json';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { ParseResult } from '../types/job.types';
import { getJobProgress } from '../utils/progressStore';
import { getPlanFeatures } from '../config/plans.config';

type AuthRequest = Request & { userId: string; plan: 'free' | 'basic' | 'pro' };

/**
 * POST /api/ingest/upload
 * Save the uploaded file and enqueue a parse job. Returns jobId only.
 * Credit + Project records are NOT created here — they are created after the review step.
 */
export async function uploadFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const file = req.file;
    if (!file) throw createError('No file uploaded', 400);

    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.pdf', '.xlsx', '.xls', '.csv'];
    if (!allowedExts.includes(ext)) {
      throw createError(`Unsupported file type: ${ext}. Allowed: PDF, Excel, CSV`, 400);
    }

    const fileType = ext === '.pdf' ? 'pdf' : ext === '.csv' ? 'csv' : 'excel';

    const jobId = await enqueueParseJob(
      {
        fileName: file.originalname,
        fileType,
        filePath: file.path,
        userId: authReq.userId,
        plan: authReq.plan,
      },
      authReq.plan
    );

    res.status(202).json({
      success: true,
      data: {
        jobId,
        fileName: file.originalname,
        message: 'File uploaded. Parsing started.',
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/ingest/parse-result/:jobId
 * Returns the current parse job status and result (once complete).
 */
export async function getParseResult(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const jobId = String(req.params.jobId);

    // Fast path: check in-memory progress store (populated by QueueEvents)
    const cached = getJobProgress(jobId);
    if (cached?.status === 'completed' && cached?.parseResult) {
      res.json({ success: true, data: { status: 'completed', parseResult: cached.parseResult } });
      return;
    }
    if (cached?.status === 'failed') {
      res.json({ success: true, data: { status: 'failed', error: cached.error } });
      return;
    }

    // Fall back to querying BullMQ directly
    const job = await parseQueue.getJob(jobId);
    if (!job) {
      res.json({ success: true, data: { status: 'unknown' } });
      return;
    }

    const state = await job.getState();

    if (state === 'completed') {
      const rv = typeof job.returnvalue === 'string'
        ? (() => { try { return JSON.parse(job.returnvalue); } catch { return {}; } })()
        : (job.returnvalue ?? {});
      res.json({ success: true, data: { status: 'completed', parseResult: rv } });
      return;
    }

    if (state === 'failed') {
      res.json({ success: true, data: { status: 'failed', error: job.failedReason ?? 'Failed' } });
      return;
    }

    const raw = job.progress as any;
    const progress = typeof raw === 'number' ? raw : (raw?.progress ?? 0);
    const message = typeof raw === 'object' ? (raw?.message ?? '') : '';
    res.json({ success: true, data: { status: 'active', progress, message } });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ingest/confirm
 * Called after the user reviews and edits the parsed result.
 * Creates Credit, Project, and default VideoDeliverable, then returns IDs for navigation.
 */
export async function confirmIngest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { parseResult, projectName } = req.body as {
      parseResult: ParseResult;
      projectName: string;
    };

    if (!parseResult || !Array.isArray(parseResult.departments)) {
      throw createError('parseResult with departments is required', 400);
    }

    // Project quota check
    const limits = getPlanFeatures(authReq.plan);
    const existingCount = await ProjectModel.countDocuments({ userId: authReq.userId });
    if (existingCount >= limits.maxProjects) {
      throw createError(
        `You've reached the ${limits.maxProjects}-project limit on your ${authReq.plan} plan. Upgrade to create more.`,
        403,
      );
    }

    // 1. Create Credit from the reviewed parse result
    const credit = new CreditModel({
      userId: authReq.userId,
      departments: parseResult.departments,
      consistencyWarnings: parseResult.warnings ?? [],
      status: 'completed',
    });
    await credit.save();

    // Build renderManifest from all saved roles (Mongoose assigns _id after save)
    let manifestOrder = 0;
    const renderManifest: Array<{ targetId: string; itemType: string; order: number; textContent?: string }> = [];
    for (const dept of credit.departments as any[]) {
      for (const item of dept.roles as any[]) {
        renderManifest.push({
          targetId: String(item._id),
          itemType: item.itemType === 'text-block' ? 'text-block' : 'role',
          order: manifestOrder++,
          ...(item.itemType === 'text-block' ? { textContent: item.textContent ?? '' } : {}),
        });
      }
    }

    // 2. Resolve default built-in template
    const defaultTemplate = await TemplateModel.findOne({ isBuiltIn: true });
    if (!defaultTemplate) throw createError('No built-in template found. Please seed templates first.', 500);

    // 3. Create Project
    const finalName = (projectName ?? '').trim() || parseResult.projectName || 'Untitled Project';
    const project = new ProjectModel({
      projectName: finalName,
      creditId: credit._id,
      videos: [
        {
          videoName: 'Default Export',
          baseTemplateId: defaultTemplate._id,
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
              isSelectiveScroll: true,
              renderManifest,
            },
          ],
        },
      ],
    });
    await project.save();

    res.status(201).json({
      success: true,
      data: {
        creditId: credit.id as string,
        projectId: project.id as string,
        videoId: String((project.videos[0] as any)._id),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ingest/mock
 * Returns the built-in mock crew list as a ParseResult for the review step.
 * No DB records are created until the user confirms.
 */
export async function loadMockCredits(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parseResult: ParseResult = {
      projectName: 'The Seventh Gate',
      departments: (mockCredits as any).departments ?? [],
      warnings: [],
    };

    res.status(200).json({
      success: true,
      data: { parseResult },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ingest/chat
 * Director's Assistant — generate or update a template from a natural language prompt.
 */
export async function chatTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { prompt, projectId, videoId } = req.body as { prompt?: string; projectId?: string; videoId?: string };
    if (!prompt?.trim()) throw createError('prompt is required', 400);
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const project = await ProjectModel.findById(projectId);
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    const { template: templateData } = await geminiService.generateTemplate(prompt);

    const newTemplate = new TemplateModel({
      ...DEFAULT_TEMPLATE,
      ...templateData,
      isBuiltIn: false,
      name: templateData.name || `AI: ${prompt.substring(0, 20)}...`,
      colors: {
        ...DEFAULT_TEMPLATE.colors,
        ...templateData.colors,
      },
      fonts: {
        departmentHeader: { ...DEFAULT_TEMPLATE.fonts.departmentHeader, ...(templateData.fonts?.departmentHeader ?? {}) },
        roleTitle: { ...DEFAULT_TEMPLATE.fonts.roleTitle, ...(templateData.fonts?.roleTitle ?? {}) },
        entryName: { ...DEFAULT_TEMPLATE.fonts.entryName, ...(templateData.fonts?.entryName ?? {}) },
        characterName: { ...DEFAULT_TEMPLATE.fonts.characterName, ...(templateData.fonts?.characterName ?? {}) },
      },
      spacing: {
        ...DEFAULT_TEMPLATE.spacing,
        ...templateData.spacing,
      },
      layout: {
        ...DEFAULT_TEMPLATE.layout,
        ...templateData.layout,
      },
    });

    await newTemplate.save();

    const videoName = `AI: ${prompt.substring(0, 30)}${prompt.length > 30 ? '...' : ''}`;
    project.videos.push({
      videoName,
      baseTemplateId: newTemplate.id,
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

    res.status(200).json({
      success: true,
      data: {
        template: newTemplate,
        templateId: newTemplate.id,
        project,
        message: `Generated template for: "${prompt}"`
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ingest/consistency-check/:creditId
 * Run AI consistency check on an existing credit schema.
 */
export async function runConsistencyCheck(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { creditId } = req.params;
    const credit = await CreditModel.findById(creditId);
    if (!credit) throw createError('Credit not found', 404);

    const warnings = await geminiService.runConsistencyCheck(credit.toObject() as unknown as Parameters<typeof geminiService.runConsistencyCheck>[0]);
    credit.consistencyWarnings = warnings;
    await credit.save();

    res.status(200).json({ success: true, data: { warnings, count: warnings.length } });
  } catch (error) {
    next(error);
  }
}
