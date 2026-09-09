import mongoose, { Schema, Document, Model } from 'mongoose';

// Idempotency guard for provider webhooks. `dedupeKey` is provider-specific
// (e.g. `lsq:<webhook_id>` or `stripe:<event_id>`). Insert-first, catch 11000
// as "already seen".
//
// Because the webhook route returns 200 before processing, providers won't
// retry events that fail on our side. `processedAt` lets a sweeper find rows
// that were stashed but never finished processing.

export interface IWebhookEvent {
  provider: string;
  dedupeKey: string;
  kind: string;
  receivedAt: Date;
  processedAt?: Date | null;
  raw: unknown;
}

export interface WebhookEventDocument extends IWebhookEvent, Document {}

const WebhookEventSchema = new Schema<WebhookEventDocument>(
  {
    provider:    { type: String, required: true, index: true },
    dedupeKey:   { type: String, required: true, unique: true },
    kind:        { type: String, required: true },
    receivedAt:  { type: Date, required: true, default: () => new Date() },
    processedAt: { type: Date, default: null },
    raw:         { type: Schema.Types.Mixed },
  },
  { timestamps: false },
);

export const WebhookEventModel: Model<WebhookEventDocument> =
  mongoose.models.WebhookEvent as Model<WebhookEventDocument> ??
  mongoose.model<WebhookEventDocument>('WebhookEvent', WebhookEventSchema);
