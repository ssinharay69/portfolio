import 'server-only';
import { connection } from 'next/server';
import { connectDB } from '@/lib/db/connect';
import {
  Settings,
  Result,
  Experience,
  Education,
  Skill,
  Project,
  Command,
  Message,
  StoredFile,
  jobHistory,
} from '@/lib/db/models';
import { COMMIT_PREFIXES, formatPlace } from './schemas';
import { sortJobs } from '@/lib/jobOrder';
import type {
  ResumeInfo,
  SwitchesDraft,
  AboutDraft,
  CommandsDraft,
  EducationDraft,
  SkillsDraft,
  ExperienceDraft,
  ProfileDraft,
  ProjectsDraft,
} from './schemas';

/**
 * What the admin editors start from: always fresh (never cached) and complete, unlike the
 * public readers in src/lib/data. Hidden results, archived projects, hidden commands and the
 * real URLs of private projects are all included here, because the admin edits them.
 * The actions return these same shapes after saving, so an editor reloads from one source.
 */

async function ready() {
  await connection(); // per request, never prerendered
  await connectDB();
}

export async function loadProfile(): Promise<ProfileDraft> {
  await ready();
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
    place: s.place ? { city: s.place.city, lat: s.place.lat, lon: s.place.lon } : null,
    location: s.place ? formatPlace(s.place) : (s.location ?? ''),
    footerLine: s.footerLine ?? '',
    timeZone: s.timeZone ?? '',
    seoTitle: s.seoTitle ?? '',
    seoDescription: s.seoDescription ?? '',
  };
}

export async function loadAbout(): Promise<AboutDraft> {
  await ready();
  const [s, rows] = await Promise.all([
    Settings.findOne({ key: 'site' }, { description: 1 }).lean(),
    Result.find().sort({ order: 1 }).lean(),
  ]);
  return {
    description: s?.description ?? '',
    results: rows.map((r) => ({
      id: String(r._id),
      value: r.value,
      was: r.was ?? '',
      caption: r.caption,
      countFrom: r.countFrom ?? null,
      countTo: r.countTo ?? null,
      visible: r.visible ?? true,
    })),
  };
}

export async function loadExperience(): Promise<ExperienceDraft> {
  await ready();
  const rows = await Experience.find().sort({ order: 1 }).lean();
  const known = (p: string) =>
    (COMMIT_PREFIXES as readonly string[]).includes(p)
      ? (p as (typeof COMMIT_PREFIXES)[number])
      : 'feat';
  return {
    jobs: sortJobs(rows.map((j) => {
      const { roles, commits } = jobHistory(j);
      return {
        id: String(j._id),
        company: j.company,
        roles,
        commits: commits.map((c) => ({ prefix: known(c.prefix), message: c.message })),
        start: j.start,
        end: j.end ?? '',
        current: j.current ?? false,
        highlights: j.highlights ?? [],
        tech: (j.tech ?? []).join(', '),
      };
    })),
  };
}

export async function loadEducation(): Promise<EducationDraft> {
  await ready();
  const rows = await Education.find().sort({ order: 1 }).lean();
  return {
    degrees: rows.map((e) => ({
      id: String(e._id),
      institution: e.institution,
      startYear: e.startYear,
      endYear: e.endYear ?? null,
      degree: e.degree,
      note: e.note ?? '',
    })),
  };
}

export async function loadSkills(): Promise<SkillsDraft> {
  await ready();
  const rows = await Skill.find().sort({ order: 1 }).lean();
  return { groups: rows.map((g) => ({ id: String(g._id), group: g.group, items: g.items ?? [] })) };
}

export async function loadProjects(): Promise<ProjectsDraft> {
  await ready();
  const rows = await Project.find().sort({ order: 1 }).lean();
  return {
    projects: rows.map((p) => ({
      id: String(p._id),
      name: p.name,
      kind: p.kind as ProjectsDraft['projects'][number]['kind'],
      summary: p.summary ?? '',
      status: (p.status ?? '') as ProjectsDraft['projects'][number]['status'],
      stack: p.stack ?? '',
      description: p.description ?? '',
      tech: (p.tech ?? []).join(', '),
      liveUrl: p.liveUrl ?? '',
      codeUrl: p.codeUrl ?? '',
      private: p.private ?? false,
      featured: p.featured ?? false,
      archived: p.archived ?? false,
    })),
  };
}

export async function loadCommands(): Promise<CommandsDraft> {
  await ready();
  // The `projects` built-in was retired for `skills`; rename the stored row once.
  if (!(await Command.exists({ name: 'skills' }))) {
    await Command.updateOne({ name: 'projects', builtIn: true }, { $set: { name: 'skills', help: 'what I work with' } });
  }
  const rows = await Command.find().sort({ order: 1 }).lean();
  return {
    commands: rows.map((c) => ({
      id: String(c._id),
      name: c.name,
      help: c.help ?? '',
      output: c.output ?? '',
      builtIn: c.builtIn ?? false,
      showButton: c.showButton ?? false,
      hidden: c.hidden ?? false,
    })),
  };
}

export type MessageRow = {
  id: string;
  name: string;
  email: string;
  about: string;
  subject: string;
  text: string;
  read: boolean;
  archived: boolean;
  emailed: boolean;
  createdAt: string; // ISO
};

/** Every message, newest first (the inbox and archive are filtered in the page). */
export async function loadMessages(): Promise<MessageRow[]> {
  await ready();
  const rows = await Message.find().sort({ createdAt: -1 }).limit(500).lean();
  return rows.map((m) => ({
    id: String(m._id),
    name: m.name,
    email: m.email,
    about: m.about,
    subject: m.subject ?? '',
    text: m.text,
    read: m.read ?? false,
    archived: m.archived ?? false,
    emailed: m.emailed ?? false,
    createdAt: new Date(m.createdAt).toISOString(),
  }));
}

/** Unread messages in the inbox, for the sidebar badge. 0 if the database can't be reached. */
export async function unreadCount(): Promise<number> {
  await connection();
  try {
    await connectDB();
    return await Message.countDocuments({ read: false, archived: false });
  } catch {
    return 0;
  }
}

export async function loadSwitches(): Promise<SwitchesDraft> {
  await ready();
  const s = await Settings.findOne(
    { key: 'site' },
    { analyticsEnabled: 1, showNowPlaying: 1 }
  ).lean();
  return {
    analyticsEnabled: s?.analyticsEnabled ?? true,
    showNowPlaying: s?.showNowPlaying ?? true,
  };
}

/** The uploaded resume's details (not its bytes), or null. */
export async function loadResume(): Promise<ResumeInfo> {
  await ready();
  const f = await StoredFile.findOne({ key: 'resume' }, { data: 0 }).lean();
  return f ? { name: f.name, size: f.size, uploadedAt: new Date(f.updatedAt).toISOString() } : null;
}
