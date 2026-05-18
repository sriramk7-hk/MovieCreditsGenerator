import mongoose, { Schema, Document, Model } from 'mongoose';
import { CreditSchema } from '../types/credit.types';

// ---- Document Interface ----
export interface CreditDocument extends Omit<CreditSchema, 'id' | '_id'>, Document { }

// ---- Sub-schemas ----
// Notice we removed { _id: false } so Mongoose automatically assigns an ObjectId to each level.
const CreditEntrySchema = new Schema(
  {
    itemType:     { type: String, enum: ['entry', 'text-block'], default: 'entry' },
    name:         { type: String, default: '', trim: true },
    characterName:{ type: String, trim: true },
    type:         { type: String, enum: ['text', 'image'], default: 'text' },
    imageUrl:     String,
    note:         String,
    flagged:      { type: Boolean, default: false },
    // text-block fields
    textContent:  { type: String, default: '' },
    styleOverride:{ type: Schema.Types.Mixed, default: undefined },
  }
);

const RoleSchema = new Schema(
  {
    itemType:     { type: String, enum: ['role', 'text-block'], default: 'role' },
    title:        { type: String, default: '' },
    order:        { type: Number, required: true },
    layoutType:   { type: String, enum: ['block', 'inline'], default: 'block' },
    entries:      [CreditEntrySchema],
    // text-block specific fields
    textContent:  { type: String, default: '' },
    styleOverride:{ type: Schema.Types.Mixed, default: undefined },
  }
);

const DepartmentSchema = new Schema(
  {
    name: { type: String, required: true },
    order: { type: Number, required: true },
    roles: [RoleSchema],
  }
);

// ---- Main Schema ----
const CreditModelSchema = new Schema(
  {
    userId: { type: String },
    departments: [DepartmentSchema],
    totalEntries: { type: Number, default: 0 },
    consistencyWarnings: [
      {
        type: { type: String, enum: ['spelling', 'duplicate', 'formatting'] },
        message: String,
        entryIds: [Schema.Types.ObjectId], // References to Entry/Role ObjectIds
        suggestion: String,
        _id: false,
      },
    ],
    status: {
      type: String,
      enum: ['pending', 'parsing', 'completed', 'failed'],
      default: 'pending'
    },
    error: String,
  },
  { timestamps: true }
);

// ---- Computed totalEntries before save ----
CreditModelSchema.pre('save', function (next) {
  this.totalEntries = this.departments.reduce(
    (total, dept) =>
      total + dept.roles.reduce(
        (roleTotal, role) =>
          roleTotal + role.entries.filter((e: any) => e.itemType !== 'text-block').length,
        0,
      ),
    0
  );
  next();
});

export const CreditModel: Model<CreditDocument> = mongoose.model<CreditDocument>(
  'Credit',
  CreditModelSchema
);
