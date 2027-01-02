'use server';
import { createHash } from 'node:crypto';
import { updateTag } from 'next/cache';
import { isValidObjectId, type Model } from 'mongoose';
import type { z } from 'zod';
import { currentAdmin } from '@/auth';
import { sortJobs } from '@/lib/jobOrder';
import type { ParsedJob, ParsedProject } from '@/lib/resume/parse';
import type { ParsedGroup } from '@/lib/resume/skills';
import { connectDB } from '@/lib/db/connect';
import {
  Settings,
  Result,
  Experience,
  Education,
  Skill,
  OwnSkill,
  Project,
  Command,
  Message,
  StoredFile,
} from '@/lib/db/models';
import {
  loadResume,
  loadSwitches,
  loadAbout,
  loadCommands,
  loadEducation,
  loadSkills,
  loadExperience,
  loadProfile,
  loadProjects,
} from './load';
import { loadOwnSkills } from './skill-library';
import {
  aboutSchema,
  commandsSchema,
  educationSchema,
  skillsSchema,
  ownSkillSchema,
  experienceSchema,
  fieldErrors,
  formatPlace,
  type Place,
  profileSchema,
  projectsSchema,
  splitList,
  switchesSchema,
  RESUME_MAX_BYTES,
  type ResumeInfo,
  type SaveResult,
} from './schemas';

/**
 * One Server Action per admin screen. Each one:
 * 1. checks the caller is a signed-in admin (actions are public endpoints, so never skip this);
 * 2. validates with the same zod schema the form uses;
 * 3. writes the whole screen in one go (edits, additions, deletions and order);
 * 4. marks the site's cached content stale with updateTag('content'), so the next page load
 *    reads fresh data, and returns the saved state so the editor shows exactly what is stored.
 */

type Fail = Extract<SaveResult<never>, { ok: false }>;

async function guard<S extends z.ZodType>(
  schema: S,
  input: unknown
): Promise<{ data: z.infer<S> } | Fail> {
  if (!(await currentAdmin()))
    return { ok: false, message: 'Your session ended. Sign in again, then save.' };
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: 'Some fields need fixing.', errors: fieldErrors(parsed.error) };
  await connectDB();
  return { data: parsed.data };
}

async function done<T>(load: () => Promise<T>): Promise<SaveResult<T>> {
  await Settings.updateOne(
    { key: 'site' },
    { $set: { updatedAt: new Date() } },
    { timestamps: false }
  ); // footer "updated" date
  updateTag('content');
  return { ok: true, data: await load(), savedAt: new Date().toISOString() };
}

function failure(err: unknown): Fail {
  if ((err as { code?: number })?.code === 11000)
    return {
      ok: false,
      message: 'Two items ended up with the same name. Rename one and save again.',
    };
  console.error('[admin] save failed', err);
  return { ok: false, message: 'Saving failed on the server. Nothing was lost here; try again.' };
}

/**
 * Make a collection match an ordered list: delete rows that were removed, update the ones that
 * kept their id, insert the new ones, and store each row's position as `order`.
 */
async function syncList<T extends { id?: string }>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- one helper for several models
  model: Model<any>,
  items: T[],
  toDoc: (item: T, order: number) => Record<string, unknown>
) {
  const existing = new Set((await model.find({}, { _id: 1 }).lean()).map((d) => String(d._id)));
  const keep = new Set(
    items.map((i) => i.id).filter((x): x is string => Boolean(x && existing.has(x)))
  );
  const removed = [...existing].filter((x) => !keep.has(x));
  if (removed.length) await model.deleteMany({ _id: { $in: removed } });
  const ops = items.map((item, i) =>
    item.id && keep.has(item.id) && isValidObjectId(item.id)
      ? { updateOne: { filter: { _id: item.id }, update: { $set: toDoc(item, i) } } }
      : { insertOne: { document: toDoc(item, i) } }
  );
  if (ops.length) await model.bulkWrite(ops, { ordered: true });
}

export async function saveProfile(input: unknown) {
  const g = await guard(profileSchema, input);
  if ('ok' in g) return g;
  try {
    const { place, location } = g.data;
    await Settings.updateOne(
      { key: 'site' },
      { $set: { ...g.data, location: place ? formatPlace(place) : location } }
    );
    return done(loadProfile);
  } catch (err) {
    return failure(err);
  }
}

