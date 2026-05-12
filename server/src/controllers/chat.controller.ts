import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ChatSessionModel } from '../models/ChatSession.model';
import { ProjectModel } from '../models/Project.model';
import { TemplateModel } from '../models/Template.model';
import { geminiService } from '../services/gemini.service';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { ChatActionType } from '@shared/types/chat.types';

// ── Action handler types ──────────────────────────────────────────────────────

interface ActionContext {
  prompt: string;
  project: any;
  video: any;
}

interface ActionResult {
  actionType: ChatActionType;
  message: string;
  assistantContent: string;
  project: any;
  appliedTemplateId?: string;
  // TEMPLATE_CREATED
  template?: any;
  templateId?: string;
  // MODIFICATIONS_UPDATED
  modifications?: Record<string, any>;
}

type ActionHandler = (args: Record<string, any>, ctx: ActionContext) => Promise<ActionResult>;

// ── Individual handlers ───────────────────────────────────────────────────────

async function handleSetRoleTitleColor(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const { color, reason } = args as { color: string; reason?: string };

  const currentColors = (video.templateModifications as any)?.colors ?? {};
  (video.templateModifications as any) = {
    ...((video.templateModifications as any) ?? {}),
    colors: { ...currentColors, roleTitle: color },
  };
  await project.save();

  const message = reason
    ? `Updated role title color to ${color} — ${reason}`
    : `Updated role title color to ${color}`;

  return {
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { colors: { roleTitle: color } },
    project,
    message,
    assistantContent: message,
  };
}

async function handleApplyTemplate(
  args: Record<string, any>,
  { prompt, project }: ActionContext,
): Promise<ActionResult> {
  const newTemplate = new TemplateModel({
    ...DEFAULT_TEMPLATE,
    ...args,
    isBuiltIn: false,
    name: args.name || `AI: ${prompt.substring(0, 20)}...`,
    colors:  { ...DEFAULT_TEMPLATE.colors,  ...(args.colors  ?? {}) },
    fonts: {
      departmentHeader: { ...DEFAULT_TEMPLATE.fonts.departmentHeader, ...(args.fonts?.departmentHeader ?? {}) },
      roleTitle:        { ...DEFAULT_TEMPLATE.fonts.roleTitle,        ...(args.fonts?.roleTitle        ?? {}) },
      entryName:        { ...DEFAULT_TEMPLATE.fonts.entryName,        ...(args.fonts?.entryName        ?? {}) },
      characterName:    { ...DEFAULT_TEMPLATE.fonts.characterName,    ...(args.fonts?.characterName    ?? {}) },
    },
    spacing: { ...DEFAULT_TEMPLATE.spacing, ...(args.spacing ?? {}) },
    layout:  { ...DEFAULT_TEMPLATE.layout,  ...(args.layout  ?? {}) },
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
    sequences: [{ id: uuidv4(), type: 'scroll', durationInSeconds: 120, label: 'Credits Roll' }],
  } as any);
  await project.save();

  return {
    actionType: ChatActionType.TEMPLATE_CREATED,
    template: newTemplate,
    templateId: newTemplate.id,
    project,
    message: `Generated template for: "${prompt}"`,
    assistantContent: `Generated "${newTemplate.name}"`,
    appliedTemplateId: String(newTemplate._id),
  };
}

// ── Handler registry — add new tools here ────────────────────────────────────

const ACTION_HANDLERS: Record<string, ActionHandler> = {
  set_role_title_color: handleSetRoleTitleColor,
  apply_template:       handleApplyTemplate,
};

// ── Session endpoints ─────────────────────────────────────────────────────────

export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId, videoId } = req.query as { projectId?: string; videoId?: string };
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const sessions = await ChatSessionModel.find(
      { projectId, videoId },
      { messages: 0 },
    ).sort({ createdAt: -1 });

    res.json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
}

export async function createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId, videoId, title } = req.body as { projectId?: string; videoId?: string; title?: string };
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const userId = (req as any).userId ?? 'dev-user-001';
    const session = await ChatSessionModel.create({ projectId, videoId, userId, title: title ?? 'New conversation' });

    res.status(201).json({ success: true, data: { session } });
  } catch (error) {
    next(error);
  }
}

export async function getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await ChatSessionModel.findById(req.params.sessionId);
    if (!session) throw createError('Session not found', 404);
    res.json({ success: true, data: { session } });
  } catch (error) {
    next(error);
  }
}

// ── POST /chat/sessions/:sessionId/message ────────────────────────────────────

export async function sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { sessionId } = req.params;
    const { prompt, projectId, videoId } = req.body as { prompt?: string; projectId?: string; videoId?: string };
    if (!prompt?.trim())            throw createError('prompt is required', 400);
    if (!projectId || !videoId)     throw createError('projectId and videoId are required', 400);

    const [session, project] = await Promise.all([
      ChatSessionModel.findById(sessionId),
      ProjectModel.findById(projectId),
    ]);
    if (!session) throw createError('Session not found', 404);
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    // Build multi-turn Gemini history from persisted messages
    const history = session.messages.map(m => ({
      role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      parts: [{ text: m.content }],
    }));

    // Let Gemini pick the right tool, then route to the matching handler
    const { toolName, args, tokensUsed } = await geminiService.executeChatAction(prompt, history);
    const handler = ACTION_HANDLERS[toolName] ?? ACTION_HANDLERS.apply_template;
    const result = await handler(args, { prompt, project, video });

    // Persist both turns + update session credit counter
    const isFirstMessage = session.messages.length === 0;
    const updateOp: any = {
      $push: {
        messages: {
          $each: [
            { role: 'user',      content: prompt,                creditsUsed: 0,          timestamp: new Date() },
            { role: 'assistant', content: result.assistantContent, creditsUsed: tokensUsed,
              ...(result.appliedTemplateId ? { appliedTemplateId: result.appliedTemplateId } : {}),
              timestamp: new Date() },
          ],
        },
      },
      $inc: { totalCreditsUsed: tokensUsed },
    };
    if (isFirstMessage) updateOp.$set = { title: prompt.substring(0, 50) };
    await ChatSessionModel.findByIdAndUpdate(sessionId, updateOp);

    const { assistantContent: _drop, ...responseData } = result;
    res.json({ success: true, data: { ...responseData, creditsUsed: tokensUsed } });
  } catch (error) {
    next(error);
  }
}
