import { v4 as uuidv4 } from 'uuid';
import { ProjectModel } from '../../../models/Project.model';
import { TemplateModel } from '../../../models/Template.model';
import { FreeElementAssetModel } from '../../../models/FreeElementAsset.model';
import { CreditModel } from '../../../models/Credit.model';
import { createError } from '../../../middleware/error.middleware';
import { DEFAULT_TEMPLATE } from '../../../types/template.types';
import { ChatActionType } from '@shared/types/chat.types';
import type { ActionContext, ToolResult } from './types';
import { generateAIHtmlScene } from '../ai-scene-agent';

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

const FONT_STYLE_FIELDS = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color',
  'letterSpacing', 'lineHeight',
  'textDecoration', 'textDecorationStyle', 'textDecorationColor', 'textDecorationThickness',
  'textTransform', 'isHighlighted',
] as const;

export async function handleSetFontStyle(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { scope, templateTarget, targetName, replace, ...rest } = args as {
    scope: 'template' | 'role' | 'entry';
    templateTarget?: string;
    targetName?: string;
    replace?: boolean;
  } & Record<string, any>;

  const patch = Object.fromEntries(
    FONT_STYLE_FIELDS
      .filter((k) => rest[k] !== undefined)
      .map((k) => [k, rest[k]]),
  );

  if (Object.keys(patch).length === 0) throw createError('No font style fields provided', 400);

  if (scope === 'template') {
    const validTargets = ['departmentHeader', 'roleTitle', 'entryName', 'characterName'];
    if (!templateTarget || !validTargets.includes(templateTarget))
      throw createError(`templateTarget must be one of: ${validTargets.join(', ')}`, 400);

    const { project, video } = await loadProjectVideo(ctx);
    const mods = (video.templateModifications as any) ?? {};
    const existingFonts = mods.fonts ?? {};
    const base = replace ? {} : (existingFonts[templateTarget] ?? {});
    (video.templateModifications as any) = {
      ...mods,
      fonts: { ...existingFonts, [templateTarget]: { ...base, ...patch } },
    };
    await project.save();

    const message = `${replace ? 'Set' : 'Updated'} font style for template.${templateTarget}`;
    return {
      success: true,
      actionType: ChatActionType.MODIFICATIONS_UPDATED,
      modifications: { fonts: { [templateTarget]: patch } },
      message,
      assistantContent: message,
    };
  }

  if (scope === 'role' || scope === 'entry') {
    if (!targetName) throw createError(`targetName is required for scope=${scope}`, 400);

    const credit = await CreditModel.findById(ctx.creditId).lean();
    if (!credit) throw createError('Credit document not found for this project', 404);

    let targetId: string | undefined;

    if (scope === 'role') {
      const nameLower = String(targetName).toLowerCase();
      outer: for (const dept of (credit as any).departments ?? []) {
        for (const role of dept.roles ?? []) {
          if (role.title?.toLowerCase() === nameLower) { targetId = String(role._id); break outer; }
        }
      }
      if (!targetId) throw createError(`Role "${targetName}" not found in credits`, 404);
    } else {
      const nameLower = String(targetName).toLowerCase();
      outer: for (const dept of (credit as any).departments ?? []) {
        for (const role of dept.roles ?? []) {
          for (const entry of role.entries ?? []) {
            if (entry.name?.toLowerCase() === nameLower) { targetId = String(entry._id); break outer; }
          }
        }
      }
      if (!targetId) throw createError(`Entry "${targetName}" not found in credits`, 404);
    }

    const { project, video } = await loadProjectVideo(ctx);
    const overrides: Array<{ targetId: any; overrides: any }> =
      scope === 'role' ? video.roleOverrides : video.entryOverrides;

    const existingEntry = overrides.find((o) => String(o.targetId) === targetId);
    if (existingEntry) {
      existingEntry.overrides = replace ? patch : { ...(existingEntry.overrides ?? {}), ...patch };
    } else {
      overrides.push({ targetId, overrides: patch });
    }
    await project.save();

    const label = scope === 'role' ? `role "${targetName}"` : `entry "${targetName}"`;
    const message = `${replace ? 'Set' : 'Updated'} font style for ${label}`;
    return {
      success: true,
      actionType: ChatActionType.OVERRIDES_UPDATED,
      modifications: { [`${scope}Override`]: { targetName, targetId, ...patch } },
      message,
      assistantContent: message,
    };
  }

  throw createError(`Invalid scope "${scope}". Must be template, role, or entry.`, 400);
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

// Position → canvas coordinate map for a 1920×1080 canvas.
// Corner positions use compact font sizes; centre uses large cinematic sizes.
const CARD_LAYOUTS: Record<string, {
  x: number; titleY: number; entriesY: number;
  align: 'left' | 'center' | 'right';
  width: number; titleSize: number; entrySize: number;
}> = {
  'center':        { x: 0,  titleY: 420, entriesY: 540, align: 'center', width: 1920, titleSize: 18, entrySize: 68 },
  'top-left':      { x: 83, titleY: 86,  entriesY: 134, align: 'left',   width: 900,  titleSize: 18, entrySize: 68 },
  'top-right':     { x: 83, titleY: 86,  entriesY: 134, align: 'right',  width: 1754, titleSize: 18, entrySize: 68 },
  'bottom-left':   { x: 83, titleY: 617, entriesY: 659, align: 'left',   width: 900,  titleSize: 18, entrySize: 68 },
  'bottom-right':  { x: 83, titleY: 617, entriesY: 659, align: 'right',  width: 1754, titleSize: 18, entrySize: 68 },
  'bottom-center': { x: 0,  titleY: 617, entriesY: 659, align: 'center', width: 1920, titleSize: 18, entrySize: 68 },
  'center-right':  { x: 83, titleY: 355, entriesY: 398, align: 'right',  width: 1754, titleSize: 18, entrySize: 68 },
};

export async function handleAddCardSegment(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const {
    cardType      = 'card',
    label         = 'Card Segment',
    durationInSeconds = 5,
    position      = 'center',
    backgroundColor = '#000000',
    animationType = 'fade',
    roleName,
    staticTitle,
    staticSubtitle,
    titleColor    = '#AAAAAA',
    entryColor    = '#FFFFFF',
    fontFamily,
    insertAtIndex,
  } = args;

  const layout = CARD_LAYOUTS[position] ?? CARD_LAYOUTS['center'];

  // Resolve roleId from roleName if provided
  let roleId: string | undefined;
  if (roleName && ctx.creditId) {
    const credit = await CreditModel.findById(ctx.creditId).lean();
    if (credit) {
      for (const dept of (credit as any).departments) {
        const match = (dept.roles as any[]).find(
          (r: any) => r.title?.toLowerCase() === String(roleName).toLowerCase(),
        );
        if (match) { roleId = String(match._id); break; }
      }
    }
    if (!roleId) throw createError(`Role "${roleName}" not found in credits`, 404);
  }

  const fontBase: Record<string, any> = fontFamily ? { fontFamily } : {};
  const textElements: any[] = [];

  if (staticTitle) {
    // Static label (e.g. "A Film By") — literal text, no live role reference
    textElements.push({
      id: uuidv4(),
      text: staticTitle,
      x: layout.x, y: layout.titleY, width: layout.width,
      ...fontBase,
      fontSize: layout.titleSize, fontWeight: 400, fontStyle: 'italic',
      color: titleColor, textAlign: layout.align, letterSpacing: 2,
    });
  } else if (roleId) {
    // Live role title element (e.g. "Directed by" resolved from the credit role)
    textElements.push({
      id: uuidv4(),
      text: roleName,
      x: layout.x, y: layout.titleY, width: layout.width,
      ...fontBase,
      roleId, isRoleTitle: true,
      fontSize: layout.titleSize, fontWeight: 400, fontStyle: 'italic',
      color: titleColor, textAlign: layout.align, letterSpacing: 2,
    });
  }

  if (roleId) {
    // Live entry names element (all entries under the resolved role)
    textElements.push({
      id: uuidv4(),
      text: roleName,
      x: layout.x, y: layout.entriesY, width: layout.width,
      ...fontBase,
      roleId, isRoleTitle: false,
      fontSize: layout.entrySize, fontWeight: 700,
      color: entryColor, textAlign: layout.align,
    });
  }

  if (staticSubtitle) {
    const subtitleY = roleId
      ? layout.entriesY + (position === 'center' ? 90 : 60)
      : layout.entriesY;
    textElements.push({
      id: uuidv4(),
      text: staticSubtitle,
      x: layout.x, y: subtitleY, width: layout.width,
      ...fontBase,
      fontSize: 18, fontWeight: 300, fontStyle: 'italic',
      color: titleColor, textAlign: layout.align, letterSpacing: 0.5,
    });
  }

  const newSequence = {
    id: uuidv4(),
    type: cardType,
    label,
    durationInSeconds,
    sequenceOverrides: { backgroundColor, animationType, textElements },
  };

  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);
  const videoIdx = (projectDoc.videos as any[]).findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  // Determine insertion index:
  //   opening-card → 0 by default (or caller-supplied index)
  //   end-card     → end of array by default (or caller-supplied index)
  //   card         → caller-supplied index, or end of array
  let insertIdx: number | undefined;
  if (insertAtIndex !== undefined) {
    insertIdx = Number(insertAtIndex);
  } else if (cardType === 'opening-card') {
    insertIdx = 0;
  }
  // end-card and plain card with no explicit index → undefined → MongoDB appends to end

  const pushValue: Record<string, any> = insertIdx !== undefined
    ? { $each: [newSequence], $position: insertIdx }
    : newSequence;

  await ProjectModel.findByIdAndUpdate(ctx.projectId, {
    $push: { [`videos.${videoIdx}.sequences`]: pushValue },
  });

  const roleMsg = roleId ? ` with live role reference for "${roleName}" (id: ${roleId})` : '';
  const posMsg  = insertIdx !== undefined ? ` at index ${insertIdx}` : '';
  const message = `Added "${label}" ${cardType} at canvas position ${position}${posMsg}${roleMsg}`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { addedSequence: newSequence },
    message,
    assistantContent: message,
  };
}

