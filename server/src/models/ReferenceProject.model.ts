import mongoose, { Schema, Document, Model } from 'mongoose';

// Mirrors the VideoDeliverable shape minus project-instance fields (baseTemplateId, renderStatus, renders, etc.)
// templateModifications maps to VideoDeliverable.templateModifications (Partial<TemplateObject>)
// sequences maps to VideoDeliverable.sequences (VideoSequence[]) — renderManifest targetIds are placeholders
// freeElements maps to VideoDeliverable.freeElements
// layerOrder maps to VideoDeliverable.layerOrder
export interface IReferenceProjectBlueprint {
  templateModifications: Record<string, any>;  // Partial<TemplateObject>
  sequences: Array<{
    id: string;
    type: 'card' | 'opening-card' | 'name-card' | 'scroll' | 'end-card';
    label?: string;
    durationInSeconds: number;
    isSelectiveScroll?: boolean;
    renderManifest?: Array<{
      targetId: string;         // empty string in blueprints — populated when applied to a project
      itemType: 'role' | 'text-block' | 'image';
      order: number;
      textContent?: string;
      styleOverride?: Record<string, any>;
      imageUrl?: string;
      imageWidth?: number;
      imageHeight?: number;
      rowGroup?: string;
    }>;
    sequenceOverrides?: {
      backgroundColor?: string;
      animationType?: 'fade' | 'slide' | 'zoom';
      textElements?: Array<{
        id: string;
        text: string;
        x: number;
        y: number;
        width?: number;
        color?: string;
        fontSize?: number;
        fontWeight?: number;
        fontFamily?: string;
        fontStyle?: string;
        textAlign?: string;
        letterSpacing?: number;
        textTransform?: string;
      }>;
      freeElements?: Array<Record<string, any>>;
    };
  }>;
  freeElements?: Array<{
    id: string;
    type: 'image' | 'animation' | 'text';
    text?: string;
    fontConfig?: Record<string, any>;
    x: number;
    y: number;
    width?: number;
    height?: number;
    fixed?: boolean;
    animationType?: string;
    opacity?: number;
    startTime?: number;
    durationInSeconds?: number;
  }>;
  // Nested rows (string[][]) — see VideoDeliverable.layerOrder.
  // Legacy flat string[] is accepted at read time via normalizeVideoTimeline.
  layerOrder?: string[][] | string[];
}

export interface IReferenceProject {
  name: string;
  description: string;
  genre?: string;
  tags?: string[];
  embedding: number[];
  referenceType: 'blueprint' | 'ai-scene';
  structureBlueprint?: IReferenceProjectBlueprint;  // present for 'blueprint' entries
  htmlExample?: string;                              // present for 'ai-scene' entries
  isBuiltIn: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ReferenceProjectDocument extends IReferenceProject, Document {}

const ReferenceProjectSchema = new Schema<ReferenceProjectDocument>(
  {
    name:              { type: String, required: true },
    description:       { type: String, required: true },
    genre:             { type: String, index: true },
    tags:              [String],
    embedding:         { type: [Number], required: true },
    referenceType:     { type: String, enum: ['blueprint', 'ai-scene'], default: 'blueprint', index: true },
    structureBlueprint:{ type: Schema.Types.Mixed },
    htmlExample:       { type: String },
    isBuiltIn:         { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const ReferenceProjectModel: Model<ReferenceProjectDocument> =
  mongoose.model<ReferenceProjectDocument>('ReferenceProject', ReferenceProjectSchema);
