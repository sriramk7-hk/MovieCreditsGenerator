import { v4 as uuidv4 } from 'uuid';
import { ProjectModel } from '../../../models/Project.model';
import { TemplateModel } from '../../../models/Template.model';
import { FreeElementAssetModel } from '../../../models/FreeElementAsset.model';
import { CreditModel } from '../../../models/Credit.model';
import { createError } from '../../../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../../../types/template.types';
import { ChatActionType } from '@shared/types/chat.types';
import type { ActionContext, ToolResult } from './types';

// Load project + video from DB — used by every mutating handler
async function loadProjectVideo(ctx: ActionContext) {
  const project = await ProjectModel.findById(ctx.projectId);
  if (!project) throw createError('Project not found', 404);
  const video = (project.videos as any).id(ctx.videoId);
  if (!video) throw createError('Video not found', 404);
  return { project, video };
}

const VALID_COLOR_TARGETS = ['background', 'entryName', 'characterName', 'roleTitle', 'departmentHeader', 'accent'] as const;
const VALID_FONT_TARGETS  = ['departmentHeader', 'roleTitle', 'entryName', 'characterName'] as const;

export async function handleUpdateColor(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { target, color, reason } = args as { target: string; color: string; reason?: string };

  if (!VALID_COLOR_TARGETS.includes(target as any))
    throw createError(`Invalid color target "${target}". Must be one of: ${VALID_COLOR_TARGETS.join(', ')}`, 400);

  const { project, video } = await loadProjectVideo(ctx);
  const mods = (video.templateModifications as any) ?? {};
  (video.templateModifications as any) = { ...mods, colors: { ...(mods.colors ?? {}), [target]: color } };
  await project.save();

  const message = reason ? `Updated ${target} color to ${color} — ${reason}` : `Updated ${target} color to ${color}`;
  return { success: true, actionType: ChatActionType.MODIFICATIONS_UPDATED, modifications: { colors: { [target]: color } }, message, assistantContent: message };
}

export async function handleUpdateFont(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { target, ...fontFields } = args as { target: string } & Record<string, any>;

  if (!VALID_FONT_TARGETS.includes(target as any))
    throw createError(`Invalid font target "${target}". Must be one of: ${VALID_FONT_TARGETS.join(', ')}`, 400);

  const patch = Object.fromEntries(Object.entries(fontFields).filter(([, v]) => v !== undefined));
  const { project, video } = await loadProjectVideo(ctx);
  const mods = (video.templateModifications as any) ?? {};
  const existingFonts = mods.fonts ?? {};
  (video.templateModifications as any) = {
    ...mods,
    fonts: { ...existingFonts, [target]: { ...(existingFonts[target] ?? {}), ...patch } },
  };
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Updated ${target} font: ${changed}`;
  return { success: true, actionType: ChatActionType.MODIFICATIONS_UPDATED, modifications: { fonts: { [target]: patch } }, message, assistantContent: message };
}

export async function handleUpdateSpacing(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const patch = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
  const { project, video } = await loadProjectVideo(ctx);
  const mods = (video.templateModifications as any) ?? {};
  (video.templateModifications as any) = { ...mods, spacing: { ...(mods.spacing ?? {}), ...patch } };
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Updated spacing: ${changed}`;
  return { success: true, actionType: ChatActionType.MODIFICATIONS_UPDATED, modifications: { spacing: patch }, message, assistantContent: message };
}

