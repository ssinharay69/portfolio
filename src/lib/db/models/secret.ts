import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

/**
 * Tokens the server needs (e.g. the Spotify refresh token, Phase 8). Kept apart from content,
 * so content queries never read them and the data layer never returns them to a page.
 */
const secretSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: String, required: true },
  },
  { timestamps: true, collection: 'secrets' },
);

export type SecretDoc = InferSchemaType<typeof secretSchema>;
export const Secret = defineModel<SecretDoc>('Secret', secretSchema);
