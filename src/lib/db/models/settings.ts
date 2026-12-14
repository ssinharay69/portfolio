import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

/** The single site document: hero, contact, brand, SEO, description, switches. Always key "site". */
const socialSchema = new Schema({ label: { type: String, required: true }, url: { type: String, required: true } }, { _id: false });

const placeSchema = new Schema({ city: { type: String, required: true }, lat: { type: Number, required: true }, lon: { type: Number, required: true } }, { _id: false });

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
    place: { type: placeSchema, default: null }, // set from the admin's "Use my current location"
    location: { type: String, default: '' }, // status-bar text, e.g. "Pune 18.5°N"; derived from place when set
    footerLine: { type: String, default: '', maxlength: 80 }, // the "// …" line above the footer's mail command; '' hides it
    timeZone: { type: String, default: '' }, // IANA zone for the footer's local time, e.g. "Asia/Kolkata"; '' hides it
    seoTitle: { type: String, default: '', maxlength: 120 },
    seoDescription: { type: String, default: '', maxlength: 300 },
    description: { type: String, default: '', maxlength: 1000 },
    showNowPlaying: { type: Boolean, default: true },
    analyticsEnabled: { type: Boolean, default: true },
    resumeKey: { type: String, default: null }, // sha256 of the uploaded resume (files collection, key "resume"); null = none
  },
  { timestamps: true, collection: 'settings' },
);

export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export const Settings = defineModel<SettingsDoc>('Settings', settingsSchema);
