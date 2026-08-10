import { Annotation } from '@langchain/langgraph';
import { BaseMessage } from '@langchain/core/messages';
import { z } from 'zod';

// ── Credit schemas — mirror Credit.model.ts ───────────────────────────────────

export const ScrollTextBlockStyleSchema = z.object({
  color:              z.string().optional(),
  fontSize:           z.number().optional(),
  fontWeight:         z.union([z.number(), z.string()]).optional(),
  fontFamily:         z.string().optional(),
  fontStyle:          z.string().optional(),
  letterSpacing:      z.number().optional(),
  textTransform:      z.string().optional(),
  textAlign:          z.string().optional(),
  textShadowOffsetX:  z.number().optional(),
  textShadowOffsetY:  z.number().optional(),
  textShadowBlur:     z.number().optional(),
  textShadowColor:    z.string().optional(),
  strokeWidth:        z.number().optional(),
  strokeColor:        z.string().optional(),
  gradientColors:     z.array(z.string()).optional(),
  gradientAngle:      z.number().optional(),
  glowColor:          z.string().optional(),
  glowSize:           z.number().optional(),
  glowLayers:         z.number().optional(),
});

export const CreditEntryZSchema = z.object({
  id:            z.string(),
  _id:           z.string().optional(),
  itemType:      z.enum(['entry', 'text-block']).default('entry'),
  name:          z.string().default(''),
  characterName: z.string().optional(),
  type:          z.enum(['text', 'image']).default('text'),
  imageUrl:      z.string().optional(),
  note:          z.string().optional(),
  flagged:       z.boolean().default(false),
  textContent:   z.string().default(''),
  styleOverride: ScrollTextBlockStyleSchema.optional(),
});

export const RoleZSchema = z.object({
  id:            z.string(),
  _id:           z.string().optional(),
  itemType:      z.enum(['role', 'text-block']).default('role'),
  title:         z.string().default(''),
  order:         z.number(),
  layoutType:    z.enum(['block', 'inline']).default('block'),
  entries:       z.array(CreditEntryZSchema).default([]),
  textContent:   z.string().default(''),
  styleOverride: ScrollTextBlockStyleSchema.optional(),
});

export const DepartmentZSchema = z.object({
  id:    z.string(),
  _id:   z.string().optional(),
  name:  z.string(),
  order: z.number(),
  roles: z.array(RoleZSchema).default([]),
});

export const ConsistencyWarningZSchema = z.object({
  type:       z.enum(['spelling', 'duplicate', 'formatting']),
  message:    z.string(),
  entryIds:   z.array(z.string()),
  suggestion: z.string().optional(),
});

export const CreditDocZSchema = z.object({
  id:                   z.string().optional(),
  _id:                  z.string().optional(),
  userId:               z.string().optional(),
  departments:          z.array(DepartmentZSchema),
  totalEntries:         z.number().default(0),
  status:               z.enum(['pending', 'parsing', 'completed', 'failed']),
  error:                z.string().optional(),
  consistencyWarnings:  z.array(ConsistencyWarningZSchema).optional(),
});

// ── Project / Video Deliverable schemas — mirror Project.model.ts ─────────────

const FontConfigZSchema = z.object({
  color:                    z.string().optional(),
  fontSize:                 z.number().optional(),
  fontWeight:               z.union([z.number().int(), z.string()]).optional(),
  fontFamily:               z.string().optional(),
  fontStyle:                z.enum(['normal', 'italic']).optional(),
  textDecoration:           z.enum(['none', 'underline', 'line-through']).optional(),
  textDecorationStyle:      z.enum(['solid', 'dashed', 'dotted', 'wavy', 'double']).optional(),
  textDecorationColor:      z.string().optional(),
  textDecorationThickness:  z.number().optional(),
  underlineOffset:          z.number().optional(),
  letterSpacing:            z.number().optional(),
  textTransform:            z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
  textAlign:                z.enum(['left', 'center', 'right']).optional(),
  isHighlighted:            z.boolean().optional(),
  textShadowOffsetX:        z.number().optional(),
  textShadowOffsetY:        z.number().optional(),
  textShadowBlur:           z.number().optional(),
  textShadowColor:          z.string().optional(),
  strokeWidth:              z.number().optional(),
  strokeColor:              z.string().optional(),
  gradientColors:           z.array(z.string()).optional(),
  gradientAngle:            z.number().optional(),
  glowColor:                z.string().optional(),
  glowSize:                 z.number().optional(),
  glowLayers:               z.number().optional(),
});

export const StyleOverrideZSchema = FontConfigZSchema.extend({
  offsetX:           z.number().default(0),
  offsetY:           z.number().default(0),
  zIndex:            z.number().default(1),
  position:          z.enum(['left', 'right', 'top', 'bottom']).default('left'),
  isFixed:           z.boolean().default(false),
  columns:           z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  characterPosition: z.enum(['left', 'right']).optional(),
  roleTitlePosition: z.enum(['top', 'left']).optional(),
  imageMaxWidth:     z.number().optional(),
  imageMaxHeight:    z.number().optional(),
  imageBorderRadius: z.number().optional(),
  imageOpacity:      z.number().optional(),
  imageObjectFit:    z.enum(['contain', 'cover', 'fill', 'none']).optional(),
});

export const ElementOverrideZSchema = z.object({
  targetId:  z.string(),
  overrides: StyleOverrideZSchema,
});

