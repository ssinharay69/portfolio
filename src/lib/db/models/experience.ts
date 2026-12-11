import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';
import { COMMIT_PREFIXES } from '@/lib/admin/schemas';

export { COMMIT_PREFIXES }; // one list, shared with the admin forms

/** One job in HISTORY. Months are "YYYY-MM" strings: the site shows months, never days. */
const experienceSchema = new Schema(
  {
    company: { type: String, required: true },
    role: { type: String, required: true },
    start: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    end: { type: String, default: null, match: /^\d{4}-\d{2}$/ },
    current: { type: Boolean, default: false },
    prefix: { type: String, enum: COMMIT_PREFIXES, default: 'feat' },
    message: { type: String, default: '', maxlength: 120 },
    highlights: { type: [String], default: [] },
    tech: { type: [String], default: [] },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'experience' },
);

export type ExperienceDoc = InferSchemaType<typeof experienceSchema>;
export const Experience = (models.Experience as Model<ExperienceDoc> | undefined) ?? model('Experience', experienceSchema);
