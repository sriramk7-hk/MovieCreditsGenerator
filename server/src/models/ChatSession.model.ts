import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ChatMessageDoc {
  role: 'user' | 'assistant';
  content: string;
  creditsUsed: number;
  appliedTemplateId?: string;
  timestamp: Date;
}

export interface ChatSessionDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  videoId: string;
  userId: string;
  title: string;
  totalCreditsUsed: number;
  messages: ChatMessageDoc[];
  createdAt: Date;
  updatedAt: Date;
}

const ChatMessageSchema = new Schema<ChatMessageDoc>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    creditsUsed: { type: Number, default: 0 },
    appliedTemplateId: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ChatSessionSchema = new Schema<ChatSessionDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    videoId: { type: String, required: true },
    userId: { type: String, default: 'dev-user-001' },
    title: { type: String, default: 'New conversation' },
    totalCreditsUsed: { type: Number, default: 0 },
    messages: { type: [ChatMessageSchema], default: [] },
  },
  { timestamps: true }
);

// Index for efficient lookup of sessions per project+video, sorted by recency
ChatSessionSchema.index({ projectId: 1, videoId: 1, createdAt: -1 });

export const ChatSessionModel: Model<ChatSessionDocument> =
  mongoose.model<ChatSessionDocument>('ChatSession', ChatSessionSchema);
