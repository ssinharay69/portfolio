import { describe, expect, it } from 'vitest';
import { parseSkills } from '@/lib/resume/skills';

describe('parseSkills', () => {
  it('reads labelled lines under a Skills heading until the next heading', () => {
    const text = `Summary\nI build things.\nTECHNICAL SKILLS\nFrontend: React, TypeScript, Next.js\n• Tools: Git, Figma;\nVite\nEXPERIENCE\nAcme: Dev, React`;
    expect(parseSkills(text)).toEqual([
      { group: 'frontend', items: ['React', 'TypeScript', 'Next.js'] },
      { group: 'tools', items: ['Git', 'Figma', 'Vite'] },
    ]);
  });

  it('returns nothing when there is no skills heading', () => {
    expect(parseSkills('Experience\nAcme')).toEqual([]);
  });
});