export async function handleUpdateLayout(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const patch = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
  const { project, video } = await loadProjectVideo(ctx);
  const mods = (video.templateModifications as any) ?? {};
  (video.templateModifications as any) = { ...mods, layout: { ...(mods.layout ?? {}), ...patch } };
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Updated layout: ${changed}`;
  return { success: true, actionType: ChatActionType.MODIFICATIONS_UPDATED, modifications: { layout: patch }, message, assistantContent: message };
}

export async function handleApplyTemplate(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { project, video } = await loadProjectVideo(ctx);
  const promptLabel = ctx.userPrompt ?? '';

  const newTemplate = new TemplateModel({
    ...DEFAULT_TEMPLATE,
    ...args,
    isBuiltIn: false,
    name: args.name || `AI: ${promptLabel.substring(0, 20)}...`,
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

  // Apply to the current video: swap baseTemplateId and clear stale modifications
  video.baseTemplateId = newTemplate._id;
  (video.templateModifications as any) = {};
  await project.save();

  return {
    success: true,
    actionType: ChatActionType.TEMPLATE_CREATED,
    template: newTemplate.toObject(),
    templateId: newTemplate.id,
    appliedTemplateId: String(newTemplate._id),
    message: `Applied template "${newTemplate.name}" to your credits`,
    assistantContent: `Applied "${newTemplate.name}"`,
  };
}

function findOrCreateDept(credit: any, departmentName: string): any {
  let dept = credit.departments.find((d: any) => d.name.toLowerCase() === departmentName.toLowerCase());
  if (!dept) {
    const nextOrder = credit.departments.length > 0
      ? Math.max(...credit.departments.map((d: any) => d.order)) + 1
      : 1;
    credit.departments.push({ name: departmentName, order: nextOrder, roles: [] });
    dept = credit.departments[credit.departments.length - 1];
  }
  return dept;
}

function findOrCreateRole(dept: any, roleTitle: string, layoutType = 'block'): any {
  let role = dept.roles.find((r: any) => r.title.toLowerCase() === roleTitle.toLowerCase());
  if (!role) {
    const nextOrder = dept.roles.length > 0
      ? Math.max(...dept.roles.map((r: any) => r.order)) + 1
      : 1;
    dept.roles.push({ title: roleTitle, order: nextOrder, layoutType, entries: [] });
    role = dept.roles[dept.roles.length - 1];
  }
  return role;
}

export async function handleAddCreditRole(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { departmentName, roleTitle, layoutType } = args as { departmentName: string; roleTitle: string; layoutType?: string };

  const credit = await CreditModel.findById(ctx.creditId);
  if (!credit) throw createError('Credit document not found for this project', 404);

  const dept = findOrCreateDept(credit, departmentName);
  const alreadyExists = dept.roles.some((r: any) => r.title.toLowerCase() === roleTitle.toLowerCase());
  if (!alreadyExists) {
    findOrCreateRole(dept, roleTitle, layoutType ?? 'block');
    await credit.save();
  }

  const message = alreadyExists
    ? `Role "${roleTitle}" already exists in "${departmentName}"`
    : `Added role "${roleTitle}" to "${departmentName}"`;
  return {
    success: true,
    actionType: ChatActionType.CREDITS_UPDATED,
    modifications: { addedRole: { departmentName, roleTitle } },
    credit: credit.toObject(),
    message,
    assistantContent: message,
  };
}

export async function handleAddCreditEntry(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { departmentName, roleTitle, entryName, characterName } = args as {
    departmentName: string; roleTitle: string; entryName: string; characterName?: string;
  };

  const credit = await CreditModel.findById(ctx.creditId);
  if (!credit) throw createError('Credit document not found for this project', 404);

  const dept = findOrCreateDept(credit, departmentName);
  const role = findOrCreateRole(dept, roleTitle);

  const alreadyExists = role.entries.some((e: any) => e.name.toLowerCase() === entryName.toLowerCase());
  if (!alreadyExists) {
    const entry: Record<string, any> = { name: entryName, type: 'text' };
    if (characterName) entry.characterName = characterName;
    role.entries.push(entry);
  }
  await credit.save();

  const detail = characterName ? ` as "${characterName}"` : '';
  const message = alreadyExists
    ? `"${entryName}" already exists in role "${roleTitle}"`
    : `Added "${entryName}"${detail} to "${roleTitle}" in "${departmentName}"`;
  return {
    success: true,
    actionType: ChatActionType.CREDITS_UPDATED,
    modifications: { addedEntry: { departmentName, roleTitle, entryName, characterName } },
    credit: credit.toObject(),
    message,
    assistantContent: message,
  };
}

function upsertOverride(overrides: Array<{ targetId: any; overrides: any }>, targetId: string, patch: Record<string, any>): void {
  const existing = overrides.find((o) => String(o.targetId) === targetId);
  if (existing) Object.assign(existing.overrides, patch);
  else overrides.push({ targetId, overrides: patch });
}

export async function handleUpdateRoleStyle(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { roleTitle, ...styleFields } = args as { roleTitle: string } & Record<string, any>;
  const patch = Object.fromEntries(Object.entries(styleFields).filter(([, v]) => v !== undefined));

  const credit = await CreditModel.findById(ctx.creditId).lean();
  if (!credit) throw createError('Credit document not found for this project', 404);

  let targetId: string | undefined;
  for (const dept of credit.departments) {
    const role = (dept.roles as any[]).find((r: any) => r.title?.toLowerCase() === roleTitle.toLowerCase());
    if (role) { targetId = String(role._id); break; }
  }
  if (!targetId) throw createError(`Role "${roleTitle}" not found in credits`, 404);

  const { project, video } = await loadProjectVideo(ctx);
  upsertOverride(video.roleOverrides, targetId, patch);
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Applied style override to role "${roleTitle}": ${changed}`;
  return {
    success: true,
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { roleOverride: { roleTitle, targetId, ...patch } },
    message,
    assistantContent: message,
  };
}

