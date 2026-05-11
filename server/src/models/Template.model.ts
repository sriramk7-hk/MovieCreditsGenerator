import mongoose, { Schema, Document, Model } from 'mongoose';
import { TemplateObject } from '../types/template.types';

export interface TemplateDocument extends Omit<TemplateObject, 'id' | '_id'>, Document {}

const FontConfigSchema = new Schema(
  {
    family: { type: String, required: true },
    weight: { type: Number, required: true },
    style: { type: String, enum: ['normal', 'italic'], default: 'normal' },
    decoration: { type: String, enum: ['none', 'underline', 'line-through'] },
    decorationStyle: { type: String, enum: ['solid', 'dashed', 'dotted', 'wavy', 'double'] },
    decorationColor: String,
    decorationThickness: Number,
    decorationOffset: Number,
    googleFontsUrl: String,
    isValidated: { type: Boolean, default: false },
  },
  { _id: false }
);

const TemplateModelSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: String,
    genre: String,
    fonts: {
      departmentHeader: FontConfigSchema,
      roleTitle: FontConfigSchema,
      entryName: FontConfigSchema,
      characterName: FontConfigSchema,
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
      layoutType: { 
        type: String, 
        enum: ['scroll', 'title-cards', 'split-screen', 'kinetic'], 
        default: 'scroll' 
      },
      columns: { type: Number, enum: [1, 2, 3], default: 1 },
      scrollSpeed: { type: Number, required: true },
      secondsPerCard: { type: Number, default: 3 },
      animationType: { 
        type: String, 
        enum: ['fade', 'slide', 'zoom'], 
        default: 'fade' 
      },
      fps: { type: Number, enum: [30, 60], default: 30 },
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
    isBuiltIn: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const TemplateModel: Model<TemplateDocument> = mongoose.model<TemplateDocument>(
  'Template',
  TemplateModelSchema
);
