import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { geminiService } from '../services/gemini.service';
import { enqueueParseJob } from '../services/render.service';
import { createError } from '../middleware/error.middleware';
import mockCredits from '../data/mock-credits.json';
import { DEFAULT_TEMPLATE } from '../types/template.types';

type AuthRequest = Request & { userId: string; plan: 'basic' | 'pro' };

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

    // Create a placeholder Credit document
    const credit = new CreditModel({
      projectName: path.basename(file.originalname, ext),
      departments: [],
      totalEntries: 0,
    });
    await credit.save();

    // Enqueue parse job
    const jobId = await enqueueParseJob(
      {
        creditId: credit.id as string,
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
      data: { creditId: credit.id, jobId, message: 'File uploaded. Parsing started.' },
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
    const existing = await CreditModel.findOne({ projectName: mockCredits.projectName });
    if (existing) {
      res.status(200).json({ success: true, data: { creditId: existing.id, loaded: 'existing' } });
      return;
    }

    const template = await TemplateModel.findOne({ isBuiltIn: true });
    if (!template) throw createError('Template not found', 404);

    const credit = new CreditModel({
      ...mockCredits,
      _id: undefined,
      status: 'completed',
      templateId: template._id
    });
    await credit.save();

    res.status(201).json({
      success: true,
      data: { creditId: credit.id, projectName: credit.projectName, loaded: 'fresh' },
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
    const { prompt, creditId } = req.body as { prompt?: string; creditId?: string };
    if (!prompt?.trim()) throw createError('prompt is required', 400);
    if (!creditId) throw createError('creditId is required', 400);

    const credit = await CreditModel.findById(creditId);
    if (!credit) throw createError('Credit project not found', 404);

    const templateData = await geminiService.generateTemplate(prompt);

    // Create a full template object by merging AI data with defaults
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
        ...DEFAULT_TEMPLATE.fonts,
        ...templateData.fonts,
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

    // Link template to credit and CLEAR ALL OVERRIDES
    credit.templateId = newTemplate.id;
    credit.templateModifications = {};

    // Recursively clear individual style overrides
    credit.departments.forEach(dept => {
      dept.styleOverride = undefined;
      dept.roles.forEach(role => {
        role.styleOverride = undefined;
        role.entries.forEach(entry => {
          entry.styleOverride = undefined;
        });
      });
    });

    await credit.save();

    res.status(200).json({
      success: true,
      data: {
        template: newTemplate,
        templateId: newTemplate.id,
        message: `Generated and applied template for: "${prompt}"`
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

    const warnings = await geminiService.runConsistencyCheck(credit.toObject() as Parameters<typeof geminiService.runConsistencyCheck>[0]);
    credit.consistencyWarnings = warnings;
    await credit.save();

    res.status(200).json({ success: true, data: { warnings, count: warnings.length } });
  } catch (error) {
    next(error);
  }
}
