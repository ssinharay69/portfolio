import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

/**
 * Small uploaded files, stored in the database itself (one document per file, key "resume").
 * A resume PDF is well under MongoDB's 16 MB document limit, and this works the same locally
 * and on Netlify, whose own file system is read-only.
 */
const fileSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 200 }, // the uploaded file's name
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    sha256: { type: String, required: true }, // also the ETag, so browsers can reuse a cached copy
    data: { type: Buffer, required: true },
  },
  { timestamps: true, collection: 'files' }
);

export type FileDoc = InferSchemaType<typeof fileSchema>;
export const StoredFile = defineModel<FileDoc>('StoredFile', fileSchema);
