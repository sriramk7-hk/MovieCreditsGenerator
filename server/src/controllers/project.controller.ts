import { Request, Response, NextFunction } from 'express';
import { ProjectModel } from '../models/Project.model';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { v4 as uuidv4 } from 'uuid';
import { getPlanFeatures } from '../config/plans.config';

type AuthRequest = Request & { userId: string; plan: 'free' | 'basic' | 'pro' };

export async function createProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectName, creditId } = req.body;
    if (!projectName || !creditId) throw createError('projectName and creditId are required', 400);

    // Project quota check
    const limits = getPlanFeatures(authReq.plan ?? 'free');
    if (limits.maxProjects < 999) {
      const existingCount = await ProjectModel.countDocuments({ userId: authReq.userId });
      if (existingCount >= limits.maxProjects) {
        throw createError(
          `Project limit reached. Your ${limits.planName} plan allows up to ${limits.maxProjects} projects. Upgrade to Pro for unlimited projects.`,
          403,
        );
      }
    }

    const credit = await CreditModel.findById(creditId);
    if (!credit) throw createError('Credit not found', 404);

    const template = await TemplateModel.findOne({ isBuiltIn: true }) || { _id: null };

    // Create project with one default video deliverable
    const project = new ProjectModel({
      userId: authReq.userId,
      projectName,
      creditId,
      videos: [
        {
          videoName: 'Default Export',
          baseTemplateId: template._id,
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
        }
      ]
    });

    await project.save();

    res.status(201).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function listProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const projects = await ProjectModel.find({ userId: authReq.userId, status: 'active', isBuiltIn: { $ne: true } }).sort({ updatedAt: -1 }).populate('creditId', 'status totalEntries');
    res.status(200).json({ success: true, data: { projects } });
  } catch (error) {
    next(error);
  }
}

export async function getBuiltInProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const projects = await ProjectModel.find({ isBuiltIn: true })
      .populate('videos.baseTemplateId')
      .sort({ createdAt: 1 });
    res.status(200).json({ success: true, data: { projects } });
  } catch (error) {
    next(error);
  }
}

export async function getProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId } = req.params;
    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId }).populate('creditId');
    if (!project) throw createError('Project not found', 404);
    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function addVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId } = req.params;
    const { videoName, baseTemplateId } = req.body;

    if (!videoName || !baseTemplateId) throw createError('videoName and baseTemplateId required', 400);

    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId });
    if (!project) throw createError('Project not found', 404);

    project.videos.push({
      videoName,
      baseTemplateId,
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

    res.status(201).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function updateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId } = req.params;
    const { projectName, directorBrief } = req.body as { projectName?: string; directorBrief?: string };

    if (!projectName?.trim() && directorBrief === undefined) {
      throw createError('projectName or directorBrief is required', 400);
    }

    const $set: Record<string, unknown> = {};
    if (projectName?.trim()) $set.projectName = projectName.trim();
    if (directorBrief !== undefined) $set.directorBrief = directorBrief;

    const project = await ProjectModel.findOneAndUpdate(
      { _id: projectId, userId: authReq.userId },
      { $set },
      { new: true },
    );
    if (!project) throw createError('Project not found', 404);

    res.json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function updateVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthRequest;
    const { projectId, videoId } = req.params;
    const {
      templateModifications,
      departmentOverrides,
      roleOverrides,
      entryOverrides,
      freeElements,
      sequences,
      layerOrder,
      videoName,
      baseTemplateId
    } = req.body;

    const project = await ProjectModel.findOne({ _id: projectId, userId: authReq.userId });
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    console.log(req.body)

    if (videoName !== undefined) video.videoName = videoName;
    if (baseTemplateId) video.baseTemplateId = baseTemplateId;
    if (templateModifications) video.templateModifications = templateModifications;
    if (departmentOverrides) video.departmentOverrides = departmentOverrides;
    if (roleOverrides) video.roleOverrides = roleOverrides;
    if (entryOverrides) video.entryOverrides = entryOverrides;
    if (freeElements !== undefined) video.freeElements = freeElements;
    if (sequences !== undefined) video.sequences = sequences;
    if (layerOrder !== undefined) video.layerOrder = layerOrder;

    await project.save();

    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}