export const AIHTMLConfigZSchema = z.object({
  prompt:      z.string().optional(),
  html:        z.string().default(''),
  chatHistory: z.array(z.object({
    role: z.enum(['user', 'model']),
    text: z.string(),
  })).optional(),
});

export const FreeElementZSchema = z.object({
  id:                z.string(),
  type:              z.enum(['image', 'animation', 'text', 'ai-html']).default('image'),
  url:               z.string().optional(),
  text:              z.string().optional(),
  fontConfig:        z.record(z.unknown()).optional(),
  htmlConfig:        AIHTMLConfigZSchema.optional(),
  x:                 z.number().default(0),
  y:                 z.number().default(0),
  width:             z.number().optional(),
  height:            z.number().optional(),
  fixed:             z.boolean().default(false),
  animationType:     z.enum(['none', 'rotate', 'pulse', 'fade-in']).default('none'),
  speed:             z.number().default(45),
  iteration:         z.string().default('infinite'),
  objectFit:         z.enum(['contain', 'cover', 'fill', 'none']).optional(),
  borderRadius:      z.number().optional(),
  opacity:           z.number().optional(),
  startTime:         z.number().optional(),
  durationInSeconds: z.number().optional(),
});

export const VideoSequenceZSchema = z.object({
  id:                z.string(),
  type:              z.enum(['card', 'opening-card', 'name-card', 'scroll', 'end-card', 'split-screen', 'ai-html']),
  durationInSeconds: z.number().min(0.5),
  startTime:         z.number().optional(),
  targetEntryId:     z.string().optional(),
  label:             z.string().optional(),
  sequenceOverrides: z.object({
    textElements:    z.array(z.any()).optional(),
    freeElements:    z.array(FreeElementZSchema).optional(),
    animationType:   z.string().optional(),
    backgroundColor: z.string().optional(),
  }).default({}),
  htmlConfig: AIHTMLConfigZSchema.optional(),
});

export const VideoDeliverableZSchema = z.object({
  id:                    z.string().optional(),
  _id:                   z.string().optional(),
  videoName:             z.string(),
  baseTemplateId:        z.string(),
  templateModifications: z.record(z.unknown()).default({}),
  departmentOverrides:   z.array(ElementOverrideZSchema).default([]),
  roleOverrides:         z.array(ElementOverrideZSchema).default([]),
  entryOverrides:        z.array(ElementOverrideZSchema).default([]),
  freeElements:          z.array(FreeElementZSchema).default([]),
  sequences:             z.array(VideoSequenceZSchema).default([]),
  // Accept both nested rows (new) and legacy flat string[] for backward compatibility.
  // The normalizer promotes legacy shape into nested rows on load.
  layerOrder:            z.union([z.array(z.array(z.string())), z.array(z.string())]).default([]),
  renderStatus:          z.enum(['pending', 'rendering', 'completed', 'failed']).default('pending'),
  exportUrl:             z.string().optional(),
});

// ── Agent action types ────────────────────────────────────────────────────────

export const ActionContextZSchema = z.object({
  projectId:        z.string(),
  videoId:          z.string(),
  creditId:         z.string().optional(),
  userId:           z.string().optional(),
  userPrompt:       z.string().optional(),
  videoDeliverable: VideoDeliverableZSchema.optional(),
});

export const HumanInputContextZSchema = z.object({
  reason:       z.string(),
  failedAction: z.string().optional(),
  suggestedFix: z.string().optional(),
  options:      z.array(z.object({ label: z.string(), action: z.string() })),
});

export const ToolResultZSchema = z.object({
  success:            z.boolean(),
  message:            z.string(),
  assistantContent:   z.string(),
  actionType:         z.string(),
  modifications:      z.record(z.unknown()).optional(),
  credit:             z.unknown().optional(),
  template:           z.unknown().optional(),
  templateId:         z.string().optional(),
  appliedTemplateId:  z.string().optional(),
  requiresHumanInput: z.boolean().optional(),
  humanInputContext:  HumanInputContextZSchema.optional(),
});

// ── Inferred TypeScript types (single source of truth) ───────────────────────

export type ActionContext      = z.infer<typeof ActionContextZSchema>;
export type ToolResult         = z.infer<typeof ToolResultZSchema>;
export type HumanInputContext  = z.infer<typeof HumanInputContextZSchema>;
export type CreditDoc          = z.infer<typeof CreditDocZSchema>;
export type ConsistencyWarning = z.infer<typeof ConsistencyWarningZSchema>;
export type VideoDeliverable   = z.infer<typeof VideoDeliverableZSchema>;
export type ElementOverride    = z.infer<typeof ElementOverrideZSchema>;
export type FreeElement        = z.infer<typeof FreeElementZSchema>;

// ── LangGraph state annotations ───────────────────────────────────────────────

export const DirectorAssistantAnnotation = Annotation.Root({
  messages:      Annotation<BaseMessage[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  ctx:           Annotation<ActionContext>(),
  contextBlock:  Annotation<string>(),
  toolResults:   Annotation<ToolResult[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
});

export const IngestionAnnotation = Annotation.Root({
  rawText:      Annotation<string>(),
  creditId:     Annotation<string>(),
  projectId:    Annotation<string>(),
  projectName:  Annotation<string>(),
  plan:         Annotation<string>(),
  parsedSchema: Annotation<CreditDoc | null>({ value: (_a, b) => b, default: () => null }),
  warnings:     Annotation<ConsistencyWarning[]>({ value: (_a, b) => b, default: () => [] }),
  error:        Annotation<string | null>({ value: (_a, b) => b, default: () => null }),
});