/**
 * Turn the browser's coordinates into a city name with OpenStreetMap Nominatim (free, no key).
 * Coordinates are rounded to 2 decimals (about 1 km) before they leave the server or are stored.
 * One call per click, with a plain app User-Agent, as Nominatim's usage policy asks.
 */
export async function lookupCity(
  lat: number,
  lon: number
): Promise<{ ok: true; place: Place } | { ok: false; message: string }> {
  if (!(await currentAdmin())) return { ok: false, message: 'Your session ended. Sign in again.' };
  const round = (n: number) => Math.round(n * 100) / 100;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return { ok: false, message: 'The browser sent an invalid position.' };
  const [la, lo] = [round(lat), round(lon)];
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${la}&lon=${lo}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Devfolio-admin/1.0' },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    // Outside city limits OSM gives a subdistrict ("Mulshi Subdistrict"); the district is named
    // after its city ("Pune District"), so use that before any village or county.
    const district = a.state_district?.replace(/\s+(District|Division)$/i, '');
    const city = a.city || a.town || district || a.village || a.county || a.state;
    if (!city) return { ok: false, message: 'No city found for this position.' };
    return { ok: true, place: { city: city.slice(0, 60), lat: la, lon: lo } };
  } catch (err) {
    console.error('[admin] city lookup failed', err);
    return { ok: false, message: 'Could not look up the city name. Try again in a moment.' };
  }
}

export async function saveAbout(input: unknown) {
  const g = await guard(aboutSchema, input);
  if ('ok' in g) return g;
  try {
    await Settings.updateOne({ key: 'site' }, { $set: { description: g.data.description } });
    await syncList(Result, g.data.results, (r, order) => ({
      value: r.value,
      was: r.was,
      caption: r.caption,
      countFrom: r.countFrom,
      countTo: r.countTo,
      visible: r.visible,
      order,
    }));
    return done(loadAbout);
  } catch (err) {
    return failure(err);
  }
}

export async function saveExperience(input: unknown) {
  const g = await guard(experienceSchema, input);
  if ('ok' in g) return g;
  try {
    await syncList(Experience, sortJobs(g.data.jobs), (j, order) => ({
      company: j.company,
      role: j.roles[0].title, // the current title, shown on the row
      roles: j.roles.map((r, i, all) => ({
        title: r.title,
        start: i === all.length - 1 ? j.start : r.start,
      })),
      start: j.start,
      end: j.current ? null : j.end || null,
      current: j.current,
      commits: j.commits,
      message: '', // clear the legacy single line so it never comes back
      highlights: j.highlights,
      tech: splitList(j.tech),
      order,
    }));
    return done(loadExperience);
  } catch (err) {
    return failure(err);
  }
}

export async function saveEducation(input: unknown) {
  const g = await guard(educationSchema, input);
  if ('ok' in g) return g;
  try {
    await syncList(Education, g.data.degrees, (d, order) => ({
      institution: d.institution,
      startYear: d.startYear,
      endYear: d.endYear,
      degree: d.degree,
      note: d.note,
      order,
    }));
    return done(loadEducation);
  } catch (err) {
    return failure(err);
  }
}

export async function saveSkills(input: unknown) {
  const g = await guard(skillsSchema, input);
  if ('ok' in g) return g;
  try {
    await syncList(Skill, g.data.groups, (s, order) => ({ group: s.group, items: s.items, order }));
    return done(loadSkills);
  } catch (err) {
    return failure(err);
  }
}

/** Add a skill by hand. Kept at once (not with the page's Save), so every skill field can find it. */
export async function addOwnSkill(
  input: unknown
): Promise<{ ok: true; name: string; skills: string[] } | Fail> {
  const g = await guard(ownSkillSchema, input);
  if ('ok' in g) return g;
  try {
    const name = g.data.replace(/\s+/g, ' ');
    await OwnSkill.updateOne(
      { key: name.toLowerCase() },
      { $set: { name } },
      { upsert: true }
    );
    return { ok: true, name, skills: await loadOwnSkills() };
  } catch (err) {
    return failure(err);
  }
}

/** Take a hand-added skill off the list. Jobs, projects and groups that use it keep it. */
export async function removeOwnSkill(
  input: unknown
): Promise<{ ok: true; skills: string[] } | Fail> {
  const g = await guard(ownSkillSchema, input);
  if ('ok' in g) return g;
  try {
    await OwnSkill.deleteOne({ key: g.data.toLowerCase() });
    return { ok: true, skills: await loadOwnSkills() };
  } catch (err) {
    return failure(err);
  }
}

