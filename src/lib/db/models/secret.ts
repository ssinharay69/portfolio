import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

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
export const Secret = (models.Secret as Model<SecretDoc> | undefined) ?? model('Secret', secretSchema);
