import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

export const DEVICES = ['desktop', 'phone', 'tablet', 'other'] as const;

/** One page view (Phase 9). No IP, no cookie, no user agent string: only what the dashboard shows. */
const visitSchema = new Schema(
  {
    path: { type: String, required: true, maxlength: 300 },
    referrer: { type: String, default: null, maxlength: 200 }, // host only, e.g. "linkedin.com"
    device: { type: String, enum: DEVICES, default: 'other' },
    at: { type: Date, default: () => new Date(), index: true },
  },
  { collection: 'visits', versionKey: false },
);

export type VisitDoc = InferSchemaType<typeof visitSchema>;
export const Visit = (models.Visit as Model<VisitDoc> | undefined) ?? model('Visit', visitSchema);
