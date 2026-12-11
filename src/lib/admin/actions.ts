'use server';
import { updateTag } from 'next/cache';
import { isValidObjectId, type Model } from 'mongoose';
import type { z } from 'zod';
import { currentAdmin } from '@/auth';
import { connectDB } from '@/lib/db/connect';
import {
  Settings,
  Result,
  Experience,
  Education,
  Project,
  Command,
  Message,
} from '@/lib/db/models';
import {
  loadAbout,
  loadCommands,
  loadEducation,
  loadExperience,
  loadProfile,
  loadProjects,
} from './load';
import {
  aboutSchema,
  commandsSchema,
  educationSchema,
  experienceSchema,
  fieldErrors,
  profileSchema,
  projectsSchema,
  splitList,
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
    await Settings.updateOne({ key: 'site' }, { $set: g.data });
    return done(loadProfile);
  } catch (err) {
    return failure(err);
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
    await syncList(Experience, g.data.jobs, (j, order) => ({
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

export async function saveProjects(input: unknown) {
  const g = await guard(projectsSchema, input);
  if ('ok' in g) return g;
  try {
    await syncList(Project, g.data.projects, (p, order) => ({
      name: p.name,
      kind: p.kind,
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