export async function saveProjects(input: unknown) {
  const g = await guard(projectsSchema, input);
  if ('ok' in g) return g;
  try {
    await syncList(Project, g.data.projects, (p, order) => ({
      name: p.name,
      kind: p.kind,
      summary: p.summary,
      status: p.status || null,
      stack: p.stack,
      description: p.description,
      tech: splitList(p.tech),
      liveUrl: p.liveUrl || null,
      codeUrl: p.codeUrl || null,
      private: p.private,
      featured: p.featured,
      archived: p.archived,
      order,
    }));
    return done(loadProjects);
  } catch (err) {
    return failure(err);
  }
}

export async function saveCommands(input: unknown) {
  const g = await guard(commandsSchema, input);
  if ('ok' in g) return g;
  try {
    // built-ins are defined by the database, not by what the browser claims
    const builtIns = new Map(
      (await Command.find({ builtIn: true }).lean()).map((c) => [String(c._id), c.name])
    );
    const sent = new Set(g.data.commands.map((c) => c.id));
    const missing = [...builtIns].filter(([cid]) => !sent.has(cid)).map(([, name]) => name);
    if (missing.length)
      return {
        ok: false,
        message: `Built-in commands can't be removed: ${missing.join(', ')}.`,
      } satisfies Fail;
    await syncList(Command, g.data.commands, (c, order) =>
      c.id && builtIns.has(c.id)
        ? { help: c.help, showButton: c.showButton, order } // name, output and visibility stay as built
        : {
            name: c.name,
            help: c.help,
            output: c.output,
            builtIn: false,
            showButton: c.showButton,
            hidden: c.hidden,
            order,
          }
    );
    return done(loadCommands);
  } catch (err) {
    return failure(err);
  }
}

/* ---------- Messages: small one-off changes, not a whole-screen save ---------- */
export type MessageChange = { read?: boolean; archived?: boolean };

async function messageGuard(id: string) {
  if (!(await currentAdmin())) return 'Your session ended. Sign in again.';
  if (!isValidObjectId(id)) return 'That message no longer exists.';
  await connectDB();
  return null;
}

export async function updateMessage(
  id: string,
  change: MessageChange
): Promise<{ ok: boolean; message?: string }> {
  const problem = await messageGuard(id);
  if (problem) return { ok: false, message: problem };
  const $set: MessageChange = {};
  if (typeof change.read === 'boolean') $set.read = change.read;
  if (typeof change.archived === 'boolean') $set.archived = change.archived;
  try {
    const r = await Message.updateOne({ _id: id }, { $set });
    return r.matchedCount ? { ok: true } : { ok: false, message: 'That message no longer exists.' };
  } catch (err) {
    console.error('[admin] message update failed', err);
    return { ok: false, message: 'The change could not be saved. Try again.' };
  }
}

/** Permanent: the page asks for confirmation first. */
export async function deleteMessage(id: string): Promise<{ ok: boolean; message?: string }> {
  const problem = await messageGuard(id);
  if (problem) return { ok: false, message: problem };
  try {
    await Message.deleteOne({ _id: id });
    return { ok: true };
  } catch (err) {
    console.error('[admin] message delete failed', err);
    return { ok: false, message: 'The message could not be deleted. Try again.' };
  }
}

/* ---------- Settings ---------- */
export async function saveSwitches(input: unknown) {
  const g = await guard(switchesSchema, input);
  if ('ok' in g) return g;
  try {
    await Settings.updateOne({ key: 'site' }, { $set: g.data });
    return done(loadSwitches);
  } catch (err) {
    return failure(err);
  }
}

type ResumeResult = { ok: true; resume: ResumeInfo } | { ok: false; message: string };