export async function handleUpdateSequence(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const {
    sequenceLabel,
    sequenceType: searchType,
    newType,
    newLabel,
    durationInSeconds,
    position,
    backgroundColor,
    animationType,
    roleName,
    staticTitle,
    staticSubtitle,
    titleColor    = '#AAAAAA',
    entryColor    = '#FFFFFF',
    fontFamily,
    roleNames,          // string[] — replace scroll renderManifest with these roles
    excludeRoleNames,   // string[] — remove these roles from the scroll renderManifest
    splitScreenPosition, // 'left' | 'right' | 'top' | 'bottom'
    brollRatio,          // 0.2–0.8 fraction of canvas for b-roll
  } = args;

  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);
  const videos = (projectDoc as any).videos as any[];
  const videoIdx = videos.findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  const sequences: any[] = videos[videoIdx].sequences ?? [];
  let seqIdx = -1;
  if (sequenceLabel) {
    seqIdx = sequences.findIndex((s: any) => s.label?.toLowerCase() === String(sequenceLabel).toLowerCase());
  }
  if (seqIdx === -1 && searchType) {
    seqIdx = sequences.findIndex((s: any) => s.type === searchType);
  }
  if (seqIdx === -1) throw createError(
    `Sequence not found — tried label "${sequenceLabel ?? ''}" and type "${searchType ?? ''}"`, 404,
  );

  const existing = sequences[seqIdx];
  const base = `videos.${videoIdx}.sequences.${seqIdx}`;
  const $set: Record<string, any> = {};

  if (newType)              $set[`${base}.type`]              = newType;
  if (newLabel)             $set[`${base}.label`]             = newLabel;
  if (durationInSeconds !== undefined) $set[`${base}.durationInSeconds`] = durationInSeconds;
  if (backgroundColor)      $set[`${base}.sequenceOverrides.backgroundColor`] = backgroundColor;
  if (animationType)        $set[`${base}.sequenceOverrides.animationType`]   = animationType;

  // Rebuild textElements when converting to (or updating) a card type
  const targetType = newType ?? existing.type;
  const isCard = ['card', 'opening-card', 'end-card', 'name-card'].includes(targetType);

  if (isCard && (position || roleName !== undefined || staticTitle !== undefined || staticSubtitle !== undefined)) {
    const layout = CARD_LAYOUTS[position ?? 'center'] ?? CARD_LAYOUTS['center'];
    const fontBase: Record<string, any> = fontFamily ? { fontFamily } : {};

    let roleId: string | undefined;
    if (roleName && ctx.creditId) {
      const credit = await CreditModel.findById(ctx.creditId).lean();
      if (credit) {
        for (const dept of (credit as any).departments) {
          const match = (dept.roles as any[]).find(
            (r: any) => r.title?.toLowerCase() === String(roleName).toLowerCase(),
          );
          if (match) { roleId = String(match._id); break; }
        }
      }
      if (!roleId) throw createError(`Role "${roleName}" not found in credits`, 404);
    }

    const textElements: any[] = [];
    if (staticTitle) {
      textElements.push({
        id: uuidv4(), text: staticTitle,
        x: layout.x, y: layout.titleY, width: layout.width,
        ...fontBase, fontSize: layout.titleSize, fontWeight: 400, fontStyle: 'italic',
        color: titleColor, textAlign: layout.align, letterSpacing: 2,
      });
    } else if (roleId) {
      textElements.push({
        id: uuidv4(), text: roleName,
        x: layout.x, y: layout.titleY, width: layout.width,
        ...fontBase, roleId, isRoleTitle: true,
        fontSize: layout.titleSize, fontWeight: 400, fontStyle: 'italic',
        color: titleColor, textAlign: layout.align, letterSpacing: 2,
      });
    }
    if (roleId) {
      textElements.push({
        id: uuidv4(), text: roleName,
        x: layout.x, y: layout.entriesY, width: layout.width,
        ...fontBase, roleId, isRoleTitle: false,
        fontSize: layout.entrySize, fontWeight: 700,
        color: entryColor, textAlign: layout.align,
      });
    }
    if (staticSubtitle) {
      const subtitleY = roleId
        ? layout.entriesY + ((!position || position === 'center') ? 90 : 60)
        : layout.entriesY;
      textElements.push({
        id: uuidv4(), text: staticSubtitle,
        x: layout.x, y: subtitleY, width: layout.width,
        ...fontBase, fontSize: 18, fontWeight: 300, fontStyle: 'italic',
        color: titleColor, textAlign: layout.align, letterSpacing: 0.5,
      });
    }
    if (textElements.length > 0) {
      $set[`${base}.sequenceOverrides.textElements`] = textElements;
    }
  }

  // Update renderManifest for scroll sequences when role filters are provided
  if (targetType === 'scroll' && (roleNames || excludeRoleNames)) {
    const creditDoc = ctx.creditId ? await CreditModel.findById(ctx.creditId).lean() : null;
    if (creditDoc) {
      let newManifest: { targetId: string; itemType: string; order: number; textContent?: string }[];

      if (roleNames && (roleNames as string[]).length > 0) {
        // Replace entire manifest with the specified roles (throws on unknown names)
        newManifest = buildManifestFromCredit(creditDoc, { roleNames, excludeRoleNames });
      } else {
        // Filter existing manifest — resolve exclusion IDs gracefully (skip unknown names)
        const excludeIds = new Set<string>();
        for (const dept of (creditDoc as any).departments ?? []) {
          for (const role of dept.roles ?? []) {
            if (role.itemType !== 'text-block') {
              const roleLower = (role.title ?? '').toLowerCase();
              for (const name of (excludeRoleNames as string[])) {
                const nameLower = name.toLowerCase();
                if (roleLower === nameLower || roleLower.includes(nameLower) || nameLower.includes(roleLower)) {
                  excludeIds.add(String(role._id));
                }
              }
            }
          }
        }
        const existingManifest: any[] = existing.renderManifest ?? [];
        newManifest = existingManifest
          .filter((item: any) => !excludeIds.has(item.targetId))
          .map((item: any, idx: number) => ({ ...item, order: idx }));
      }

      $set[`${base}.renderManifest`] = newManifest;
      $set[`${base}.isSelectiveScroll`] = true;
    }
  }

  // Update splitScreenConfig when converting to or reconfiguring a split-screen sequence
  if (targetType === 'split-screen' && (splitScreenPosition !== undefined || brollRatio !== undefined)) {
    if (splitScreenPosition) $set[`${base}.splitScreenConfig.position`] = splitScreenPosition;
    if (brollRatio !== undefined) {
      $set[`${base}.splitScreenConfig.brollRatio`] = Math.max(0.2, Math.min(0.8, Number(brollRatio)));
    }
  }

  if (Object.keys($set).length === 0) throw createError('No update fields provided', 400);

  await ProjectModel.findByIdAndUpdate(ctx.projectId, { $set });

  const from = existing.type !== (newType ?? existing.type) ? `${existing.type} → ${newType}` : existing.type;
  const message = `Updated sequence "${existing.label || existing.type}": ${from}`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { updatedSequence: { seqIdx, ...args } },
    message,
    assistantContent: message,
  };
}

