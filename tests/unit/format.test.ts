import { describe, expect, it } from 'vitest';
import { bareUrl, isoDay, jobDates, mailto } from '@/app/(site)/_site/format';

describe('format helpers', () => {
  it('jobDates shows "now" for a current job or a missing end', () => {
    expect(jobDates('2024-07', null, true)).toBe('2024-07 – now');
    expect(jobDates('2024-07', '2025-01', true)).toBe('2024-07 – now');
    expect(jobDates('2021-01', null, false)).toBe('2021-01 – now');
    expect(jobDates('2021-01', '2023-06', false)).toBe('2021-01 – 2023-06');
  });

  it('isoDay keeps the date part', () => {
    expect(isoDay('2026-12-08T20:44:10.730Z')).toBe('2026-12-08');
  });

  it('mailto encodes the subject', () => {
    expect(mailto('a@b.co')).toBe('mailto:a@b.co');
    expect(mailto('a@b.co', 'Hire me & more')).toBe('mailto:a@b.co?subject=Hire%20me%20%26%20more');
  });

  it('bareUrl drops the scheme, www and trailing slash', () => {
    expect(bareUrl('https://www.linkedin.com/in/x/')).toBe('linkedin.com/in/x');
    expect(bareUrl('http://github.com/x')).toBe('github.com/x');
  });
});