/** Upload or replace the resume. Checks it really is a PDF (by its first bytes), not just its name. */
export async function uploadResume(form: FormData): Promise<ResumeResult> {
  if (!(await currentAdmin()))
    return { ok: false, message: 'Your session ended. Sign in again, then upload.' };
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, message: 'Pick a PDF file first.' };
  if (file.size > RESUME_MAX_BYTES)
    return {
      ok: false,
      message: `That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is 4 MB.`,
    };
  const data = Buffer.from(await file.arrayBuffer());
  if (data.subarray(0, 5).toString('latin1') !== '%PDF-')
    return { ok: false, message: 'That file is not a PDF.' };
  try {
    await connectDB();
    const sha256 = createHash('sha256').update(data).digest('hex');
    const name = file.name.slice(0, 200) || 'resume.pdf';
    await StoredFile.updateOne(
      { key: 'resume' },
      { $set: { name, contentType: 'application/pdf', size: data.length, sha256, data } },
      { upsert: true }
    );
    await Settings.updateOne(
      { key: 'site' },
      { $set: { resumeKey: sha256, updatedAt: new Date() } },
      { timestamps: false }
    );
    updateTag('content');
    return { ok: true, resume: await loadResume() };
  } catch (err) {
    console.error('[admin] resume upload failed', err);
    return { ok: false, message: 'The upload failed on the server. Try again.' };
  }
}

/** Remove the resume: /resume.pdf then answers 404 and the site hides its resume links. */
export async function removeResume(): Promise<ResumeResult> {
  if (!(await currentAdmin())) return { ok: false, message: 'Your session ended. Sign in again.' };
  try {
    await connectDB();
    await StoredFile.deleteOne({ key: 'resume' });
    await Settings.updateOne(
      { key: 'site' },
      { $set: { resumeKey: null, updatedAt: new Date() } },
      { timestamps: false }
    );
    updateTag('content');
    return { ok: true, resume: null };
  } catch (err) {
    console.error('[admin] resume remove failed', err);
    return { ok: false, message: 'The resume could not be removed. Try again.' };
  }
}

/* ---------- Now playing ---------- */
export async function disconnectSpotify(): Promise<{ ok: boolean; message?: string }> {
  if (!(await currentAdmin())) return { ok: false, message: 'Your session ended. Sign in again.' };
  try {
    const { disconnect } = await import('@/lib/spotify/client');
    await disconnect();
    return { ok: true };
  } catch (err) {
    console.error('[admin] spotify disconnect failed', err);
    return { ok: false, message: 'Could not disconnect. Try again.' };
  }
}

type ImportResult =
  | { ok: true; skills: ParsedGroup[]; jobs: ParsedJob[]; projects: (ParsedProject & { liveUrl: string })[] }
  | { ok: false; message: string };

/** Read the stored resume PDF and pull skills, jobs and projects out of its text. Nothing is saved: each editor shows them as a draft. */
export async function importFromResume(): Promise<ImportResult> {
  if (!(await currentAdmin())) return { ok: false, message: 'Your session ended. Sign in again.' };
  try {
    await connectDB();
    const file = await StoredFile.findOne({ key: 'resume' }).lean();
    if (!file) return { ok: false, message: 'Upload a resume first (Settings).' };
    const { extractText, getDocumentProxy } = await import('unpdf');
    // .lean() returns the bytes as a BSON Binary, whose .buffer holds them
    const raw = file.data as unknown as Buffer | { buffer: Uint8Array };
    const pdf = await getDocumentProxy(new Uint8Array(Buffer.isBuffer(raw) ? raw : raw.buffer));
    const { text } = await extractText(pdf, { mergePages: true });
    const { parseSkills } = await import('@/lib/resume/skills');
    const { parseExperience, parseProjects } = await import('@/lib/resume/parse');
    const projects = parseProjects(text);
    // "Live Demo" links are PDF annotations, not text: use them only when they line up one to one
    const urls: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      for (const a of await page.getAnnotations()) {
        const u = typeof a.url === 'string' ? a.url : '';
        if (/^https?:\/\//.test(u) && !/(linkedin|github)\.com\/?[^/]*\/?$/i.test(u)) urls.push(u);
      }
    }
    const live = projects.filter((p) => p.hasLive);
    const withUrls = projects.map((p) => ({ ...p, liveUrl: '' }));
    if (live.length > 0 && live.length === urls.length) {
      let k = 0;
      for (const p of withUrls) if (p.hasLive) p.liveUrl = urls[k++];
    }
    const skills = parseSkills(text);
    const jobs = parseExperience(text);
    if (!skills.length && !jobs.length && !projects.length)
      return { ok: false, message: 'Nothing recognisable in the resume.' };
    return { ok: true, skills, jobs, projects: withUrls };
  } catch (err) {
    console.error('[admin] resume import failed', err);
    return { ok: false, message: 'The resume could not be read. Try again.' };
  }
}