// ── Shared helper: resolve role names → manifest items from a Credit document ──────────────────

function buildManifestFromCredit(
  creditDoc: any,
  opts: {
    roleNames?: string[];       // include only these roles (undefined = all)
    excludeRoleNames?: string[]; // names to remove (applied after roleNames filter)
  },
): { targetId: string; itemType: string; order: number; textContent?: string }[] {
  const allRoles: { id: string; title: string }[] = [];
  const allItems: { id: string; title?: string; itemType: string; textContent?: string }[] = [];

  for (const dept of (creditDoc as any).departments ?? []) {
    for (const item of dept.roles ?? []) {
      allItems.push({
        id: String(item._id),
        title: item.title ?? '',
        itemType: item.itemType === 'text-block' ? 'text-block' : 'role',
        textContent: item.textContent,
      });
      if (item.itemType !== 'text-block') {
        allRoles.push({ id: String(item._id), title: item.title ?? '' });
      }
    }
  }

  // Case-insensitive exact match, then partial fallback
  function resolveId(name: string): string | null {
    const lower = name.toLowerCase();
    let m = allRoles.find((r) => r.title.toLowerCase() === lower);
    if (!m) m = allRoles.find((r) => r.title.toLowerCase().includes(lower) || lower.includes(r.title.toLowerCase()));
    return m ? m.id : null;
  }

  let items: typeof allItems;
  if (opts.roleNames && opts.roleNames.length > 0) {
    // Explicit list — text-blocks are not included unless user names them
    const notFound: string[] = [];
    items = [];
    for (const name of opts.roleNames) {
      const id = resolveId(name);
      if (id) {
        const found = allItems.find((i) => i.id === id);
        if (found) items.push(found);
      } else {
        notFound.push(name);
      }
    }
    if (notFound.length > 0) {
      throw new Error(`Role(s) not found: ${notFound.join(', ')}. Use exact role titles from CREDIT ROLES & ENTRIES context.`);
    }
  } else {
    // All items (roles + text-blocks) in schema order
    items = allItems;
  }

  // Apply exclusions (only affects roles, not text-blocks)
  if (opts.excludeRoleNames && opts.excludeRoleNames.length > 0) {
    const excludeIds = new Set(
      opts.excludeRoleNames.map(resolveId).filter(Boolean) as string[],
    );
    items = items.filter((i) => !excludeIds.has(i.id));
  }

  return items.map((item, idx) => ({
    targetId: item.id,
    itemType: item.itemType,
    order: idx,
    ...(item.itemType === 'text-block' ? { textContent: item.textContent ?? '' } : {}),
  }));
}

