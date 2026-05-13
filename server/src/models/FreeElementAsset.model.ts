import mongoose, { Schema, Document, Model } from 'mongoose';
import { MediaCategory } from '../constants/mediaCategory';

export interface IFreeElementAsset {
  mediaId?: mongoose.Types.ObjectId;
  name: string;
  category?: MediaCategory;
  style?: string;
  description?: string;
  jsonConfig?: Record<string, any>;
  embedding: number[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface FreeElementAssetDocument extends IFreeElementAsset, Document {}

const FreeElementAssetSchema = new Schema<FreeElementAssetDocument>(
  {
    mediaId:     { type: Schema.Types.ObjectId, ref: 'Media' },
    name:        { type: String, required: true },
    category:    { type: String, enum: Object.values(MediaCategory), index: true },
    style:       String,
    description: String,
    jsonConfig:  Schema.Types.Mixed,
    embedding:   { type: [Number], required: true },
  },
  { timestamps: true },
);

export const FreeElementAssetModel: Model<FreeElementAssetDocument> =
  mongoose.model<FreeElementAssetDocument>('FreeElementAsset', FreeElementAssetSchema);
