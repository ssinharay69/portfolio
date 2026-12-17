import { describe, expect, it } from 'vitest';
import { sortJobs } from '@/lib/jobOrder';

describe('sortJobs', () => {
  it('puts current jobs first, then past jobs by end date', () => {
    const jobs = [
      { id: 'tdg', start: '2023-12', end: '2024-05', current: false },
      { id: 'kreeti', start: '2023-02', end: null, current: true },
      { id: 'old', start: '2021-01', end: '2022-06', current: false },
      { id: 'hashedin', start: '2024-07', end: null, current: true },
    ];
    expect(sortJobs(jobs).map((j) => j.id)).toEqual(['hashedin', 'kreeti', 'tdg', 'old']);
  });

  it('breaks end-date ties by the later start', () => {
    const jobs = [
      { id: 'a', start: '2020-01', end: '2022-01' },
      { id: 'b', start: '2021-01', end: '2022-01' },
    ];
    expect(sortJobs(jobs).map((j) => j.id)).toEqual(['b', 'a']);
  });
});
