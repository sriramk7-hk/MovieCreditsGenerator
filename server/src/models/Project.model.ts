import mongoose, { Schema, Document, Model } from 'mongoose';
import { ProjectSchema, VideoDeliverable, ElementOverride } from '../types/project.types';

export interface ProjectDocument extends Omit<ProjectSchema, 'id' | '_id'>, Document { }

export const FontConfigSchema =  new Schema({
  color: String,
  fontSize: Number,
  fontWeight: { type: Number, default: 400, enum: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
  fontFamily: String,
  fontStyle: { type: String, enum: ['normal', 'italic'] },
  textDecoration: { type: String, enum: ['none', 'underline', 'line-through'] },
  textDecorationStyle: { type: String, enum: ['solid', 'dashed', 'dotted', 'wavy', 'double'] },
  textDecorationColor: String,
  textDecorationThickness: Number,
  underlineOffset: Number,
  letterSpacing: Number,
  textTransform: { type: String, enum: ['none', 'uppercase', 'lowercase', 'capitalize'] },
  textAlign: { type: String, enum: ['left' , 'center' , 'right'] },
  isHighlighted: Boolean,
  textShadowOffsetX: Number,
  textShadowOffsetY: Number,
  textShadowBlur:    Number,
  textShadowColor:   String,
  strokeWidth: Number,
  strokeColor: String,
  gradientColors: [String],
  gradientAngle:  Number,
  glowColor:  String,
  glowSize:   Number,
  glowLayers: Number,
})

// The centralized override schema for granular control
const StyleOverrideSchema = new Schema(
  {
    
    offsetX: { type: Number, default: 0 },
    offsetY: { type: Number, default: 0 },
    zIndex: { type: Number, default: 1 },
    position: { type: String, enum: ['left', 'right', 'top', 'bottom'], default: 'left' },
    isFixed: { type: Boolean, default: false },
    columns: { type: Number, enum: [1, 2, 3] },
    characterPosition: { type: String, enum: ['left', 'right'] },
    roleTitlePosition: { type: String, enum: ['top', 'left'] },
    imageMaxWidth: Number,
    imageMaxHeight: Number,
    imageBorderRadius: Number,
    imageOpacity: Number,
    imageObjectFit: { type: String, enum: ['contain', 'cover', 'fill', 'none'] },
  },
  { _id: false }
);

StyleOverrideSchema.add(FontConfigSchema)

// Standalone element (image, animated asset, or text) placed freely in the scroll flow
const FreeElementSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['image', 'animation', 'text'], default: 'image' },
    url: { type: String },           // required for image/animation; absent for text
    text: String,                    // text content for type='text'
    fontConfig: { type: Schema.Types.Mixed }, // typography for type='text'
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    width: Number,
    height: Number,
    fixed: { type: Boolean, default: false },
    animationType: { type: String, enum: ['none', 'rotate', 'pulse', 'fade-in'], default: 'none' },
    speed: { type: Number, default: 45 },
    iteration: { type: String, default: 'infinite' },
    objectFit: { type: String, enum: ['contain', 'cover', 'fill', 'none'] },
    borderRadius: Number,
    opacity: Number,
    startTime: Number,
    durationInSeconds: Number,
  },
  { _id: false }
);

const CardTextElementSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, default: '' },
    x: { type: Number, },
    y: { type: Number, },
    width: Number,
    roleId: String,
    isRoleTitle: Boolean,
  },
  { _id: false }
);

CardTextElementSchema.add(FontConfigSchema)

const AIHTMLConfigSchema = new Schema(
  {
    prompt: String,
    html: { type: String, default: '' },
    chatHistory: {
      type: [
        {
          role: { type: String, enum: ['user', 'model'], required: true },
          text: { type: String, required: true },
          _id: false,
        },
      ],
      default: [],
    },
  },
  { _id: false }
);

const SequenceOverridesSchema = new Schema({
  textElements: [CardTextElementSchema],
  freeElements: [FreeElementSchema],
  animationType: String,
  backgroundColor: String
})

// Sequence block on the video timeline
const VideoSequenceSchema = new Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['card', 'opening-card', 'name-card', 'scroll', 'end-card', 'split-screen', 'ai-html'],
      required: true,
    },
    durationInSeconds: { type: Number, required: true, min: 0.5 },
    targetEntryId: { type: Schema.Types.ObjectId },
    label: String,
    sequenceOverrides: { type: SequenceOverridesSchema, default: {} },
    isSelectiveScroll: { type: Boolean, default: false },
    renderManifest: [
      {
        targetId: { type: String, required: true }, // ObjectId string for schema roles; UUID for inline items
        itemType: { type: String, enum: ['role', 'text-block', 'image'], required: true },
        order: { type: Number, required: true },
        textContent: String,
        styleOverride: { type: Schema.Types.Mixed },
        width: { type: Number },
        imageUrl: String,
        imageWidth: Number,
        imageHeight: Number,
        imageObjectFit: { type: String, enum: ['contain', 'cover', 'fill', 'none'] },
        imageBorderRadius: Number,
        imageOpacity: Number,
        rowGroup: { type: String },
      },
    ],
    splitScreenConfig: {
      position: { type: String, enum: ['left', 'right', 'top', 'bottom'] },
      brollRatio: { type: Number, min: 0.2, max: 0.8 },
    },
    htmlConfig: { type: AIHTMLConfigSchema, default: undefined },
  },
  { _id: false }
);

// Maps an override to a specific Element's ObjectId (Department, Role, or Entry)
const ElementOverrideSchema = new Schema(
  {
    targetId: { type: Schema.Types.ObjectId, required: true },
    overrides: StyleOverrideSchema,
  },
  { _id: false }
);

const RenderRecordSchema = new Schema(
  {
    status: { type: String, enum: ['completed', 'failed'], default: 'completed' },
    r2Key: String,
    url: String,
    fileSizeGb: Number,
    format: String,
    codec: String,
    width: Number,
    height: Number,
    fps: Number,
    totalFrames: Number,
    durationSeconds: Number,
    label: String,
    error: String,
  },
  { timestamps: true }
);

const VideoDeliverableSchema = new Schema({
  videoName: { type: String, required: true },
  baseTemplateId: { type: Schema.Types.ObjectId, ref: 'Template', required: true },
  templateModifications: { type: Schema.Types.Mixed, default: {} },

  // Separated arrays for strict targeting based on the ObjectIds from the Credit collection
  departmentOverrides: [ElementOverrideSchema],
  roleOverrides: [ElementOverrideSchema],
  entryOverrides: [ElementOverrideSchema],
  freeElements: [FreeElementSchema],
  sequences: { type: [VideoSequenceSchema], default: [] },
  layerOrder: { type: [String], default: [] },

  renderStatus: {
    type: String,
    enum: ['pending', 'rendering', 'completed', 'failed', 'archived'],
    default: 'pending'
  },
  currentJobId: String,
  exportUrl: String,
  renders: { type: [RenderRecordSchema], default: [] },
});

const ProjectModelSchema = new Schema(
  {
    userId: { type: String, index: true },
    projectName: { type: String, required: true, trim: true },
    creditId: { type: Schema.Types.ObjectId, ref: 'Credit', required: false },
    isBuiltIn: { type: Boolean, default: false },
    videos: [VideoDeliverableSchema],
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active'
    },
    directorBrief: { type: String },
    referenceUrls: { type: [String] },
  },
  { timestamps: true }
);

export const ProjectModel: Model<ProjectDocument> = mongoose.model<ProjectDocument>(
  'Project',
  ProjectModelSchema
);
