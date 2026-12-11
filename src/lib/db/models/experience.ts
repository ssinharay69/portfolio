import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

const MONTH = /^\d{4}-\d{2}$/;

/** A title held at the company. `start` is when it began; the oldest one starts with the job. */
const roleSchema = new Schema({ title: { type: String, required: true }, start: { type: String, required: true, match: MONTH } }, { _id: false });
/** One commit-style line under the company, e.g. "perf: page load 1.88s to 602ms". */
const commitSchema = new Schema(
  { prefix: { type: String, required: true, match: /^[a-z][a-z-]{0,11}$/ }, message: { type: String, required: true, maxlength: 120 } },
  { _id: false },
);

/**
 * One job in HISTORY. Months are "YYYY-MM" strings: the site shows months, never days.
 * - roles: newest first; roles[0] is the current title and is mirrored in `role`.
 * - commits: the lines shown under the company.
 * Older documents have a single `prefix` + `message` and no `roles`; jobHistory() reads both shapes.
 */
const experienceSchema = new Schema(
  {
    company: { type: String, required: true },
    role: { type: String, required: true },
    roles: { type: [roleSchema], default: [] },
    start: { type: String, required: true, match: MONTH },
    end: { type: String, default: null, match: MONTH },
    current: { type: Boolean, default: false },
    commits: { type: [commitSchema], default: [] },
    prefix: { type: String, default: 'feat' }, // legacy: before commit lines
    message: { type: String, default: '', maxlength: 120 }, // legacy: before commit lines
    highlights: { type: [String], default: [] },
    tech: { type: [String], default: [] },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'experience' },
);

export type ExperienceDoc = InferSchemaType<typeof experienceSchema>;
export const Experience = defineModel<ExperienceDoc>('Experience', experienceSchema);

type Legacy = { role: string; start: string; roles?: { title: string; start: string }[] | null; commits?: { prefix: string; message: string }[] | null; prefix?: string | null; message?: string | null };

/** Roles (newest first) and commit lines for a job, from either the current or the older document shape. */
export function jobHistory(j: Legacy) {
  const roles = j.roles?.length ? j.roles.map((r) => ({ title: r.title, start: r.start })) : [{ title: j.role, start: j.start }];
  const commits = j.commits?.length ? j.commits.map((c) => ({ prefix: c.prefix, message: c.message })) : j.message ? [{ prefix: j.prefix || 'feat', message: j.message }] : [];
  return { roles, commits };
}
