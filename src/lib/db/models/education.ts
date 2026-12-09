import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const educationSchema = new Schema(
  {
    institution: { type: String, required: true },
    startYear: { type: Number, required: true },
    endYear: { type: Number, default: null },
    degree: { type: String, required: true },
    note: { type: String, default: '', maxlength: 300 },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'education' },
);

export type EducationDoc = InferSchemaType<typeof educationSchema>;
export const Education = (models.Education as Model<EducationDoc> | undefined) ?? model('Education', educationSchema);
