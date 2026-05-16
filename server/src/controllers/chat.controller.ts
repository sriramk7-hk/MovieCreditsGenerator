import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ChatSessionModel } from '../models/ChatSession.model';
import { ProjectModel } from '../models/Project.model';
import { TemplateModel } from '../models/Template.model';
import { FreeElementAssetModel } from '../models/FreeElementAsset.model';
import { CreditModel } from '../models/Credit.model';
import { geminiService } from '../services/gemini.service';
import { AgentOrchestrator } from '../services/agent.orchestrator';
import { retrieveAssets } from '../services/embedding.service';
import { createError } from '../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { ChatActionType } from '@shared/types/chat.types';
import { PROMPT_CATEGORY_KEYWORDS } from '../constants/mediaCategory';

const orchestrator = new AgentOrchestrator(geminiService);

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
  // CREDITS_UPDATED
  credit?: any;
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

function findOrCreateDept(credit: any, departmentName: string): any {
  let dept = credit.departments.find(
    (d: any) => d.name.toLowerCase() === departmentName.toLowerCase(),
  );
  if (!dept) {
    const nextOrder =
      credit.departments.length > 0
        ? Math.max(...credit.departments.map((d: any) => d.order)) + 1
        : 1;
    credit.departments.push({ name: departmentName, order: nextOrder, roles: [] });
    dept = credit.departments[credit.departments.length - 1];
  }
  return dept;
}

function findOrCreateRole(dept: any, roleTitle: string, layoutType = 'block'): any {
  let role = dept.roles.find(
    (r: any) => r.title.toLowerCase() === roleTitle.toLowerCase(),
  );
  if (!role) {
    const nextOrder =
      dept.roles.length > 0
        ? Math.max(...dept.roles.map((r: any) => r.order)) + 1
        : 1;
    dept.roles.push({ title: roleTitle, order: nextOrder, layoutType, entries: [] });
    role = dept.roles[dept.roles.length - 1];
  }
  return role;
}

async function handleAddCreditRole(
  args: Record<string, any>,
  { project }: ActionContext,
): Promise<ActionResult> {
  const { departmentName, roleTitle, layoutType } = args as {
    departmentName: string;
    roleTitle: string;
    layoutType?: string;
  };

  const credit = await CreditModel.findById(project.creditId);
  if (!credit) throw createError('Credit document not found for this project', 404);

  const dept = findOrCreateDept(credit, departmentName);
  const alreadyExists = dept.roles.some(
    (r: any) => r.title.toLowerCase() === roleTitle.toLowerCase(),
  );

  if (!alreadyExists) {
    findOrCreateRole(dept, roleTitle, layoutType ?? 'block');
    await credit.save();
  }

  const message = alreadyExists
    ? `Role "${roleTitle}" already exists in "${departmentName}"`
    : `Added role "${roleTitle}" to "${departmentName}"`;

  return {
    actionType: ChatActionType.CREDITS_UPDATED,
    modifications: { addedRole: { departmentName, roleTitle } },
    credit: credit.toObject(),
    project,
    message,
    assistantContent: message,
  };
}

async function handleAddCreditEntry(
  args: Record<string, any>,
  { project }: ActionContext,
): Promise<ActionResult> {
  const { departmentName, roleTitle, entryName, characterName } = args as {
    departmentName: string;
    roleTitle: string;
    entryName: string;
    characterName?: string;
  };

  const credit = await CreditModel.findById(project.creditId);
  if (!credit) throw createError('Credit document not found for this project', 404);

  const dept = findOrCreateDept(credit, departmentName);
  const role = findOrCreateRole(dept, roleTitle);

  const alreadyExists = role.entries.some(
    (e: any) => e.name.toLowerCase() === entryName.toLowerCase(),
  );
  if (!alreadyExists) {
    const entry: Record<string, any> = { name: entryName, type: 'text' };
    if (characterName) entry.characterName = characterName;
    role.entries.push(entry);
  }

  await credit.save(); // pre-save hook recomputes totalEntries

  const detail = characterName ? ` as "${characterName}"` : '';
  const message = alreadyExists
    ? `"${entryName}" already exists in role "${roleTitle}"`
    : `Added "${entryName}"${detail} to "${roleTitle}" in "${departmentName}"`;

  return {
    actionType: ChatActionType.CREDITS_UPDATED,
    modifications: { addedEntry: { departmentName, roleTitle, entryName, characterName } },
    credit: credit.toObject(),
    project,
    message,
    assistantContent: message,
  };
}

