import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ChatSessionModel } from '../models/ChatSession.model';
import { ProjectModel } from '../models/Project.model';
import { TemplateModel } from '../models/Template.model';
import { FreeElementAssetModel } from '../models/FreeElementAsset.model';
import { geminiService } from '../services/gemini.service';
import { retrieveAssets } from '../services/embedding.service';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { ChatActionType } from '@shared/types/chat.types';
import { PROMPT_CATEGORY_KEYWORDS } from '../constants/mediaCategory';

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

const VALID_COLOR_TARGETS = ['background', 'entryName', 'characterName', 'roleTitle', 'departmentHeader', 'accent'] as const;
const VALID_FONT_TARGETS  = ['departmentHeader', 'roleTitle', 'entryName', 'characterName'] as const;
type ColorTarget = typeof VALID_COLOR_TARGETS[number];
type FontTarget  = typeof VALID_FONT_TARGETS[number];

async function handleUpdateColor(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const { target, color, reason } = args as { target: ColorTarget; color: string; reason?: string };

  if (!VALID_COLOR_TARGETS.includes(target)) {
    throw createError(`Invalid color target "${target}". Must be one of: ${VALID_COLOR_TARGETS.join(', ')}`, 400);
  }

  const mods = (video.templateModifications as any) ?? {};
  (video.templateModifications as any) = {
    ...mods,
    colors: { ...(mods.colors ?? {}), [target]: color },
  };
  await project.save();

  const message = reason
    ? `Updated ${target} color to ${color} — ${reason}`
    : `Updated ${target} color to ${color}`;

  return {
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { colors: { [target]: color } },
    project,
    message,
    assistantContent: message,
  };
}

async function handleUpdateFont(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const { target, ...fontFields } = args as { target: FontTarget } & Record<string, any>;

  if (!VALID_FONT_TARGETS.includes(target)) {
    throw createError(`Invalid font target "${target}". Must be one of: ${VALID_FONT_TARGETS.join(', ')}`, 400);
  }

  // Strip undefined values so we only merge what Gemini actually provided
  const patch = Object.fromEntries(Object.entries(fontFields).filter(([, v]) => v !== undefined));

  const mods = (video.templateModifications as any) ?? {};
  const existingFonts = mods.fonts ?? {};
  (video.templateModifications as any) = {
    ...mods,
    fonts: {
      ...existingFonts,
      [target]: { ...(existingFonts[target] ?? {}), ...patch },
    },
  };
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Updated ${target} font: ${changed}`;

  return {
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { fonts: { [target]: patch } },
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

async function handleAddFreeElement(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const asset = await FreeElementAssetModel.findById(args.assetId).lean();
  if (!asset) throw createError('Asset not found', 404);

  const element = {
    id: uuidv4(),
    ...(asset.jsonConfig ?? {}),
    x: args.x,
    y: args.y,
    width: args.width,
    height: args.height,
    fixed: args.fixed ?? false,
    startTime: args.startTime ?? 0,
    durationInSeconds: args.durationInSeconds ?? 5,
  };
  video.freeElements.push(element);
  await project.save();

  return {
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { freeElement: element },
    project,
    message: `Added "${asset.name}" to the canvas`,
    assistantContent: `Placed "${asset.name}" at (${args.x}, ${args.y})`,
  };
}

async function handleUpdateSpacing(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const patch = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));

  const mods = (video.templateModifications as any) ?? {};
  (video.templateModifications as any) = {
    ...mods,
    spacing: { ...(mods.spacing ?? {}), ...patch },
  };
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Updated spacing: ${changed}`;
  return {
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { spacing: patch },
    project,
    message,
    assistantContent: message,
  };
}

async function handleUpdateLayout(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const patch = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));

  const mods = (video.templateModifications as any) ?? {};
  (video.templateModifications as any) = {
    ...mods,
    layout: { ...(mods.layout ?? {}), ...patch },
  };
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Updated layout: ${changed}`;
  return {
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { layout: patch },
    project,
    message,
    assistantContent: message,
  };
}

// ── Handler registry — add new tools here ────────────────────────────────────

const ACTION_HANDLERS: Record<string, ActionHandler> = {
  update_color:     handleUpdateColor,
  update_font:      handleUpdateFont,
  update_spacing:   handleUpdateSpacing,
  update_layout:    handleUpdateLayout,
  add_free_element: handleAddFreeElement,
  apply_template:   handleApplyTemplate,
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

    // Hybrid RAG: retrieve relevant assets and inject as context
    const lowerPrompt = prompt.toLowerCase();
    const categoryFilter = Object.entries(PROMPT_CATEGORY_KEYWORDS).find(([kw]) => lowerPrompt.includes(kw))?.[1];
    const relevantAssets = await retrieveAssets(prompt, categoryFilter, 5).catch(() => []);
    const augmentedPrompt =
      relevantAssets.length > 0
        ? `${prompt}\n\nAVAILABLE ASSETS (use assetId from these when calling add_free_element):\n${JSON.stringify(
            relevantAssets.map((a: any) => ({
              assetId: String(a._id),
              name: a.name,
              category: a.category,
              style: a.style,
              config: a.jsonConfig,
            })),
            null,
            2,
          )}`
        : prompt;

    console.log("AUGMENTED PROMPT", augmentedPrompt)

    // Let Gemini pick the right tool, then route to the matching handler
    const { toolName, args, tokensUsed } = await geminiService.executeChatAction(augmentedPrompt, history);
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
