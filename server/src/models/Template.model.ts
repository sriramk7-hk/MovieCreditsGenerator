import mongoose, { Schema, Document, Model } from 'mongoose';
import { TemplateObject } from '../types/template.types';
import { FontConfigSchema as DefaultFontConfigSchema } from './Project.model';

export interface TemplateDocument extends Omit<TemplateObject, 'id' | '_id'>, Document {
  userId?: string;
}

const FontConfigSchema = new Schema(
  {
    googleFontsUrl: String,
    isValidated: { type: Boolean, default: false },
  },
  { _id: false }
);

FontConfigSchema.add(DefaultFontConfigSchema)

const BackdropSchema = new Schema(
  {
    imageUrl: String,
    blendMode: { type: String, enum: ['normal', 'multiply', 'overlay', 'soft-light', 'screen'] },
    opacity: Number,
  },
  { _id: false }
);

const BorderOverlaySchema = new Schema(
  {
    imageUrl: { type: String, required: true },
    opacity: Number,
    inset: Number,
  },
  { _id: false }
);

const OrnamentPositionSchema = new Schema(
  { x: Number, y: Number },
  { _id: false }
);

const OrnamentSchema = new Schema(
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

const MotionConfigSchema = new Schema(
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

const TemplateModelSchema = new Schema(
  {
    userId: { type: String, index: true },
    name: { type: String, required: true, trim: true },
    description: String,
    genre: String,
    fonts: {
      departmentHeader: FontConfigSchema,
      roleTitle: FontConfigSchema,
      entryName: FontConfigSchema,
      characterName: FontConfigSchema,
      scriptFonts: [{ type: String, enum: ['ta', 'te', 'hi', 'jp', 'kr', 'zh', 'ar'] }],
    },
    colors: {
      background: { type: String, required: true },
      entryName: { type: String, required: true },
      roleTitle: { type: String, required: true },
      departmentHeader: { type: String, required: true },
      accent: String,
    },
    spacing: {
      lineHeight: { type: Number, required: true },
      departmentGap: { type: Number, required: true },
      roleGap: { type: Number, required: true },
      entryGap: { type: Number, required: true },
      titleEntryGap: { type: Number, default: 16 },
      topPadding: { type: Number, required: true },
      bottomPadding: { type: Number, required: true },
    },
    layout: {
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
    },
    imageStyle: {
      maxWidth: Number,
      maxHeight: Number,
      borderRadius: Number,
      opacity: Number,
      objectFit: { type: String, enum: ['contain', 'cover', 'fill', 'none'], default: 'contain' },
      alignment: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
      marginTop: Number,
      marginBottom: Number,
    },
    backdrop: BackdropSchema,
    borderOverlay: BorderOverlaySchema,
    ornaments: [OrnamentSchema],
    motion: MotionConfigSchema,
    isBuiltIn: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const TemplateModel: Model<TemplateDocument> = mongoose.model<TemplateDocument>(
  'Template',
  TemplateModelSchema
);
