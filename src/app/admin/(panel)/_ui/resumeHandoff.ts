import type { importFromResume } from '@/lib/admin/actions';

type Parsed = Extract<Awaited<ReturnType<typeof importFromResume>>, { ok: true }>;
type Part = 'skills' | 'jobs' | 'projects';
const KEY = 'resume-import';

/** Settings reads the resume once; Skills, Experience and Projects each pick up their part as a draft when opened. */
export function stashImport(r: Parsed) {
  sessionStorage.setItem(KEY, JSON.stringify({ skills: r.skills, jobs: r.jobs, projects: r.projects }));
}

/** Returns this screen's part (once) and leaves the other parts for their own screens. */
export function takeImport<P extends Part>(part: P): Parsed[P] | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Partial<Record<Part, unknown>>;
    const mine = all[part];
    delete all[part];
    if (Object.keys(all).length) sessionStorage.setItem(KEY, JSON.stringify(all));
    else sessionStorage.removeItem(KEY);
    return (mine as Parsed[P]) ?? null;
  } catch {
    return null;
  }
}
