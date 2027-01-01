import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  aboutSchema,
  BUILT_IN_COMMANDS,
  commandsSchema,
  educationSchema,
  experienceSchema,
  fieldErrors,
  profileSchema,
  projectsSchema,
  skillsSchema,
  switchesSchema,
} from '../src/lib/admin/schemas';

/**
 * Site content lives in scripts/content/<year>.json. The seed script writes it to the database.
 * Those files are personal and git-ignored; example.json shows the shape.
 * Lists keep the order they have in the file, so the file has no `order` fields.
 */
type Job = { roles: { title: string; start: string }[]; end: string | null; tech: string[] } & Record<string, unknown>;
type ProjectRow = { status?: string | null; tech: string[]; liveUrl: string | null; codeUrl: string | null } & Record<string, unknown>;
type CommandRow = { name: string; output: string; builtIn: boolean } & Record<string, unknown>;
export type Content = {
  updated: string; // the day the facts were last checked
  settings: { name: string; email: string; description?: string } & Record<string, unknown>;
  results: Record<string, unknown>[];
  experience: Job[];
  skills: Record<string, unknown>[];
  education: Record<string, unknown>[];
  projects: ProjectRow[];
  commands: CommandRow[];
};

const DIR = path.join(process.cwd(), 'scripts', 'content');

/** The newest year's file, e.g. scripts/content/2027.json. */
export function latestContentFile(dir = DIR) {
  const files = readdirSync(dir).filter((f) => /^\d{4}\.json$/.test(f)).sort();
  const last = files.at(-1);
  if (!last) throw new Error(`No <year>.json file in ${dir}. Copy example.json to e.g. 2027.json and fill it in.`);
  return path.join(dir, last);
}

export const readContent = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as Content;

/** Check the content against the same rules the admin forms use. Returns one line per problem. */
export function contentProblems(c: Content): string[] {
  const checks = [
    ['settings', profileSchema, c.settings],
    ['settings', switchesSchema, c.settings],
    ['about', aboutSchema, { description: c.settings.description ?? '', results: c.results }],
    ['experience', experienceSchema, { jobs: c.experience.map((j) => ({ ...j, end: j.end ?? '', tech: j.tech.join(', ') })) }],
    ['skills', skillsSchema, { groups: c.skills }],
    ['education', educationSchema, { degrees: c.education }],
    ['projects', projectsSchema, { projects: c.projects.map((p) => ({ ...p, status: p.status ?? '', tech: p.tech.join(', '), liveUrl: p.liveUrl ?? '', codeUrl: p.codeUrl ?? '' })) }],
    ['commands', commandsSchema, { commands: c.commands }],
  ] as const;
  return checks.flatMap(([name, schema, value]) => {
    const r = schema.safeParse(value);
    return r.success ? [] : Object.entries(fieldErrors(r.error)).map(([where, message]) => `${name}: ${where}: ${message}`);
  });
}

/** Only what the site needs to run: name, email and the built-in commands. The rest is written in the admin. */
export function minimalContent(c: Content): Content {
  return {
    updated: c.updated,
    settings: { name: c.settings.name, email: c.settings.email },
    results: [],
    experience: [],
    skills: [],
    education: [],
    projects: [],
    commands: c.commands.filter((x) => (BUILT_IN_COMMANDS as readonly string[]).includes(x.name)),
  };
}

/** The documents to insert, per collection. */
export function toRows(c: Content) {
  const ordered = <T extends object>(rows: T[]) => rows.map((r, order) => ({ ...r, order }));
  return {
    settings: [{ ...c.settings, key: 'site' }],
    results: ordered(c.results),
    experience: ordered(c.experience.map((j) => ({ ...j, role: j.roles[0].title }))), // `role` mirrors the current title
    skills: ordered(c.skills),
    education: ordered(c.education),
    projects: ordered(c.projects),
    commands: ordered(c.commands),
  };
}
