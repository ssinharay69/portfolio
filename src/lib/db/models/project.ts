import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';
import { PROJECT_KINDS } from '@/lib/admin/schemas';

export { PROJECT_KINDS }; // one list, shared with the admin forms

/** One project row. `featured` = on the homepage (exactly 4); `archived` = hidden from the site. */
const projectSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    kind: { type: String, enum: PROJECT_KINDS, required: true },
    stack: { type: String, default: '' }, // short, for the row
    description: { type: String, default: '', maxlength: 600 },
    tech: { type: [String], default: [] }, // full list, for the details
    liveUrl: { type: String, default: null },
    codeUrl: { type: String, default: null },
    private: { type: Boolean, default: false },
    featured: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false, index: true },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'projects' },
);

export type ProjectDoc = InferSchemaType<typeof projectSchema>;
export const Project = (models.Project as Model<ProjectDoc> | undefined) ?? model('Project', projectSchema);