// ─────────────────────────────────────────────────────────────────────────────

export async function handleAddScrollSegment(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const {
    label            = 'Credits Roll',
    durationInSeconds = 120,
    roleNames,
    excludeRoleNames,
    insertAtIndex,
  } = args;

  const creditDoc = ctx.creditId ? await CreditModel.findById(ctx.creditId).lean() : null;

  let renderManifest: ReturnType<typeof buildManifestFromCredit> = [];
  if (creditDoc) {
    renderManifest = buildManifestFromCredit(creditDoc, { roleNames, excludeRoleNames });
  }

  const newSequence = {
    id: uuidv4(),
    type: 'scroll',
    label,
    durationInSeconds,
    isSelectiveScroll: true,
    renderManifest,
    sequenceOverrides: {},
  };

  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);
  const videoIdx = (projectDoc.videos as any[]).findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  const pushValue: Record<string, any> = insertAtIndex !== undefined
    ? { $each: [newSequence], $position: Number(insertAtIndex) }
    : newSequence;

  await ProjectModel.findByIdAndUpdate(ctx.projectId, {
    $push: { [`videos.${videoIdx}.sequences`]: pushValue },
  });

  const posMsg = insertAtIndex !== undefined ? ` at index ${insertAtIndex}` : '';
  const message = `Added scroll segment "${label}" with ${renderManifest.length} items${posMsg}`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { addedSequence: newSequence },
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

  const projectDoc2 = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc2) throw createError('Project not found', 404);
  const vIdx = (projectDoc2.videos as any[]).findIndex((v: any) => String(v._id) === ctx.videoId);
  if (vIdx === -1) throw createError('Video not found', 404);

  await ProjectModel.findByIdAndUpdate(ctx.projectId, {
    $push: { [`videos.${vIdx}.freeElements`]: element },
  });

  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { freeElement: element },
    message: `Added "${(asset as any).name}" to the canvas`,
    assistantContent: `Placed "${(asset as any).name}" at (${args.x}, ${args.y})`,
  };
}

