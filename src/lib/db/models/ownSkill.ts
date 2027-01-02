import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

/** A skill name added by hand in the admin, so every skill search offers it. `key` is the lower-case name. */
const ownSkillSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 40 },
  },
  { timestamps: true, collection: 'ownskills' },
);

export type OwnSkillDoc = InferSchemaType<typeof ownSkillSchema>;
export const OwnSkill = defineModel<OwnSkillDoc>('OwnSkill', ownSkillSchema);
