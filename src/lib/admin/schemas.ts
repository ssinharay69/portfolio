import { z } from 'zod';

/**
 * What each admin editor sends, checked the same way twice: in the browser before saving
 * (instant field errors) and again in the Server Action (never trust the browser).
 * No server-only import here on purpose: Client Components use these schemas too.
 *
 * Editor shapes are close to the database, with two differences for easy editing:
 * comma-separated lists (tech) stay as one text field, and links are '' when empty.
 */

export const COMMIT_PREFIXES = ['feat', 'perf', 'fix', 'refactor', 'init', 'docs'] as const;
export const PROJECT_KINDS = ['work', 'side', 'college'] as const;
/** Where a project stands. Optional: none by default, and then the site shows nothing. */
export const PROJECT_STATUSES = ['starting', 'in progress', 'done'] as const;
/** Their behaviour lives in code; the admin can only change their help text and button. */
export const BUILT_IN_COMMANDS = [
  'help',
  'clear',
  'email',
  'resume',
  'skills',
  'message',
] as const;

const text = (label: string, max: number) =>
  z.string().trim().max(max, `${label}: ${max} characters at most`);
const needed = (label: string, max: number) => text(label, max).min(1, `${label} is required`);
const link = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^https?:\/\/[^\s]+\.[^\s]+$/.test(v),
      `${label}: use a full link starting with https://`
    );
const id = z.string().optional(); // set for rows already in the database, missing for new ones

/** Split "React, Next.js,  Node" into ['React', 'Next.js', 'Node']. */
export const splitList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