export async function handleSetRoleLayout(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { roleTitle, characterPosition, roleTitlePosition, columns } = args as {
    roleTitle: string;
    characterPosition?: 'left' | 'right';
    roleTitlePosition?: 'top' | 'left';
    columns?: 1 | 2 | 3;
  };

  const patch: Record<string, any> = {};
  if (characterPosition !== undefined) patch.characterPosition = characterPosition;
  if (roleTitlePosition !== undefined) patch.roleTitlePosition = roleTitlePosition;
  if (columns !== undefined) patch.columns = columns;
  if (Object.keys(patch).length === 0) throw createError('Provide at least one layout field to set', 400);

  const credit = await CreditModel.findById(ctx.creditId).lean();
  if (!credit) throw createError('Credit document not found', 404);

  let targetId: string | undefined;
  for (const dept of (credit as any).departments ?? []) {
    const role = (dept.roles as any[]).find(
      (r: any) => r.title?.toLowerCase() === String(roleTitle).toLowerCase(),
    );
    if (role) { targetId = String(role._id); break; }
  }
  if (!targetId) throw createError(`Role "${roleTitle}" not found in credits`, 404);

  const { project, video } = await loadProjectVideo(ctx);
  upsertOverride(video.roleOverrides, targetId, patch);
  await project.save();

  const changed = Object.keys(patch).join(', ');
  const message = `Applied layout override to role "${roleTitle}": ${changed}`;
  return {
    success: true,
    actionType: ChatActionType.OVERRIDES_UPDATED,
    modifications: { roleLayoutOverride: { roleTitle, targetId, ...patch } },
    message,
    assistantContent: message,
  };
}

