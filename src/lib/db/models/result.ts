import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

/** One row under DESCRIPTION, e.g. "602ms, was 1.88s". `from`/`to` drive the count-up; empty = no animation. */
const resultSchema = new Schema(
  {
    value: { type: String, required: true },
    was: { type: String, default: '' },
    caption: { type: String, required: true },
    countFrom: { type: Number, default: null },
    countTo: { type: Number, default: null },
    visible: { type: Boolean, default: true },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'results' },
);

export type ResultDoc = InferSchemaType<typeof resultSchema>;
export const Result = (models.Result as Model<ResultDoc> | undefined) ?? model('Result', resultSchema);