export async function handleUpdateEntryStyle(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { entryName, ...styleFields } = args as { entryName: string } & Record<string, any>;
  const patch = Object.fromEntries(Object.entries(styleFields).filter(([, v]) => v !== undefined));

  const credit = await CreditModel.findById(ctx.creditId).lean();
  if (!credit) throw createError('Credit document not found for this project', 404);

  let targetId: string | undefined;
  outer: for (const dept of credit.departments) {
    for (const role of (dept.roles as any[])) {
      const entry = (role.entries as any[])?.find((e: any) => e.name?.toLowerCase() === entryName.toLowerCase());
      if (entry) { targetId = String(entry._id); break outer; }
    }
  }
  if (!targetId) throw createError(`Entry "${entryName}" not found in credits`, 404);

  const { project, video } = await loadProjectVideo(ctx);
  upsertOverride(video.entryOverrides, targetId, patch);
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Applied style override to "${entryName}": ${changed}`;
  return {
    success: true,
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { entryOverride: { entryName, targetId, ...patch } },
    message,
    assistantContent: message,
  };
}

export async function handleApplyTextEffect(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { target, targetName, effectType, ...params } = args as {
    target: 'role' | 'entry'; targetName: string; effectType: 'shadow' | 'glow' | 'gradient' | 'stroke';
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

  const credit = await CreditModel.findById(ctx.creditId).lean();
  if (!credit) throw createError('Credit document not found for this project', 404);

  const { project, video } = await loadProjectVideo(ctx);
  let targetId: string | undefined;

  if (target === 'role') {
    for (const dept of credit.departments) {
      const role = (dept.roles as any[]).find((r: any) => r.title?.toLowerCase() === targetName.toLowerCase());
      if (role) { targetId = String(role._id); break; }
    }
    if (!targetId) throw createError(`Role "${targetName}" not found in credits`, 404);
    upsertOverride(video.roleOverrides, targetId, patch);
  } else {
    outer: for (const dept of credit.departments) {
      for (const role of (dept.roles as any[])) {
        const entry = (role.entries as any[])?.find((e: any) => e.name?.toLowerCase() === targetName.toLowerCase());
        if (entry) { targetId = String(entry._id); break outer; }
      }
    }
    if (!targetId) throw createError(`Entry "${targetName}" not found in credits`, 404);
    upsertOverride(video.entryOverrides, targetId, patch);
  }

  await project.save();
  const message = `Applied ${effectType} effect to "${targetName}"`;
  return {
    success: true,
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { textEffect: { target, targetName, effectType, ...patch } },
    message,
    assistantContent: message,
  };
}

export async function handleAddFreeElement(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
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

  const { project, video } = await loadProjectVideo(ctx);
  video.freeElements.push(element);
  await project.save();

  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { freeElement: element },
    message: `Added "${(asset as any).name}" to the canvas`,
    assistantContent: `Placed "${(asset as any).name}" at (${args.x}, ${args.y})`,
  };
}