const CARD_FONT_FIELDS = [
  'color', 'fontSize', 'fontWeight', 'fontFamily', 'fontStyle',
  'letterSpacing', 'textTransform', 'textAlign',
] as const;

export async function handleStyleCardSegment(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const {
    sequenceLabel,
    elementTarget = 'all',
    backgroundColor,
    animationType,
    ...rest
  } = args as {
    sequenceLabel: string;
    elementTarget?: 'title' | 'entries' | 'all';
    backgroundColor?: string;
    animationType?: string;
  } & Record<string, any>;

  const fontPatch = Object.fromEntries(
    CARD_FONT_FIELDS.filter((k) => rest[k] !== undefined).map((k) => [k, rest[k]]),
  );

  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);
  const videos = (projectDoc as any).videos as any[];
  const videoIdx = videos.findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  const sequences: any[] = videos[videoIdx].sequences ?? [];
  const seqIdx = sequences.findIndex(
    (s: any) => s.label?.toLowerCase() === String(sequenceLabel).toLowerCase(),
  );
  if (seqIdx === -1) throw createError(`Sequence "${sequenceLabel}" not found`, 404);

  const seq = sequences[seqIdx];
  if (!['card', 'opening-card', 'end-card', 'name-card'].includes(seq.type)) {
    throw createError(`"${sequenceLabel}" is not a card sequence (type: ${seq.type})`, 400);
  }

  const $set: Record<string, any> = {};
  const base = `videos.${videoIdx}.sequences.${seqIdx}`;

  if (backgroundColor !== undefined) $set[`${base}.sequenceOverrides.backgroundColor`] = backgroundColor;
  if (animationType !== undefined) $set[`${base}.sequenceOverrides.animationType`] = animationType;

  if (Object.keys(fontPatch).length > 0) {
    const textElements: any[] = seq.sequenceOverrides?.textElements ?? [];
    textElements.forEach((el: any, idx: number) => {
      let matches = false;
      if (elementTarget === 'all') {
        matches = true;
      } else if (elementTarget === 'title') {
        // Title: live role title element (isRoleTitle=true) or first static text (no roleId, not entries)
        matches = el.isRoleTitle === true || (el.roleId === undefined && idx === 0);
      } else if (elementTarget === 'entries') {
        // Entries: live entry names bound to a role (isRoleTitle=false, has roleId)
        matches = el.isRoleTitle === false && Boolean(el.roleId);
      }
      if (matches) {
        for (const [key, val] of Object.entries(fontPatch)) {
          $set[`${base}.sequenceOverrides.textElements.${idx}.${key}`] = val;
        }
      }
    });
  }

  if (Object.keys($set).length === 0) throw createError('No style fields provided', 400);

  await ProjectModel.findByIdAndUpdate(ctx.projectId, { $set });

  const changedProps = [...new Set(Object.keys($set).map((k) => k.split('.').pop()))].join(', ');
  const message = `Styled card segment "${sequenceLabel}": updated ${changedProps}`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { styledCard: { sequenceLabel, elementTarget, backgroundColor, animationType, ...fontPatch } },
    message,
    assistantContent: message,
  };
}

export async function handleAddSplitScreenSegment(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const {
    label             = 'Split Screen',
    durationInSeconds = 30,
    splitScreenPosition = 'left',
    brollRatio          = 0.4,
    roleNames,
    excludeRoleNames,
    insertAtIndex,
  } = args;

  const creditDoc = ctx.creditId ? await CreditModel.findById(ctx.creditId).lean() : null;
  let renderManifest: ReturnType<typeof buildManifestFromCredit> = [];
  if (creditDoc) {
    renderManifest = buildManifestFromCredit(creditDoc, { roleNames, excludeRoleNames });
  }

  const newSequence = {
    id: uuidv4(),
    type: 'split-screen',
    label,
    durationInSeconds,
    isSelectiveScroll: !!(roleNames || excludeRoleNames),
    renderManifest,
    splitScreenConfig: {
      position: splitScreenPosition,
      brollRatio: Math.max(0.2, Math.min(0.8, Number(brollRatio))),
    },
    sequenceOverrides: {},
  };

  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);
  const videoIdx = (projectDoc.videos as any[]).findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  const pushValue: Record<string, any> = insertAtIndex !== undefined
    ? { $each: [newSequence], $position: Number(insertAtIndex) }
    : newSequence;

  await ProjectModel.findByIdAndUpdate(ctx.projectId, {
    $push: { [`videos.${videoIdx}.sequences`]: pushValue },
  });

  const posMsg  = insertAtIndex !== undefined ? ` at index ${insertAtIndex}` : '';
  const message = `Added split-screen segment "${label}" (b-roll on the ${splitScreenPosition}, ${Math.round(Number(brollRatio) * 100)}% of canvas)${posMsg} with ${renderManifest.length} credit items`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { addedSequence: newSequence },
    message,
    assistantContent: message,
  };
}

