/** Small pure helpers shared by client components, kept apart so they can be unit tested. */

/** "LinkedIn App" → "linkedin-app": what a ?ref= / ?utm_source= value is stored as. null if nothing is left. */
export function cleanTag(raw: string): string | null {
  const tag = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .slice(0, 40);
  return tag || null;
}

export type StoredToken =
  | { type: 'text'; text: string }
  | { type: 'link'; text: string; href: string }
  | { type: 'code'; text: string };

/**
 * One line of a terminal command's stored output: [text](url) → link, `x` → code, the rest text.
 * Only http(s):, mailto: and site-relative links become links; anything else stays plain text,
 * so a stored "javascript:" URL can never run.
 */
export function tokenizeStored(row: string): StoredToken[] {
  const out: StoredToken[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`/g;
  let last = 0;
  for (let m = re.exec(row); m; m = re.exec(row)) {
    if (m.index > last) out.push({ type: 'text', text: row.slice(last, m.index) });
    if (m[1] !== undefined) {
      const href = m[2];
      out.push(
        /^(https?:|mailto:|\/)/.test(href)
          ? { type: 'link', text: m[1], href }
          : { type: 'text', text: m[1] }
      );
    } else {
      out.push({ type: 'code', text: m[3] });
    }
    last = re.lastIndex;
  }
  if (last < row.length) out.push({ type: 'text', text: row.slice(last) });
  return out;
}
