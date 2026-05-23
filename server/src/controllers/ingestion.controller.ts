import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { geminiService } from '../services/gemini.service';
import { enqueueParseJob } from '../services/render.service';
import { createError } from '../middleware/error.middleware';
import mockCredits from '../data/mock-credits.json';
import { DEFAULT_TEMPLATE } from '../types/template.types';

type AuthRequest = Request & { userId: string; plan: 'free' | 'basic' | 'pro' };

/**
 * POST /api/ingest/upload
 * Accepts a PDF, Excel, or CSV file upload and starts a BullMQ parse job.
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

    // 1. Create a placeholder Credit document
    const credit = new CreditModel({
      userId: authReq.userId,
      departments: [],
      totalEntries: 0,
    });
    await credit.save();

    // 2. Find a default built-in template for the initial video deliverable
    const defaultTemplate = await TemplateModel.findOne({ isBuiltIn: true });
    if (!defaultTemplate) throw createError('No built-in template found. Please seed templates first.', 500);

    // 3. Create a Project container with a placeholder name (will be updated by parse worker)
    const project = new ProjectModel({
      projectName: file.originalname.replace(/\.[^/.]+$/, ''), // Use filename as temp name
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
            },
          ],
        },
      ],
    });
    await project.save();

    // 4. Enqueue parse job with projectId so the worker can update the project name
    const jobId = await enqueueParseJob(
      {
        creditId: credit.id as string,
        projectId: project.id as string,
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
        creditId: credit.id,
        projectId: project.id,
        videoId: (project.videos[0] as any)._id,
        jobId,
        message: 'File uploaded. Parsing started.',
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/ingest/mock
 * Instantly load the built-in mock credits dataset (for testing without a file).
 */
export async function loadMockCredits(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;

    // 1. Create Credit from mock data
    const credit = new CreditModel({
      userId: authReq.userId,
      departments: mockCredits.departments,
      status: 'completed',
    });
    await credit.save();

    // 2. Find default template
    const defaultTemplate = await TemplateModel.findOne({ isBuiltIn: true });
    if (!defaultTemplate) throw createError('No built-in template found. Please seed templates first.', 500);

    // 3. Create Project with the known mock movie name
    const project = new ProjectModel({
      projectName: (mockCredits as any).projectName || 'Mock Project',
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
            },
          ],
        },
      ],
    });
    await project.save();

    res.status(201).json({
      success: true,
      data: {
        creditId: credit.id,
        projectId: project.id,
        videoId: (project.videos[0] as any)._id,
        projectName: project.projectName,
        loaded: 'fresh',
      },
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

    // Merge AI data with defaults, ensuring all required fields are present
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

    // Add a new VideoDeliverable to the project instead of mutating the existing one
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