// ─────────────────────────────────────────────────────────────────────────────

export async function handleGenerateAIHtmlScene(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const { sequenceId, overlayId, prompt, durationInSeconds } = args as {
    targetKind?: 'sequence' | 'overlay';
    sequenceId?: string;
    overlayId?: string;
    prompt: string;
    durationInSeconds?: number;
  };
  const targetKind: 'sequence' | 'overlay' = args.targetKind ?? (overlayId ? 'overlay' : 'sequence');

  // Use lean + findByIdAndUpdate to avoid Mongoose's id virtual conflicting with
  // the schema's plain id:String field on subdocuments with _id:false.
  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);

  const videos = (projectDoc as any).videos as any[];
  const videoIdx = videos.findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  // Locate the target — either a sequence or an overlay free element.
  let target: any;
  let basePath: string;
  if (targetKind === 'overlay') {
    if (!overlayId) throw createError('overlayId required when targetKind=overlay', 400);
    const overlays: any[] = videos[videoIdx].freeElements ?? [];
    const overlayIdx = overlays.findIndex((f: any) => f.id === overlayId);
    if (overlayIdx === -1) throw createError(`Overlay "${overlayId}" not found in video`, 404);
    target = overlays[overlayIdx];
    if (target.type !== 'ai-html') throw createError(`Overlay "${overlayId}" is not type ai-html`, 400);
    basePath = `videos.${videoIdx}.freeElements.${overlayIdx}`;
  } else {
    if (!sequenceId) throw createError('sequenceId required when targetKind=sequence', 400);
    const sequences: any[] = videos[videoIdx].sequences ?? [];
    const seqIdx = sequences.findIndex((s: any) => s.id === sequenceId);
    if (seqIdx === -1) throw createError(`Sequence "${sequenceId}" not found in video`, 404);
    target = sequences[seqIdx];
    if (target.type !== 'ai-html') throw createError(`Sequence "${sequenceId}" is not type ai-html`, 400);
    basePath = `videos.${videoIdx}.sequences.${seqIdx}`;
  }

  const resolvedDuration = durationInSeconds ?? target.durationInSeconds ?? 5;

  // Resolve manifest to a human-readable summary for the AI
  const manifest: any[] = target.renderManifest ?? [];
  const manifestLines: string[] = [];
  if (manifest.length > 0) {
    let creditDoc: any = null;
    const creditId = (projectDoc as any).creditId;
    if (creditId) creditDoc = await CreditModel.findById(creditId).lean();

    for (const item of [...manifest].sort((a, b) => a.order - b.order)) {
      if (item.itemType === 'text-block') {
        manifestLines.push(`  • Text block: "${item.textContent ?? ''}"`);
      } else if (item.itemType === 'image') {
        manifestLines.push(`  • Image element`);
      } else if (item.itemType === 'role' && creditDoc) {
        for (const dept of creditDoc.departments) {
          const role = dept.roles.find((r: any) => String(r._id) === item.targetId);
          if (!role) continue;
          const names = (role.entries as any[])
            .filter((e) => e.itemType !== 'text-block')
            .map((e) => (e.characterName ? `${e.name} as ${e.characterName}` : e.name))
            .filter(Boolean)
            .join(', ');
          manifestLines.push(`  • Role: ${role.title} — ${names || '(no entries)'}`);
          break;
        }
      }
    }
  }

  const { html } = await generateAIHtmlScene(prompt, {
    durationInSeconds: resolvedDuration,
    fps: 30,
    manifestSummary: manifestLines.length > 0 ? manifestLines.join('\n') : undefined,
    directorBrief: (projectDoc as any).directorBrief ?? undefined,
  });

  const $set: Record<string, any> = { [`${basePath}.htmlConfig`]: { prompt, html } };
  if (durationInSeconds !== undefined) {
    $set[`${basePath}.durationInSeconds`] = durationInSeconds;
  }
  await ProjectModel.findByIdAndUpdate(ctx.projectId, { $set });

  const targetLabel = targetKind === 'overlay' ? `overlay "${overlayId}"` : `sequence "${sequenceId}"`;
  const message = `Generated AI HTML scene for ${targetLabel} — ${prompt.slice(0, 80)}`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications:
      targetKind === 'overlay'
        ? { updatedOverlayId: overlayId, htmlConfig: { prompt, html } }
        : { updatedSequenceId: sequenceId, htmlConfig: { prompt, html } },
    message,
    assistantContent: message,
  };
}

