import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

/** The single site document: hero, contact, brand, SEO, description, switches. Always key "site". */
const socialSchema = new Schema({ label: { type: String, required: true }, url: { type: String, required: true } }, { _id: false });

const settingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'site' },
    name: { type: String, required: true },
    heroLine: { type: String, default: '', maxlength: 120 },
    email: { type: String, required: true },
    hireSubject: { type: String, default: 'Hiring Sayantan' },
    freelanceSubject: { type: String, default: 'Freelance project' },
    socials: { type: [socialSchema], default: [] },
    brand: { type: String, default: 'Devfolio' },
    location: { type: String, default: '' },
    seoTitle: { type: String, default: '', maxlength: 120 },
    seoDescription: { type: String, default: '', maxlength: 300 },
    description: { type: String, default: '', maxlength: 1000 },
    showNowPlaying: { type: Boolean, default: true },
    analyticsEnabled: { type: Boolean, default: true },
    resumeKey: { type: String, default: null }, // Netlify Blobs key of the uploaded PDF (Phase 7)
  },
  { timestamps: true, collection: 'settings' },
);

export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export const Settings = (models.Settings as Model<SettingsDoc> | undefined) ?? model('Settings', settingsSchema);
