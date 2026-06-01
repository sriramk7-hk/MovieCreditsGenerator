import mongoose, { Schema, Document, Model } from 'mongoose';
import { MediaCategory } from '../constants/mediaCategory';

export interface IMedia {
  userId?: string;
  url: string;
  r2Key: string;
  filename: string;
  type: 'image' | 'animation';
  source: 'user_upload' | 'preinstalled';
  category?: MediaCategory;
  tags?: string[];
  mimeType?: string;
  fileSize?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface MediaDocument extends IMedia, Document {}

const MediaSchema = new Schema<MediaDocument>(
  {
    userId:   { type: String, index: true },
    url:      { type: String, required: true },
    r2Key:    { type: String, required: true },
    filename: { type: String, required: true },
    type:     { type: String, enum: ['image', 'animation'], default: 'image' },
    source:   { type: String, enum: ['user_upload', 'preinstalled'], required: true },
    category: { type: String, enum: Object.values(MediaCategory) },
    tags:     [String],
    mimeType: String,
    fileSize: Number,
  },
  { timestamps: true },
);

export const MediaModel: Model<MediaDocument> = mongoose.model<MediaDocument>('Media', MediaSchema);
