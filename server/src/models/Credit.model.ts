import mongoose, { Schema, Document, Model } from 'mongoose';
import { CreditSchema } from '../types/credit.types';

// ---- Document Interface ----
export interface CreditDocument extends Omit<CreditSchema, 'id'>, Document { }

// ---- Sub-schemas ----
const StyleOverrideSchema = new Schema(
  {
    color: String,
    fontSize: Number,
    fontWeight: { type: String, enum: ['light', 'normal', 'bold'] },
    fontFamily: String,
    letterSpacing: Number,
    textTransform: { type: String, enum: ['none', 'uppercase', 'lowercase', 'capitalize'] },
    isHighlighted: Boolean,
  },
  { _id: false }
);

const CreditEntrySchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    note: String,
    flagged: { type: Boolean, default: false },
    styleOverride: StyleOverrideSchema,
  },
  { _id: false }
);

const RoleSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    order: { type: Number, required: true },
    entries: [CreditEntrySchema],
    styleOverride: StyleOverrideSchema,
  },
  { _id: false }
);

const DepartmentSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    order: { type: Number, required: true },
    roles: [RoleSchema],
    styleOverride: StyleOverrideSchema,
  },
  { _id: false }
);

// ---- Main Schema ----
const CreditModelSchema = new Schema<CreditDocument>(
  {
    projectName: { type: String, required: true, trim: true },
    departments: [DepartmentSchema],
    totalEntries: { type: Number, default: 0 },
    templateId: { type: Schema.Types.ObjectId, ref: 'Template' },
    templateModifications: { type: Schema.Types.Mixed, default: {} },
    consistencyWarnings: [
      {
        type: { type: String, enum: ['spelling', 'duplicate', 'formatting'] },
        message: String,
        entryIds: [String],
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
      total + dept.roles.reduce((roleTotal, role) => roleTotal + role.entries.length, 0),
    0
  );
  next();
});

export const CreditModel: Model<CreditDocument> = mongoose.model<CreditDocument>(
  'Credit',
  CreditModelSchema
);