export async function handleUpdateManifestItem(args: Record<string, any>, ctx: ActionContext): Promise<ToolResult> {
  const {
    sequenceLabel,
    roleName,
    textContent: matchText,
    width,
    textAlign,
    color,
    fontSize,
    fontWeight,
    fontFamily,
    letterSpacing,
    textTransform,
    rowGroup,
  } = args;

  if (!roleName && !matchText) {
    throw createError('Provide either roleName (for role items) or textContent (for text-block items)', 400);
  }

  const projectDoc = await ProjectModel.findById(ctx.projectId).lean();
  if (!projectDoc) throw createError('Project not found', 404);
  const videos = (projectDoc as any).videos as any[];
  const videoIdx = videos.findIndex((v: any) => String(v._id) === ctx.videoId);
  if (videoIdx === -1) throw createError('Video not found', 404);

  const sequences: any[] = videos[videoIdx].sequences ?? [];
  const seqIdx = sequences.findIndex(
    (s: any) => s.label?.toLowerCase() === String(sequenceLabel).toLowerCase(),
  );
  if (seqIdx === -1) throw createError(`Sequence "${sequenceLabel}" not found`, 404);

  const manifest: any[] = sequences[seqIdx].renderManifest ?? [];
  let itemIdx = -1;

  if (roleName && ctx.creditId) {
    const credit = await CreditModel.findById(ctx.creditId).lean();
    if (credit) {
      let roleId: string | undefined;
      for (const dept of (credit as any).departments) {
        const match = (dept.roles as any[]).find(
          (r: any) => r.title?.toLowerCase() === String(roleName).toLowerCase(),
        );
        if (match) { roleId = String(match._id); break; }
      }
      if (!roleId) throw createError(`Role "${roleName}" not found in credits`, 404);
      itemIdx = manifest.findIndex((m: any) => String(m.targetId) === roleId);
    }
  }

  if (itemIdx === -1 && matchText) {
    itemIdx = manifest.findIndex((m: any) =>
      m.textContent?.toLowerCase().includes(String(matchText).toLowerCase()),
    );
  }

  if (itemIdx === -1) throw createError(
    `Manifest item not found — tried roleName "${roleName ?? ''}" and textContent "${matchText ?? ''}"`,
    404,
  );

  const base = `videos.${videoIdx}.sequences.${seqIdx}.renderManifest.${itemIdx}`;
  const $set: Record<string, any> = {};
  const $unset: Record<string, any> = {};

  if (width !== undefined) $set[`${base}.width`] = width;

  const styleFields: Record<string, any> = { textAlign, color, fontSize, fontWeight, fontFamily, letterSpacing, textTransform };
  for (const [key, val] of Object.entries(styleFields)) {
    if (val !== undefined) $set[`${base}.styleOverride.${key}`] = val;
  }

  // rowGroup: explicit null = clear (remove from any row); string = set; undefined = leave as-is.
  const changedSummary: string[] = [];
  if (rowGroup === null) {
    $unset[`${base}.rowGroup`] = '';
    changedSummary.push('rowGroup cleared');
  } else if (typeof rowGroup === 'string') {
    $set[`${base}.rowGroup`] = rowGroup;
    changedSummary.push(`rowGroup=${rowGroup}`);
  }

  if (Object.keys($set).length === 0 && Object.keys($unset).length === 0) {
    throw createError('No changes provided — supply at least one of: width, textAlign, color, fontSize, rowGroup, etc.', 400);
  }

  const updateOp: Record<string, any> = {};
  if (Object.keys($set).length > 0) updateOp.$set = $set;
  if (Object.keys($unset).length > 0) updateOp.$unset = $unset;
  await ProjectModel.findByIdAndUpdate(ctx.projectId, updateOp);

  const setChanges = Object.keys($set).map(k => k.split('.').pop()).filter(Boolean);
  const changed = [...setChanges, ...changedSummary].join(', ');
  const label = roleName ?? matchText;
  const message = `Updated manifest item "${label}": ${changed}`;
  return {
    success: true,
    actionType: ChatActionType.MODIFICATIONS_UPDATED,
    modifications: { manifestItemUpdate: { seqIdx, itemIdx, changes: { ...$set, ...$unset } } },
    message,
    assistantContent: message,
  };
}
