import 'server-only';
import { connectDB } from '@/lib/db/connect';
import { Settings, Result, Experience, Education, Project, Command } from '@/lib/db/models';
import type { SiteSettings, ResultItem, Job, Degree, ProjectItem, ProjectKind, TerminalCommand } from './types';

export type * from './types';

/**
 * The only place that reads site content from MongoDB.
 *
 * Every function connects (reusing the shared connection), queries with .lean() for plain
 * objects, and maps each field explicitly. The explicit mapping is deliberate: whatever a
 * page receives is exactly what is listed here, nothing more.
 * Caching ('use cache' + cacheTag) is added in Phase 3, when the public pages use these.
 */

export async function getSiteSettings(): Promise<SiteSettings> {
  await connectDB();
  const s = await Settings.findOne({ key: 'site' }).lean();
  if (!s) throw new Error('No site settings in the database. Run `npm run seed` to fill it.');
  return {
    name: s.name,
    heroLine: s.heroLine ?? '',
    email: s.email,
    hireSubject: s.hireSubject ?? '',
    freelanceSubject: s.freelanceSubject ?? '',
    socials: (s.socials ?? []).map((l) => ({ label: l.label, url: l.url })),
    brand: s.brand ?? 'Devfolio',
    location: s.location ?? '',
    seoTitle: s.seoTitle ?? '',
    seoDescription: s.seoDescription ?? '',
    description: s.description ?? '',
    showNowPlaying: s.showNowPlaying ?? true,
    analyticsEnabled: s.analyticsEnabled ?? true,
    hasResume: Boolean(s.resumeKey),
    updatedAt: (s.updatedAt ?? new Date()).toISOString(),
  };
}

export async function getResults({ visibleOnly = true } = {}): Promise<ResultItem[]> {
  await connectDB();
  const rows = await Result.find(visibleOnly ? { visible: true } : {}).sort({ order: 1 }).lean();
  return rows.map((r) => ({
    id: String(r._id),
    value: r.value,
    was: r.was ?? '',
    caption: r.caption,
    countFrom: r.countFrom ?? null,
    countTo: r.countTo ?? null,
    visible: r.visible ?? true,
  }));
}

export async function getExperience(): Promise<Job[]> {
  await connectDB();
  const rows = await Experience.find().sort({ order: 1 }).lean();
  return rows.map((j) => ({
    id: String(j._id),
    company: j.company,
    role: j.role,
    start: j.start,
    end: j.end ?? null,
    current: j.current ?? false,
    prefix: j.prefix ?? 'feat',
    message: j.message ?? '',
    highlights: j.highlights ?? [],
    tech: j.tech ?? [],
  }));
}

export async function getEducation(): Promise<Degree[]> {
  await connectDB();
  const rows = await Education.find().sort({ order: 1 }).lean();
  return rows.map((e) => ({
    id: String(e._id),
    institution: e.institution,
    startYear: e.startYear,
    endYear: e.endYear ?? null,
    degree: e.degree,
    note: e.note ?? '',
  }));
}

/** featured: only homepage projects. includeArchived: the admin's view of everything. */
export async function getProjects({ featured, includeArchived = false }: { featured?: boolean; includeArchived?: boolean } = {}): Promise<ProjectItem[]> {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (!includeArchived) filter.archived = false;
  if (featured !== undefined) filter.featured = featured;
  const rows = await Project.find(filter).sort({ order: 1 }).lean();
  return rows.map((p) => ({
    id: String(p._id),
    name: p.name,
    kind: p.kind as ProjectKind,
    stack: p.stack ?? '',
    description: p.description ?? '',
    tech: p.tech ?? [],
    // client work never exposes links, even if URLs are stored
    liveUrl: p.private ? null : (p.liveUrl ?? null),
    codeUrl: p.private ? null : (p.codeUrl ?? null),
    private: p.private ?? false,
    featured: p.featured ?? false,
    archived: p.archived ?? false,
  }));
}

export async function getCommands({ includeHidden = true } = {}): Promise<TerminalCommand[]> {
  await connectDB();
  const rows = await Command.find(includeHidden ? {} : { hidden: false }).sort({ order: 1 }).lean();
  return rows.map((c) => ({
    id: String(c._id),
    name: c.name,
    help: c.help ?? '',
    output: c.output ?? '',
    builtIn: c.builtIn ?? false,
    showButton: c.showButton ?? false,
    hidden: c.hidden ?? false,
  }));
}
