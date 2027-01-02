import 'server-only';
import { connection } from 'next/server';
import { connectDB } from '@/lib/db/connect';
import { Experience, OwnSkill, Project, Skill } from '@/lib/db/models';
import { splitList } from './schemas';
import { mergeNames, searchNames } from './skill-names';
import { suggestSkills, type SkillSuggestions } from './skill-suggest';

/** The skills you added by hand, A to Z. */
export async function loadOwnSkills(): Promise<string[]> {
  await connection(); // per request, never prerendered
  await connectDB();
  const rows = await OwnSkill.find().lean();
  return rows.map((r) => r.name).sort((a, b) => a.localeCompare(b));
}

/** Every skill name already known here: added by hand, or used in Skills, Experience or Projects. One spelling each. */
async function knownSkills(): Promise<string[]> {
  const [own, groups, jobs, projects] = await Promise.all([
    loadOwnSkills(),
    Skill.find({}, { items: 1 }).lean(),
    Experience.find({}, { tech: 1 }).lean(),
    Project.find({}, { tech: 1, stack: 1 }).lean(),
  ]);
  return mergeNames(own, [
    ...groups.flatMap((g) => g.items ?? []),
    ...jobs.flatMap((j) => j.tech ?? []),
    ...projects.flatMap((p) => [...(p.tech ?? []), ...splitList(p.stack ?? '')]),
  ]);
}

/** The one search behind every skill field: your own names first, then Stack Overflow's. */
export async function searchSkills(raw: string): Promise<SkillSuggestions> {
  const q = raw.trim().slice(0, 40);
  if (!q) return { ok: true, items: [] };
  await connectDB();
  const [known, online] = await Promise.all([knownSkills(), suggestSkills(q)]);
  const mine = searchNames(known, q);
  const spelled = new Map(known.map((k) => [k.toLowerCase(), k]));
  const items = mergeNames(mine, online.items.map((i) => spelled.get(i.toLowerCase()) ?? i));
  // what was typed in full always comes first ("React" before "React 18")
  const exact = items.findIndex((i) => i.toLowerCase() === q.toLowerCase());
  if (exact > 0) items.unshift(...items.splice(exact, 1));
  return { ok: online.ok, items };
}
