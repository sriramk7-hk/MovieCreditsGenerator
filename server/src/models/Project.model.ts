import mongoose, { Schema, Document, Model } from 'mongoose';
import { ProjectSchema, VideoDeliverable, ElementOverride } from '../types/project.types';

export interface ProjectDocument extends Omit<ProjectSchema, 'id' | '_id'>, Document { }

// The centralized override schema for granular control
const StyleOverrideSchema = new Schema(
  {
    color: String,
    fontSize: Number,
    fontWeight: { type: Number, default: 400, enum: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
    fontFamily: String,
    fontStyle: { type: String, enum: ['normal', 'italic'] },
    textDecoration: { type: String, enum: ['none', 'underline', 'line-through'] },
    letterSpacing: Number,
    textTransform: { type: String, enum: ['none', 'uppercase', 'lowercase', 'capitalize'] },
    isHighlighted: Boolean,
    offsetX: { type: Number, default: 0 },
    offsetY: { type: Number, default: 0 },
    zIndex: { type: Number, default: 1 },
    position: { type: String, enum: ['left', 'right', 'top', 'bottom'], default: 'left' },
    isFixed: { type: Boolean, default: false },
    columns: { type: Number, enum: [1, 2, 3] },
    characterPosition: { type: String, enum: ['left', 'right'] },
    imageMaxWidth: Number,
    imageMaxHeight: Number,
    imageBorderRadius: Number,
    imageOpacity: Number,
    imageObjectFit: { type: String, enum: ['contain', 'cover', 'fill', 'none'] },
  },
  { _id: false }
);

// Instruction-driven animated graphic asset attached to a credit element
const AnimationAssetSchema = new Schema(
  {
    assetUrl: { type: String, required: true },
    animationType: { type: String, enum: ['rotate', 'pulse', 'fade-in'], default: 'rotate' },
    speed: { type: Number, default: 0 },
    iteration: { type: String, default: 'infinite' },
    position: { type: String, enum: ['left', 'right', 'top', 'bottom'], default: 'left' },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    width: Number,
    height: Number,
  },
  { _id: false }
);

// Standalone element (image or animated asset) placed freely in the scroll flow
const FreeElementSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['image', 'animation'], default: 'image' },
    url: { type: String, required: true },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    width: Number,
    height: Number,
    fixed: { type: Boolean, default: false },
    animationType: { type: String, enum: ['rotate', 'pulse', 'fade-in'], default: 'rotate' },
    speed: { type: Number, default: 45 },
    iteration: { type: String, default: 'infinite' },
  },
  { _id: false }
);

// Maps an override to a specific Element's ObjectId (Department, Role, or Entry)
const ElementOverrideSchema = new Schema(
  {
    targetId: { type: Schema.Types.ObjectId, required: true },
    overrides: StyleOverrideSchema,
    animationAsset: AnimationAssetSchema,
  },
  { _id: false }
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

  renderStatus: {
    type: String,
    enum: ['pending', 'rendering', 'completed', 'failed'],
    default: 'pending'
  },
  exportUrl: String
});

const ProjectModelSchema = new Schema(
  {
    projectName: { type: String, required: true, trim: true },
    creditId: { type: Schema.Types.ObjectId, ref: 'Credit', required: true },
    videos: [VideoDeliverableSchema],
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active'
    }
  },
  { timestamps: true }
);

export const ProjectModel: Model<ProjectDocument> = mongoose.model<ProjectDocument>(
  'Project',
  ProjectModelSchema
);
