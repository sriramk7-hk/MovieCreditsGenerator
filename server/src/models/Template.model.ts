import mongoose, { Schema, Document, Model, SchemaDefinition } from 'mongoose';
import { TemplateObject } from '../types/template.types';
import { fontFields } from './_shared/fontFields';

export interface TemplateDocument extends Omit<TemplateObject, 'id' | '_id'>, Document {
  userId?: string;
}

// ── Reusable subdoc schemas (exported so Project.model can reuse them in
//    SequenceOverridesSchema instead of falling back to Schema.Types.Mixed). ──

const FontConfigSchema = new Schema(
  {
    ...fontFields,
    googleFontsUrl: String,
    isValidated: { type: Boolean, default: false },
  },
  { _id: false }
);

export const BackdropSchema = new Schema(
  {
    imageUrl: String,
    blendMode: { type: String, enum: ['normal', 'multiply', 'overlay', 'soft-light', 'screen'] },
    opacity: Number,
  },
  { _id: false }
);

export const BorderOverlaySchema = new Schema(
  {
    imageUrl: { type: String, required: true },
    opacity: Number,
    inset: Number,
  },
  { _id: false }
);

export const OrnamentSchema = new Schema(
  {
    id: { type: String, required: true },
    imageUrl: { type: String, required: true },
    // position is either a keyword string OR an {x,y} object; Mongoose Mixed keeps both shapes.
    position: { type: Schema.Types.Mixed, required: true },
    size: { w: Number, h: Number },
    opacity: Number,
    animation: { type: String, enum: ['none', 'pulse', 'sway', 'fade-in'] },
    animationSpeed: Number,
    zLayer: { type: String, enum: ['behind-content', 'above-content', 'above-border'] },
    offsetX: Number,
    offsetY: Number,
  },
  { _id: false }
);

export const MotionConfigSchema = new Schema(
  {
    easing: { type: String, enum: ['linear', 'material', 'cinema'] },
    easeInSec: Number,
    easeOutSec: Number,
    edgeFadePercent: Number,
    motionBlur: Boolean,
    motionBlurThresholdPps: Number,
    motionBlurStrength: Number,
  },
  { _id: false }
);

// ── Field blocks shared between the strict TemplateModelSchema and the
//    all-optional TemplateOverridesSchema. Keeping them as plain objects means
//    both schemas can't drift out of sync. ──

const templateFontsFields: SchemaDefinition = {
  departmentHeader: FontConfigSchema,
  roleTitle: FontConfigSchema,
  entryName: FontConfigSchema,
  characterName: FontConfigSchema,
  scriptFonts: [{ type: String, enum: ['ta', 'te', 'hi', 'jp', 'kr', 'zh', 'ar'] }],
};

const templateColorsStrict = {
  background: { type: String, required: true },
  entryName: { type: String, required: true },
  roleTitle: { type: String, required: true },
  departmentHeader: { type: String, required: true },
  accent: String,
};

const templateSpacingStrict = {
  lineHeight: { type: Number, required: true },
  departmentGap: { type: Number, required: true },
  roleGap: { type: Number, required: true },
  entryGap: { type: Number, required: true },
  titleEntryGap: { type: Number, default: 16 },
  topPadding: { type: Number, required: true },
  bottomPadding: { type: Number, required: true },
  leftMargin: Number,
  rightMargin: Number,
};

const templateLayoutStrict = {
  columns: { type: Number, enum: [1, 2, 3], default: 1 },
  scrollSpeed: { type: Number, required: true },
  fps: { type: Number, enum: [30, 60], default: 30 },
  characterPosition: { type: String, enum: ['left', 'right'], default: 'right' },
  roleTitlePosition: { type: String, enum: ['top', 'left'], default: 'top' },
  roleTitleColumnWidth: { type: Number, default: 33 },
  resolution: {
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
};

const imageStyleFields: SchemaDefinition = {
  maxWidth: Number,
  maxHeight: Number,
  borderRadius: Number,
  opacity: Number,
  objectFit: { type: String, enum: ['contain', 'cover', 'fill', 'none'], default: 'contain' },
  alignment: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
  marginTop: Number,
  marginBottom: Number,
};

// Recursively strip `required: true` from every path so the same field
// definitions can back the all-optional TemplateOverridesSchema without any
// duplication. Preserves defaults, enums, and nested structure.
function makeOptional<T extends Record<string, any>>(fields: T): T {
  const out: Record<string, any> = Array.isArray(fields) ? [] : {};
  for (const [key, val] of Object.entries(fields)) {
    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Schema)) {
      if ('type' in val) {
        // Leaf SchemaTypeOptions — copy without `required`.
        const { required: _drop, ...rest } = val as Record<string, any>;
        out[key] = rest;
      } else {
        // Nested object of fields — recurse.
        out[key] = makeOptional(val);
      }
    } else {
      out[key] = val;
    }
  }
  return out as T;
}

const TemplateModelSchema = new Schema(
  {
    userId: { type: String, index: true },
    name: { type: String, required: true, trim: true },
    description: String,
    genre: String,
    // Author-intent hint fed to the smart-apply agent. Author-typed at publish
    // time or auto-derived from the source video's composition. Not user-facing.
    applyPrompt: String,
    fonts: templateFontsFields,
    colors: templateColorsStrict,
    spacing: templateSpacingStrict,
    layout: templateLayoutStrict,
    imageStyle: imageStyleFields,
    backdrop: BackdropSchema,
    borderOverlay: BorderOverlaySchema,
    ornaments: [OrnamentSchema],
    motion: MotionConfigSchema,
    isBuiltIn: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// All-optional mirror of TemplateModelSchema. Backs `templateModifications` on
// VideoDeliverable so writes are validated against the real template shape
// instead of the previous `Schema.Types.Mixed`. minimize:false keeps empty
// subdocs round-tripping (so `{ colors: {} }` doesn't silently vanish).
export const TemplateOverridesSchema = new Schema(
  {
    fonts: makeOptional(templateFontsFields),
    colors: makeOptional(templateColorsStrict),
    spacing: makeOptional(templateSpacingStrict),
    layout: makeOptional(templateLayoutStrict),
    imageStyle: makeOptional(imageStyleFields),
    backdrop: BackdropSchema,
    borderOverlay: BorderOverlaySchema,
    ornaments: [OrnamentSchema],
    motion: MotionConfigSchema,
  },
  { _id: false, minimize: false }
);

export const TemplateModel: Model<TemplateDocument> = mongoose.model<TemplateDocument>(
  'Template',
  TemplateModelSchema
);
