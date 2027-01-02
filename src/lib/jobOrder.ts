/**
 * HISTORY order: current jobs first (latest start on top), then past jobs by
 * end date, newest first; ties go to the later start. Months are "YYYY-MM",
 * so plain string comparison sorts them. A job with no dates yet (a fresh
 * draft) sorts as newest so it stays where the admin is editing it.
 */
type Dated = { start: string; end?: string | null; current?: boolean };

const LATEST = '9999-99';
const ended = (j: Dated) => (j.current ? LATEST : j.end || LATEST);

export function byJobDate(a: Dated, b: Dated): number {
  if (!!a.current !== !!b.current) return a.current ? -1 : 1;
  return (
    ended(b).localeCompare(ended(a)) || (b.start || LATEST).localeCompare(a.start || LATEST)
  );
}

export const sortJobs = <T extends Dated>(jobs: readonly T[]): T[] => [...jobs].sort(byJobDate);
