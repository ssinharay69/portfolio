import { clean, splitItems } from './skills';

/** Experience and Projects from the resume's fixed layout. Plain text rules, no AI. */
export type ParsedJob = {
  company: string;
  title: string;
  start: string; // YYYY-MM
  end: string; // YYYY-MM, '' while current
  current: boolean;
  highlights: string[];
  tech: string;
};
export type ParsedProject = { name: string; stack: string; description: string; hasLive: boolean };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const toMonth = (m: string, y: string) => `${y}-${String(MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1).padStart(2, '0')}`;
const DATE = '([A-Za-z]{3,9})\\s+(\\d{4})';
const JOB = new RegExp(`^(.+?)\\s+[-–—]\\s+(.+?)\\s*\\|\\s*(.+?)\\s+${DATE}\\s*[–—-]\\s*(?:(Present|Current)|${DATE})$`, 'i');
const HEAD = /^[^\w]*(work\s+experience|professional\s+experience|experience|projects?|education|achievements?.*|certifications?|technical\s+skills|skills)[^\w]*$/i;

const lines = (text: string) => text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

function section(all: string[], name: RegExp): string[] {
  const start = all.findIndex((l) => name.test(l));
  if (start < 0) return [];
  const rest = all.slice(start + 1);
  const end = rest.findIndex((l) => HEAD.test(l));
  return end < 0 ? rest : rest.slice(0, end);
}

/** Longest whole-word prefix that fits, ending with an ellipsis, so the form's length rule passes. */
export function fit(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2))}…`;
}

export function parseExperience(text: string): ParsedJob[] {
  const body = section(lines(text), /^(work|professional)?\s*experience$/i);
  const jobs: ParsedJob[] = [];
  let mode: 'none' | 'bullet' | 'tech' = 'none';
  let bullets: string[] = [];
  let tech = '';
  const finish = () => {
    const j = jobs[jobs.length - 1];
    if (!j) return;
    j.highlights = bullets.map((b) => fit(b, 220));
    j.tech = fit(splitItems(tech).join(', '), 300);
    bullets = [];
    tech = '';
  };
  for (const line of body) {
    const m = JOB.exec(line);
    if (m) {
      finish();
      const current = Boolean(m[6]);
      jobs.push({
        company: m[1].trim(),
        title: m[2].trim(),
        start: toMonth(m[4], m[5]),
        end: current ? '' : toMonth(m[7], m[8]),
        current,
        highlights: [],
        tech: '',
      });
      mode = 'none';
    } else if (!jobs.length) {
      continue;
    } else if (/^technologies\s*:/i.test(line)) {
      tech = line.replace(/^technologies\s*:/i, '');
      mode = 'tech';
    } else if (/^[•●▪◦·\-–*]\s*/.test(line)) {
      bullets.push(clean(line));
      mode = 'bullet';
    } else if (mode === 'bullet') {
      bullets[bullets.length - 1] += ` ${line}`;
    } else if (mode === 'tech') {
      tech += ` ${line}`;
    }
  }
  finish();
  return jobs;
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export function parseProjects(text: string): ParsedProject[] {
  const body = section(lines(text), /^projects?$/i);
  const rows: string[] = [];
  for (const line of body) {
    if (/^[•●▪◦·\-–*]\s*/.test(line) || rows.length === 0) rows.push(clean(line));
    else rows[rows.length - 1] += ` ${line}`;
  }
  const out: ParsedProject[] = [];
  for (const r of rows) {
    const m = /^(.+?)\s*(?:\(([^)]*)\))?\s*((?:Live Demo|Demo|Live)\b)?\s+[–—-]\s+(.+)$/.exec(r);
    if (!m) continue;
    const name = slug(m[1].replace(/\b(Live Demo|Demo)\b/gi, ''));
    if (!name) continue;
    out.push({ name, stack: fit((m[2] ?? '').trim(), 40), description: fit(m[4].trim(), 600), hasLive: Boolean(m[3]) });
  }
  return out;
}
