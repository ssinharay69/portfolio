/** "2024-07" + null + current → "2024-07 – now" */
export function jobDates(start: string, end: string | null, current: boolean) {
  return `${start} – ${current || !end ? 'now' : end}`;
}

/** "2026-12-08T20:44:10.730Z" → "2026-12-08" */
export const isoDay = (iso: string) => iso.slice(0, 10);

export const mailto = (email: string, subject?: string) =>
  `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;

/** "https://www.linkedin.com/in/x" → "linkedin.com/in/x" */
export const bareUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
