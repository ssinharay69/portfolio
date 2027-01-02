import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

/** One labelled group of skills ("frontend": React, Next.js, …), shown under SKILLS. */
const skillSchema = new Schema(
  {
    group: { type: String, required: true },
    items: { type: [String], default: [] },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'skills' },
);

export type SkillDoc = InferSchemaType<typeof skillSchema>;
export const Skill = defineModel<SkillDoc>('Skill', skillSchema);
