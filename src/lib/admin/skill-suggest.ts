import 'server-only';
import { prettyTag, rankTags, tagQuery } from './skill-names';

/**
 * Skill suggestions for the admin's skill fields, from Stack Overflow's tag list
 * (public API, no key needed; the tags are what developers actually write, ranked by use).
 * Results are cached by the platform for a day, so a repeated search costs nothing.
 * `STACKEXCHANGE_KEY` is optional: it only raises the daily request quota (it is not a secret).
 */
export type SkillSuggestions = { ok: boolean; items: string[] };

const LIMIT = 10;
const FETCH = 30; // the API matches anywhere in the name, so ask for more and put prefix matches first

export async function suggestSkills(raw: string): Promise<SkillSuggestions> {
  const q = raw.trim().slice(0, 40);
  if (!q) return { ok: true, items: [] };
  const url = new URL('https://api.stackexchange.com/2.3/tags');
  url.search = new URLSearchParams({
    inname: tagQuery(q),
    site: 'stackoverflow',
    order: 'desc',
    sort: 'popular',
    pagesize: String(FETCH),
    ...(process.env.STACKEXCHANGE_KEY ? { key: process.env.STACKEXCHANGE_KEY } : {}),
  }).toString();
  try {
    const res = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { ok: false, items: [] };
    const body = (await res.json()) as { items?: { name?: unknown }[] };
    const tags = (body.items ?? []).flatMap((t) => (typeof t.name === 'string' ? [t.name] : []));
    const seen = new Set<string>();
    const items: string[] = [];
    for (const tag of rankTags(tags, q)) {
      const name = prettyTag(tag);
      if (!seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        items.push(name);
      }
      if (items.length === LIMIT) break;
    }
    return { ok: true, items };
  } catch {
    return { ok: false, items: [] };
  }
}
