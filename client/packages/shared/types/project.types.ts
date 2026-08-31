import { TemplateObject, BackdropSpec, BorderOverlaySpec, OrnamentSpec, ScriptLanguage } from './template.types';

export type ManifestRowVariant = 'dense' | 'hero' | 'hero-multiscript';

export interface ScriptLabel {
  language: ScriptLanguage | string;   // script code; unknown codes fall through the CSS stack
  label: string;
}

export interface ManifestItemOrnament {
  top?: string;        // asset URL rendered above the row (e.g. small decorative flourish)
  bottom?: string;     // asset URL rendered below the row
  divider?: string;    // asset URL used as ornamental divider between label and name
}

export type SequenceType = 'card' | 'opening-card' | 'name-card' | 'scroll' | 'end-card' | 'split-screen' | 'ai-html';

export const FONT_WEIGHT = [100, 200, 300, 400, 500, 600, 700, 800, 900]

export const CARD_TYPES = ['card', 'opening-card', 'name-card', 'end-card']

export interface FontConfig {
  color?: string;
  fontSize?: number | null | undefined;
  fontWeight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | number;
  fontFamily?: string | null | undefined;
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline' | 'line-through';
  textDecorationStyle?: 'solid' | 'dashed' | 'dotted' | 'wavy' | 'double';
  textDecorationColor?: string;
  textDecorationThickness?: number;
  underlineOffset?: number;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  textAlign?: 'left' | 'center' | 'right';
  isHighlighted?: boolean;
  textShadowOffsetX?: number;
  textShadowOffsetY?: number;
  textShadowBlur?: number;
  textShadowColor?: string;
  strokeWidth?: number;
  strokeColor?: string;
  gradientColors?: string[];
  gradientAngle?: number;
  glowColor?: string;
  glowSize?: number;
  glowLayers?: number;
}

export interface CardTextElement extends FontConfig {
  id: string;
  text: string;
  x: number;
  y: number;
  width?: number;
  // Optional live role reference — when set, text is ignored at render time;
  // the renderer resolves role title + entry names from the credit schema.
  roleId?: string;
  isRoleTitle?: boolean;
}

export interface SequenceCardStyle {
  backgroundColor?: string;
  animationType?: 'none' | 'fade' | 'slide' | 'slideHorizontal' | 'zoom' | 'blur' | 'flip';
  animationDurationSec?: number;
  textElements?: CardTextElement[];
  freeElements?: FreeElement[];
  // Per-sequence overrides for the layered backdrop system. When set, they
  // override the template-level values for that sequence only.
  backdrop?: BackdropSpec;
  borderOverlay?: BorderOverlaySpec;
  ornaments?: OrnamentSpec[];
}

export interface ManifestItem {
  targetId: string;          // ObjectId of a Role or text block; generated UUID for inline/image items
  itemType: 'role' | 'text-block' | 'image';
  order: number;             // explicit render position within this scroll segment
  textContent?: string;      // for inline text-block items not referencing the credits schema
  styleOverride?: StyleOverride; // per-item typography override for text-block items
  width?: number;            // max-width in px for text-block/role items; undefined = full container width
  imageUrl?: string;         // for image items
  imageWidth?: number;       // max-width in px
  imageHeight?: number;      // max-height in px
  imageObjectFit?: 'contain' | 'cover' | 'fill' | 'none';
  imageBorderRadius?: number;
  imageOpacity?: number;
  rowGroup?: string;         // adjacent items with matching rowGroup render side-by-side in one flex row
  // ── Cinematic hero-row extensions ────────────────────────────────────────────
  // 'dense'  → existing multi-column classic layout (default)
  // 'hero'   → single centered role, big display type, ornamental divider
  // 'hero-multiscript' → hero + additional script labels above the name
  rowVariant?: ManifestRowVariant;
  scriptLabels?: ScriptLabel[];
  ornament?: ManifestItemOrnament;
}

export interface SceneChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface AISceneHistoryEntry {
  html: string;
  prompt?: string;
  timestamp: number;
}

export interface AIHTMLConfig {
  prompt?: string;
  html: string;
  chatHistory?: SceneChatMessage[];
  history?: AISceneHistoryEntry[];
}

export interface SplitScreenConfig {
  position: 'left' | 'right' | 'top' | 'bottom';
  brollRatio: number; // fraction of screen for b-roll panel, 0.2–0.8
}

export interface VideoSequence {
  id: string;
  type: SequenceType;
  durationInSeconds: number;
  // Absolute start time in seconds within the video timeline.
  // When absent (legacy data), sequences fall back to sequential placement
  // — normalized to explicit values on load via `normalizeVideoTimeline`.
  startTime?: number;
  targetEntryId?: string;   // name-card only: CreditEntry._id
  label?: string;
  sequenceOverrides?: SequenceCardStyle;
  isSelectiveScroll?: boolean;
  renderManifest?: ManifestItem[];
  splitScreenConfig?: SplitScreenConfig;
  htmlConfig?: AIHTMLConfig;
}