function upsertOverride(
  overrides: Array<{ targetId: any; overrides: any }>,
  targetId: string,
  patch: Record<string, any>,
): void {
  const existing = overrides.find((o) => String(o.targetId) === targetId);
  if (existing) {
    Object.assign(existing.overrides, patch);
  } else {
    overrides.push({ targetId, overrides: patch });
  }
}

async function handleUpdateRoleStyle(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const { roleTitle, ...styleFields } = args as { roleTitle: string } & Record<string, any>;
  const patch = Object.fromEntries(Object.entries(styleFields).filter(([, v]) => v !== undefined));

  const credit = await CreditModel.findById(project.creditId).lean();
  if (!credit) throw createError('Credit document not found for this project', 404);

  let targetId: string | undefined;
  for (const dept of credit.departments) {
    const role = dept.roles.find((r) => r.title.toLowerCase() === roleTitle.toLowerCase());
    if (role) { targetId = String((role as any)._id); break; }
  }
  if (!targetId) throw createError(`Role "${roleTitle}" not found in credits`, 404);

  upsertOverride(video.roleOverrides, targetId, patch);
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Applied style override to role "${roleTitle}": ${changed}`;
  return {
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { roleOverride: { roleTitle, targetId, ...patch } },
    project,
    message,
    assistantContent: message,
  };
}

async function handleUpdateEntryStyle(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const { entryName, ...styleFields } = args as { entryName: string } & Record<string, any>;
  const patch = Object.fromEntries(Object.entries(styleFields).filter(([, v]) => v !== undefined));

  const credit = await CreditModel.findById(project.creditId).lean();
  if (!credit) throw createError('Credit document not found for this project', 404);

  let targetId: string | undefined;
  outer: for (const dept of credit.departments) {
    for (const role of dept.roles) {
      const entry = role.entries.find((e) => e.name.toLowerCase() === entryName.toLowerCase());
      if (entry) { targetId = String((entry as any)._id); break outer; }
    }
  }
  if (!targetId) throw createError(`Entry "${entryName}" not found in credits`, 404);

  upsertOverride(video.entryOverrides, targetId, patch);
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Applied style override to "${entryName}": ${changed}`;
  return {
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { entryOverride: { entryName, targetId, ...patch } },
    project,
    message,
    assistantContent: message,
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

async function handleApplyTextEffect(
  args: Record<string, any>,
  { project, video }: ActionContext,
): Promise<ActionResult> {
  const { target, targetName, effectType, ...params } = args as {
    target: 'role' | 'entry';
    targetName: string;
    effectType: 'shadow' | 'glow' | 'gradient' | 'stroke';
  } & Record<string, any>;

  const patch: Record<string, any> = {};
  if (effectType === 'shadow') {
    if (params.shadowOffsetX !== undefined) patch.textShadowOffsetX = params.shadowOffsetX;
    if (params.shadowOffsetY !== undefined) patch.textShadowOffsetY = params.shadowOffsetY;
    if (params.shadowBlur    !== undefined) patch.textShadowBlur    = params.shadowBlur;
    if (params.shadowColor   !== undefined) patch.textShadowColor   = params.shadowColor;
  } else if (effectType === 'glow') {
    if (params.glowColor  !== undefined) patch.glowColor  = params.glowColor;
    if (params.glowSize   !== undefined) patch.glowSize   = params.glowSize;
    if (params.glowLayers !== undefined) patch.glowLayers = params.glowLayers;
  } else if (effectType === 'gradient') {
    if (params.gradientColors !== undefined) patch.gradientColors = params.gradientColors;
    if (params.gradientAngle  !== undefined) patch.gradientAngle  = params.gradientAngle;
  } else if (effectType === 'stroke') {
    if (params.strokeWidth !== undefined) patch.strokeWidth = params.strokeWidth;
    if (params.strokeColor !== undefined) patch.strokeColor = params.strokeColor;
  }

  const credit = await CreditModel.findById(project.creditId).lean();
  if (!credit) throw createError('Credit document not found for this project', 404);

  let targetId: string | undefined;
  if (target === 'role') {
    for (const dept of credit.departments) {
      const role = dept.roles.find((r) => r.title.toLowerCase() === targetName.toLowerCase());
      if (role) { targetId = String((role as any)._id); break; }
    }
    if (!targetId) throw createError(`Role "${targetName}" not found in credits`, 404);
    upsertOverride(video.roleOverrides, targetId, patch);
  } else {
    outer: for (const dept of credit.departments) {
      for (const role of dept.roles) {
        const entry = role.entries.find((e) => e.name.toLowerCase() === targetName.toLowerCase());
        if (entry) { targetId = String((entry as any)._id); break outer; }
      }
    }
    if (!targetId) throw createError(`Entry "${targetName}" not found in credits`, 404);
    upsertOverride(video.entryOverrides, targetId, patch);
  }

  await project.save();
  const message = `Applied ${effectType} effect to "${targetName}"`;
  return {
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { textEffect: { target, targetName, effectType, ...patch } },
    project,
    message,
    assistantContent: message,
  };
}

// ── Handler registry — add new tools here ────────────────────────────────────

const ACTION_HANDLERS: Record<string, ActionHandler> = {
  update_color:       handleUpdateColor,
  update_font:        handleUpdateFont,
  update_spacing:     handleUpdateSpacing,
  update_layout:      handleUpdateLayout,
  update_role_style:  handleUpdateRoleStyle,
  update_entry_style: handleUpdateEntryStyle,
  apply_text_effect:  handleApplyTextEffect,
  add_credit_role:    handleAddCreditRole,
  add_credit_entry:   handleAddCreditEntry,
  add_free_element:   handleAddFreeElement,
  apply_template:     handleApplyTemplate,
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
    // Load credit index for role/entry style override context
    const credit = project.creditId
      ? await CreditModel.findById(project.creditId, { departments: 1 }).lean()
      : null;
    const creditContext = credit
      ? credit.departments.map((d: any) => ({
          departmentName: d.name,
          roles: d.roles.map((r: any) => ({
            roleTitle: r.title,
            entries:   r.entries.map((e: any) => e.name),
          })),
        }))
      : [];

    // Build context block for the planning agent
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

    // Run the multi-agent orchestrator: plan → validate → execute
    // Pass the clean user prompt; context is injected via contextBlock separately.
    const orchestratorResult = await orchestrator.run(
      prompt,
      history,
      contextBlock,
      { prompt, project, video },
      ACTION_HANDLERS,
    );

    // HITL: execution was blocked — persist only the user turn and return options
    if (orchestratorResult.requiresHumanInput) {
      const isFirst = session.messages.length === 0;
      const hitlOp: any = {
        $push: { messages: { role: 'user', content: prompt, creditsUsed: 0, timestamp: new Date() } },
        $inc: { totalCreditsUsed: orchestratorResult.totalTokensUsed },
      };
      if (isFirst) hitlOp.$set = { title: prompt.substring(0, 50) };
      await ChatSessionModel.findByIdAndUpdate(sessionId, hitlOp);
      res.json({
        success: true,
        data: {
          actionType: ChatActionType.HUMAN_INPUT_REQUIRED,
          message: orchestratorResult.humanInputContext!.reason,
          humanInputContext: orchestratorResult.humanInputContext,
          creditsUsed: orchestratorResult.totalTokensUsed,
        },
      });
      return;
    }

    // Aggregate results from all executed actions
    const results = orchestratorResult.results as ActionResult[];
    const last = results[results.length - 1];
    const allMessages = results.map(r => r.message).join(' ');
    const allAssistantContent = results.map(r => r.assistantContent).join(' ');
    const finalResult: ActionResult = { ...last, message: allMessages, assistantContent: allAssistantContent };
    const tokensUsed = orchestratorResult.totalTokensUsed;

    // Persist both turns + update session credit counter
    const isFirstMessage = session.messages.length === 0;
    const updateOp: any = {
      $push: {
        messages: {
          $each: [
            { role: 'user',      content: prompt,                        creditsUsed: 0,          timestamp: new Date() },
            { role: 'assistant', content: finalResult.assistantContent,  creditsUsed: tokensUsed,
              ...(finalResult.appliedTemplateId ? { appliedTemplateId: finalResult.appliedTemplateId } : {}),
              timestamp: new Date() },
          ],
        },
      },
      $inc: { totalCreditsUsed: tokensUsed },
    };
    if (isFirstMessage) updateOp.$set = { title: prompt.substring(0, 50) };
    await ChatSessionModel.findByIdAndUpdate(sessionId, updateOp);

    const { assistantContent: _drop, ...responseData } = finalResult;
    res.json({ success: true, data: { ...responseData, creditsUsed: tokensUsed } });
  } catch (error) {
    next(error);
  }
}