/* ---------- Profile ---------- */
/** Where the owner is: picked with "Use my current location" in the admin, never typed. */
export const placeSchema = z.object({
  city: needed('City', 60),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type Place = z.infer<typeof placeSchema>;

/** The status-bar text for a place, e.g. "Pune 18.5°N". */
export const formatPlace = (p: Place) =>
  `${p.city} ${Math.abs(p.lat).toFixed(1)}°${p.lat < 0 ? 'S' : 'N'}`;

/** True for an IANA time zone the runtime knows, e.g. "Asia/Kolkata". */
export const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const profileSchema = z.object({
  name: needed('Name', 60),
  heroLine: text('Hero line', 120),
  email: z.string().trim().pipe(z.email('Email: enter a valid address')),
  hireSubject: needed('Hire subject', 80),
  freelanceSubject: needed('Freelance subject', 80),
  socials: z
    .array(
      z.object({
        label: needed('Label', 30),
        url: link('Link').pipe(z.string().min(1, 'Link is required')),
      })
    )
    .max(8, 'Up to 8 links'),
  brand: needed('Brand', 30),
  place: placeSchema.nullable(),
  location: text('Location', 80), // status-bar text; rebuilt from `place` on save, older records keep theirs
  footerLine: text('Footer line', 80),
  timeZone: text('Time zone', 60).refine(
    (v) => v === '' || isTimeZone(v),
    'Time zone: use a name like Asia/Kolkata or Europe/London'
  ),
  seoTitle: text('Page title', 70),
  seoDescription: text('Description', 160),
});
export type ProfileDraft = z.infer<typeof profileSchema>;

/* ---------- About: description + results ---------- */
const count = z.number().finite('Use a number').nullable();
export const resultSchema = z
  .object({
    id,
    value: needed('Value', 16),
    was: text('Was', 16),
    caption: needed('Caption', 160),
    countFrom: count,
    countTo: count,
    visible: z.boolean(),
  })
  .refine((r) => (r.countFrom === null) === (r.countTo === null), {
    message: 'Fill both count numbers, or neither',
    path: ['countTo'],
  });
export const aboutSchema = z.object({
  description: text('Description', 1000),
  results: z.array(resultSchema).max(12, 'Up to 12 results'),
});
export type AboutDraft = z.infer<typeof aboutSchema>;
export type ResultDraft = AboutDraft['results'][number];

/* ---------- Experience ---------- */
const month = (label: string) => z.string().regex(/^\d{4}-\d{2}$/, `${label}: pick a month`);
export const roleSchema = z.object({
  title: needed('Title', 80),
  start: z.union([z.literal(''), month('From')]),
});
export const commitLineSchema = z.object({
  prefix: z.enum(COMMIT_PREFIXES, { error: 'Prefix: pick one' }),
  message: needed('Line', 90),
});
export const jobSchema = z
  .object({
    id,
    company: needed('Company', 80),
    roles: z.array(roleSchema).min(1, 'Add at least one role').max(10, 'Up to 10 roles'), // newest first
    start: month('Start'),
    end: z.union([z.literal(''), month('End')]),
    current: z.boolean(),
    commits: z.array(commitLineSchema).max(6, 'Up to 6 lines'),
    highlights: z.array(needed('Highlight', 220)).max(12, 'Up to 12 highlights'),
    tech: text('Tech stack', 600),
  })
  .refine((j) => j.current || j.end !== '', {
    message: 'End: pick a month, or mark this as your current job',
    path: ['end'],
  })
  .refine((j) => j.current || j.end === '' || j.end >= j.start, {
    message: 'End must be after the start',
    path: ['end'],
  })
  .superRefine((j, ctx) => {
    // every role but the oldest starts on a month inside the job, newest first
    const last = j.roles.length - 1;
    j.roles.forEach((r, i) => {
      if (i === last) return; // the oldest role starts with the job
      const path = ['roles', i, 'start'];
      const older = i + 1 === last ? j.start : j.roles[i + 1].start;
      if (r.start === '')
        ctx.addIssue({ code: 'custom', message: 'From: pick the month this role began', path });
      else if (r.start < j.start)
        ctx.addIssue({ code: 'custom', message: 'From: before the job started', path });
      else if (!j.current && j.end && r.start > j.end)
        ctx.addIssue({ code: 'custom', message: 'From: after the job ended', path });
      else if (older && r.start < older)
        ctx.addIssue({ code: 'custom', message: 'List roles newest first', path });
    });
  });
export const experienceSchema = z.object({ jobs: z.array(jobSchema).max(30) });
export type ExperienceDraft = z.infer<typeof experienceSchema>;
export type JobDraft = ExperienceDraft['jobs'][number];

/* ---------- Education ---------- */
const year = (label: string) =>
  z
    .number({ error: `${label}: enter a year` })
    .int(`${label}: a whole year`)
    .min(1950, `${label}: too early`)
    .max(2100, `${label}: too late`);
export const degreeSchema = z
  .object({
    id,
    institution: needed('Institution', 120),
    startYear: year('From'),
    endYear: year('To').nullable(),
    degree: needed('Degree', 120),
    note: text('Note', 160),
  })
  .refine((d) => d.endYear === null || d.endYear >= d.startYear, {
    message: 'To must be the same year or later',
    path: ['endYear'],
  });
export const educationSchema = z.object({ degrees: z.array(degreeSchema).max(10) });
export type EducationDraft = z.infer<typeof educationSchema>;
export type DegreeDraft = EducationDraft['degrees'][number];

/* ---------- Skills ---------- */
export const SKILL_MAX = 40;
export const skillGroupSchema = z.object({
  id,
  group: needed('Group', 40),
  items: z
    .array(z.string().trim().min(1).max(SKILL_MAX, `Skills: ${SKILL_MAX} characters each at most`))
    .min(1, 'Add at least one skill')
    .max(40, 'Skills: 40 per group at most'),
});
export const skillsSchema = z.object({ groups: z.array(skillGroupSchema).max(20) });
export type SkillsDraft = z.infer<typeof skillsSchema>;
export type SkillGroupDraft = SkillsDraft['groups'][number];

/** A skill added by hand. No commas: lists of skills are stored and edited comma-separated. */
export const ownSkillSchema = needed('Skill', SKILL_MAX).refine((s) => !s.includes(','), 'Skill: one at a time, without commas');

/* ---------- Projects ---------- */
export const projectSchema = z.object({
  id,
  name: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Name: lowercase letters, numbers and hyphens, like expense-master'
    )
    .max(40, 'Name: 40 characters at most'),
  kind: z.enum(PROJECT_KINDS),
  summary: text('One-line summary', 100).default(''), // the line under the list while hovering; '' = where a click goes
  status: z.enum(['', ...PROJECT_STATUSES]), // '' = none
  stack: text('Short stack', 40),
  description: text('Description', 600),
  tech: text('Full tech stack', 600),
  liveUrl: link('Live URL'),
  codeUrl: link('Code URL'),
  private: z.boolean(),
  featured: z.boolean(),
  archived: z.boolean(),
});
export const projectsSchema = z
  .object({ projects: z.array(projectSchema).max(60) })
  .superRefine((v, ctx) => {
    const seen = new Map<string, number>();
    v.projects.forEach((p, i) => {
      if (seen.has(p.name))
        ctx.addIssue({
          code: 'custom',
          message: 'Another project already uses this name',
          path: ['projects', i, 'name'],
        });
      seen.set(p.name, i);
    });
  });
export type ProjectsDraft = z.infer<typeof projectsSchema>;
export type ProjectDraft = ProjectsDraft['projects'][number];

/* ---------- Terminal ---------- */
export const commandSchema = z.object({
  id,
  name: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9-]*$/, 'Command: one lowercase word (letters, numbers, hyphens)')
    .max(24, 'Command: 24 characters at most'),
  help: text('Help text', 60),
  output: text('Output', 2000),
  builtIn: z.boolean(),
  showButton: z.boolean(),
  hidden: z.boolean(),
});
export const commandsSchema = z
  .object({ commands: z.array(commandSchema).max(40) })
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    v.commands.forEach((c, i) => {
      if (seen.has(c.name))
        ctx.addIssue({
          code: 'custom',
          message: 'Another command already has this name',
          path: ['commands', i, 'name'],
        });
      if (!c.builtIn && (BUILT_IN_COMMANDS as readonly string[]).includes(c.name))
        ctx.addIssue({
          code: 'custom',
          message: 'That name belongs to a built-in command',
          path: ['commands', i, 'name'],
        });
      seen.add(c.name);
    });
  });
export type CommandsDraft = z.infer<typeof commandsSchema>;
export type CommandDraft = CommandsDraft['commands'][number];

/* ---------- Settings ---------- */
export const switchesSchema = z.object({
  analyticsEnabled: z.boolean(),
  showNowPlaying: z.boolean(),
});
export type SwitchesDraft = z.infer<typeof switchesSchema>;
export const RESUME_MAX_BYTES = 4 * 1024 * 1024; // 4 MB: under Netlify's 6 MB request limit
export type ResumeInfo = { name: string; size: number; uploadedAt: string } | null;

/* ---------- shared result shape ---------- */
export type FieldErrors = Record<string, string>; // "results.0.value" -> message
export type SaveResult<T> =
  | { ok: true; data: T; savedAt: string }
  | { ok: false; message: string; errors?: FieldErrors };

/** Flatten zod issues to "path.to.field" -> first message. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