// Standalone element placed freely, not tied to any credit entry.
// fixed=false (default): positioned within scroll content, travels with credits.
// fixed=true: pinned to the canvas frame, stays still while credits scroll behind it.
//
// type='ai-html' turns this element into a fullscreen AI HTML overlay driven
// by `htmlConfig`. Overlays default to full-canvas (1920×1080) and `fixed=true`
// when created; users can still resize/reposition to make a smaller overlay.
export interface FreeElement {
  id: string;
  // 'backdrop' — fullscreen background image layer (ignores x/y/w/h)
  // 'border'   — fullscreen decorative frame layer (uses inset for padding)
  type: 'image' | 'animation' | 'text' | 'ai-html' | 'backdrop' | 'border';
  url?: string;          // required for image/animation/backdrop/border; absent for text/ai-html
  text?: string;         // for text type
  fontConfig?: FontConfig; // typography for text type
  htmlConfig?: AIHTMLConfig; // for type='ai-html'
  x: number;            // px from left of 1920px canvas
  y: number;            // px from top (scroll content when relative; canvas when fixed)
  width?: number;
  height?: number;
  fixed?: boolean;      // true = pinned to canvas; false/undefined = scrolls with credits
  animationType?: 'none' | 'rotate' | 'pulse' | 'fade-in';
  speed?: number;
  iteration?: string;
  objectFit?: 'contain' | 'cover' | 'fill' | 'none';
  borderRadius?: number;
  opacity?: number;
  // CSS blend mode — applies to backdrop/border/image types.
  blendMode?: 'normal' | 'multiply' | 'overlay' | 'soft-light' | 'screen';
  // Border-type only: px inset from canvas edges (default 0).
  inset?: number;
  // Timeline timing — if not set, element is visible throughout the whole video
  startTime?: number;
  durationInSeconds?: number;
}

export interface StyleOverride extends FontConfig {
  offsetX?: number;
  offsetY?: number;
  zIndex?: number;
  position?: 'left' | 'right' | 'top' | 'bottom';
  isFixed?: boolean;
  columns?: 1 | 2 | 3;
  characterPosition?: 'left' | 'right';
  roleTitlePosition?: 'top' | 'left';
  imageMaxWidth?: number;
  imageMaxHeight?: number;
  imageBorderRadius?: number;
  imageOpacity?: number;
  imageObjectFit?: 'contain' | 'cover' | 'fill' | 'none';
}

export interface ElementOverride {
  targetId: string; // The ObjectId of the Department, Role, or Entry
  overrides: StyleOverride;
}

export interface RenderRecord {
  _id: string;
  status?: 'completed' | 'failed';
  r2Key?: string;
  url?: string;
  fileSizeGb?: number;
  format?: string;
  createdAt: string;
  codec?: string;
  width?: number;
  height?: number;
  fps?: number;
  totalFrames?: number;
  durationSeconds?: number;
  label?: string;
  error?: string;
}

export interface VideoDeliverable {
  id?: string;
  _id?: string;
  videoName: string;
  baseTemplateId: string | TemplateObject;
  templateModifications?: Partial<TemplateObject>;
  // Which layout preset was last applied to this video (if any). Used purely to
  // highlight the "active" card in the preset picker; render pipeline ignores it.
  // Stored as free string in the DB so future presets don't need a schema change.
  appliedLayoutPresetId?: string | null;
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
  freeElements?: FreeElement[];
  // Unified stacking order: an array of ROWS. Each inner array holds all item IDs
  // (sequences and/or free-element/overlay IDs) that share ONE layer/row. Row order
  // controls z-index: index 0 = top of stack. Items within the same row share the
  // same z (they should not temporally overlap; the editor enforces this on drop).
  //
  // Legacy tolerance (`normalizeVideoTimeline` handles the conversion on read):
  //   - Flat `string[]` (previous shape) → each id wrapped as its own row `[[id]]`.
  //   - The literal 'sequences' marker in legacy flat data → expanded into per-sequence rows.
  layerOrder?: string[][];
  sequences?: VideoSequence[];
  renderStatus: 'pending' | 'rendering' | 'completed' | 'failed' | 'archived';
  currentJobId?: string;
  exportUrl?: string;
  renders?: RenderRecord[];
}

export interface ProjectSchema {
  id?: string;
  _id?: string;
  projectName: string;
  creditId?: string;
  isBuiltIn?: boolean;
  videos: VideoDeliverable[];
  status: 'active' | 'archived';
  directorBrief?: string;
  referenceUrls?: string[];
  createdAt: string;
  updatedAt: string;
}
