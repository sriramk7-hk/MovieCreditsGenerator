import { Request, Response, NextFunction } from 'express';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel, type TemplateDocument } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { ChatSessionModel } from '../models/ChatSession.model';
import { geminiService } from '../services/gemini.service';
import { enqueueParseJob, parseQueue } from '../services/render.service';
import { createError } from '../middleware/error.middleware';
import mockCredits from '../data/mock-credits.json';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { ParseResult } from '../types/job.types';
import { getJobProgress } from '../utils/progressStore';
import { getPlanFeatures } from '../config/plans.config';
import { uploadToR2 } from '../utils/r2Upload';
import { runDirectorAgent } from '../services/agents/director-assistant-agent';
import { retrieveAssets } from '../services/embedding.service';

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
 * POST /api/ingest/upload-reference
 * Uploads a visual reference image to R2 for use with the director's brief.
 * Does not create Media or FreeElementAsset documents.
 */
export async function uploadReference(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    if (!req.file) throw createError('No file uploaded', 400);

    const ext = path.extname(req.file.originalname);
    const r2Key = `references/${authReq.userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    const url = await uploadToR2(req.file.buffer, r2Key, req.file.mimetype);

    res.status(201).json({ success: true, data: { url } });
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
    const { parseResult, projectName, directorBrief, referenceUrls, baseTemplateId } = req.body as {
      parseResult: ParseResult;
      projectName: string;
      directorBrief?: string;
      referenceUrls?: string[];
      // Optional — when the ingest was kicked off from the /templates page with
      // a specific template pre-selected. Falls back to the first built-in
      // template if absent, missing, or the fetched doc isn't accessible.
      baseTemplateId?: string;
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

    // 2. Resolve template — prefer the client-provided baseTemplateId (from the
    //    /templates page), fall back to the first built-in template. Accepts
    //    both built-in templates and templates owned by this user; other
    //    users' private templates fall back silently.
    let resolvedTemplate: TemplateDocument | null = null;
    if (baseTemplateId) {
      const candidate = await TemplateModel.findById(baseTemplateId);
      if (candidate && (candidate.isBuiltIn || candidate.userId === authReq.userId)) {
        resolvedTemplate = candidate;
      }
    }
    const defaultTemplate = resolvedTemplate ?? await TemplateModel.findOne({ isBuiltIn: true });
    if (!defaultTemplate) throw createError('No built-in template found. Please seed templates first.', 500);

    // If the resolved template carries an author-intent applyPrompt, prepend it
    // to the user's directorBrief so the initial director-agent run (below)
    // produces sequences aligned with the template's intent. User's own brief
    // wins at the end because it appears after the template's hint.
    const templateApplyPrompt = ((defaultTemplate as any).applyPrompt as string | undefined)?.trim();
    const effectiveBrief = [templateApplyPrompt, directorBrief?.trim()]
      .filter(Boolean)
      .join('\n\n');

    // 3. Create Project (with optional director's brief)
    const hasBrief = Boolean(effectiveBrief);
    const finalName = (projectName ?? '').trim() || parseResult.projectName || 'Untitled Project';
    const project = new ProjectModel({
      userId: authReq.userId,
      projectName: finalName,
      creditId: credit._id,
      ...(hasBrief ? { directorBrief: effectiveBrief } : {}),
      ...(referenceUrls?.length ? { referenceUrls } : {}),
      videos: [
        {
          videoName: 'Default Export',
          baseTemplateId: defaultTemplate._id,
          templateModifications: {},
          departmentOverrides: [],
          roleOverrides: [],
          entryOverrides: [],
          // Always seed a default full-credits scroll so `video.sequences` is a
          // non-empty invariant across the pipeline (see plan: retire legacy
          // non-sequence render path). When a brief is present the director
          // agent replaces this wholesale in its tool calls.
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

    const projectId = String(project._id);
    const videoId = String((project.videos[0] as any)._id);
    const creditId = String(credit._id);
    const userId = authReq.userId;

    if (!hasBrief) {
      // No brief — respond immediately, nothing else to do
      res.status(201).json({ success: true, data: { creditId, projectId, videoId } });
      return;
    }

    // Has brief — run director agent synchronously, respond only after it finishes
    try {
      const creditContext = (credit.departments as any[]).map((d: any) => ({
        departmentName: d.name,
        roles: d.roles.map((r: any) => ({
          roleTitle: r.title,
          entries: r.entries?.map((e: any) => e.name) ?? [],
        })),
      }));

      const relevantAssets = await retrieveAssets(effectiveBrief, undefined, 5).catch(() => []);

      const contextBlock = [
        relevantAssets.length > 0
          ? `AVAILABLE ASSETS (use assetId from these when calling add_free_element):\n${JSON.stringify(
              relevantAssets.map((a: any) => ({
                assetId: String(a._id), name: a.name, category: a.category, style: a.style, config: a.jsonConfig,
              })), null, 2)}`
          : '',
        creditContext.length > 0
          ? `CREDIT ROLES & ENTRIES (use exact roleTitle / entryName when calling update_role_style / update_entry_style / apply_text_effect):\n${JSON.stringify(creditContext, null, 2)}`
          : '',
      ].filter(Boolean).join('\n\n');

      const session = await ChatSessionModel.create({
        projectId: project._id,
        videoId,
        userId,
        title: effectiveBrief.substring(0, 50),
        messages: [],
      });

      const agentResult = await runDirectorAgent({
        sessionId: `brief-${projectId}`,
        userPrompt: effectiveBrief,
        referenceUrls: referenceUrls ?? [],
        contextBlock,
        projectId,
        videoId,
        creditId,
        userId,
      });

      const assistantMsg = agentResult.content || agentResult.toolResults.map((r: any) => r.assistantContent).join(' ');

      await ChatSessionModel.findByIdAndUpdate(session._id, {
        $push: {
          messages: {
            $each: [
              { role: 'user', content: effectiveBrief, creditsUsed: 0, timestamp: new Date() },
              { role: 'assistant', content: assistantMsg, creditsUsed: agentResult.tokensUsed, timestamp: new Date() },
            ],
          },
        },
        $inc: { totalCreditsUsed: agentResult.tokensUsed },
      });
    } catch (err) {
      console.error('[director-brief] Auto-invocation failed:', err);
      // Agent failure is non-fatal — project was saved, still navigate to editor
    }

    res.status(201).json({ success: true, data: { creditId, projectId, videoId } });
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
