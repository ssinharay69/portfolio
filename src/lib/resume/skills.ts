/**
 * Plain-text skills finder for a resume. No AI: it looks for a "Skills" heading, then reads
 * "Group: a, b, c" lines until the next heading. Lines without a label continue the last group.
 */
export type ParsedGroup = { group: string; items: string[] };

const SKILLS_HEAD = /^(technical\s+|key\s+|core\s+)?(skills?|technologies|tech\s+stack|tools)(\s*(&|and|\/)\s*(tools|technologies|skills))?:?$/i;
const OTHER_HEAD =
  /^(work\s+|professional\s+)?(experience|employment|education|projects?|summary|profile|objective|certifications?|achievements?|awards?|publications?|languages|interests|references|contact|about(\s+me)?)(\s+history)?:?$/i;

export const clean = (s: string) => s.replace(/^[\s•●▪◦·\-–*›>]+/, '').replace(/\s+/g, ' ').trim();

/** Splits on commas, semicolons, bullets, but not inside brackets: "Testing (Jest, Vitest)" stays one item. */
export function splitItems(s: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of s.split(/[,;|•●·](?![^(]*\))/)) {
    const t = clean(raw).replace(/\.$/, '');
    if (!t || t.length > 40 || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out;
}

export function parseSkills(text: string): ParsedGroup[] {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const start = lines.findIndex((l) => SKILLS_HEAD.test(l.replace(/^[^\w]+|[^\w:]+$/g, '')));
  if (start < 0) return [];
  const groups: ParsedGroup[] = [];
  let prev = '';
  for (const line of lines.slice(start + 1)) {
    if (OTHER_HEAD.test(line.replace(/^[^\w]+|[^\w:]+$/g, ''))) break;
    const before = prev;
    prev = line;
    const m = /^([^:,]{2,40}):\s*(.*)$/.exec(clean(line));
    if (m) {
      groups.push({ group: m[1].trim().toLowerCase(), items: splitItems(m[2]) });
    } else {
      const items = splitItems(line);
      const last = groups[groups.length - 1];
      if (last) {
        // a wrapped line continues the last item unless the previous line ended on a separator
        if (items.length && !/[,;|]\s*$/.test(before) && !/^[•●▪◦·\-–*]/.test(line)) {
          const first = clean(line.split(/[,;|•●·](?![^(]*\))/)[0]);
          last.items[last.items.length - 1] += ` ${first}`;
          items.shift();
        }
        last.items.push(...items.filter((i) => !last.items.some((x) => x.toLowerCase() === i.toLowerCase())));
      }
      else if (items.length) groups.push({ group: 'skills', items });
    }
  }
  return groups.filter((g) => g.items.length > 0).slice(0, 20).map((g) => ({ ...g, items: g.items.slice(0, 40) }));
}
