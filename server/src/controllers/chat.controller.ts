import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ChatSessionModel } from '../models/ChatSession.model';
import { ProjectModel } from '../models/Project.model';
import { TemplateModel } from '../models/Template.model';
import { geminiService } from '../services/gemini.service';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../types/template.types';

// ── GET /chat/sessions?projectId=&videoId= ───────────────────────────────────
// List all sessions for a project+video (no messages, sorted newest first).
export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId, videoId } = req.query as { projectId?: string; videoId?: string };
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const sessions = await ChatSessionModel.find(
      { projectId, videoId },
      { messages: 0 }
    ).sort({ createdAt: -1 });

    res.json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
}

// ── POST /chat/sessions ───────────────────────────────────────────────────────
// Create a new blank session for a project+video.
export async function createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId, videoId, title } = req.body as { projectId?: string; videoId?: string; title?: string };
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const userId = (req as any).userId ?? 'dev-user-001';
    const session = await ChatSessionModel.create({
      projectId,
      videoId,
      userId,
      title: title ?? 'New conversation',
    });

    res.status(201).json({ success: true, data: { session } });
  } catch (error) {
    next(error);
  }
}

// ── GET /chat/sessions/:sessionId ─────────────────────────────────────────────
// Return a full session including all messages.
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
// Send a user message; call Gemini with full conversation history; persist everything.
export async function sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { sessionId } = req.params;
    const { prompt, projectId, videoId } = req.body as { prompt?: string; projectId?: string; videoId?: string };
    if (!prompt?.trim()) throw createError('prompt is required', 400);
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const [session, project] = await Promise.all([
      ChatSessionModel.findById(sessionId),
      ProjectModel.findById(projectId),
    ]);
    if (!session) throw createError('Session not found', 404);
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);

    // Build Gemini history from stored messages (user → 'user', assistant → 'model')
    const history = session.messages.map(m => ({
      role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      parts: [{ text: m.content }],
    }));

    // Dispatch to Gemini — AI selects the right tool for the request
    const { toolName, args, tokensUsed } = await geminiService.executeChatAction(prompt, history);

    const isFirstMessage = session.messages.length === 0;
    const sessionTitle = isFirstMessage ? prompt.substring(0, 50) : undefined;

    // ── Route on toolName ─────────────────────────────────────────────────────

    if (toolName === 'set_role_title_color') {
      const { color, reason } = args as { color: string; reason?: string };

      // Patch templateModifications on the active video (non-destructive overlay)
      const currentColors = (video.templateModifications as any)?.colors ?? {};
      (video.templateModifications as any) = {
        ...((video.templateModifications as any) ?? {}),
        colors: { ...currentColors, roleTitle: color },
      };
      await project.save();

      const assistantContent = reason
        ? `Updated role title color to ${color} — ${reason}`
        : `Updated role title color to ${color}`;

      const updateOp: any = {
        $push: {
          messages: {
            $each: [
              { role: 'user',      content: prompt,           creditsUsed: 0,          timestamp: new Date() },
              { role: 'assistant', content: assistantContent, creditsUsed: tokensUsed, timestamp: new Date() },
            ],
          },
        },
        $inc: { totalCreditsUsed: tokensUsed },
      };
      if (sessionTitle) updateOp.$set = { title: sessionTitle };
      await ChatSessionModel.findByIdAndUpdate(sessionId, updateOp);

      res.json({
        success: true,
        data: {
          actionType: 'color_updated',
          modifications: { colors: { roleTitle: color } },
          project,
          message: assistantContent,
          creditsUsed: tokensUsed,
        },
      });
      return;
    }

    // ── Default: apply_template ───────────────────────────────────────────────
    const templateData = args;

    // Create and save the generated template (same merge pattern as ingestion controller)
    const newTemplate = new TemplateModel({
      ...DEFAULT_TEMPLATE,
      ...templateData,
      isBuiltIn: false,
      name: templateData.name || `AI: ${prompt.substring(0, 20)}...`,
      colors: { ...DEFAULT_TEMPLATE.colors, ...(templateData.colors ?? {}) },
      fonts: {
        departmentHeader: { ...DEFAULT_TEMPLATE.fonts.departmentHeader, ...(templateData.fonts?.departmentHeader ?? {}) },
        roleTitle:        { ...DEFAULT_TEMPLATE.fonts.roleTitle,        ...(templateData.fonts?.roleTitle        ?? {}) },
        entryName:        { ...DEFAULT_TEMPLATE.fonts.entryName,        ...(templateData.fonts?.entryName        ?? {}) },
        characterName:    { ...DEFAULT_TEMPLATE.fonts.characterName,    ...(templateData.fonts?.characterName    ?? {}) },
      },
      spacing: { ...DEFAULT_TEMPLATE.spacing, ...(templateData.spacing ?? {}) },
      layout:  { ...DEFAULT_TEMPLATE.layout,  ...(templateData.layout  ?? {}) },
    });
    await newTemplate.save();

    // Add a new VideoDeliverable referencing the generated template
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

    // Atomically persist both messages + update credit counter
    const updateOp: any = {
      $push: {
        messages: {
          $each: [
            { role: 'user',      content: prompt,                            creditsUsed: 0,          timestamp: new Date() },
            { role: 'assistant', content: `Generated "${newTemplate.name}"`, creditsUsed: tokensUsed, appliedTemplateId: String(newTemplate._id), timestamp: new Date() },
          ],
        },
      },
      $inc: { totalCreditsUsed: tokensUsed },
    };
    if (sessionTitle) updateOp.$set = { title: sessionTitle };
    await ChatSessionModel.findByIdAndUpdate(sessionId, updateOp);

    res.json({
      success: true,
      data: {
        actionType: 'template_created',
        template: newTemplate,
        templateId: newTemplate.id,
        project,
        message: `Generated template for: "${prompt}"`,
        creditsUsed: tokensUsed,
      },
    });
  } catch (error) {
    next(error);
  }
}
