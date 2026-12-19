import { describe, expect, it } from 'vitest';
import { parseExperience, parseProjects } from '@/lib/resume/parse';
import { parseSkills } from '@/lib/resume/skills';

const TEXT = `Jane Doe
Technical Skills
• Expertise: React, Testing (Jest, Vitest), CSS3/SASS
• Tools: Vite, Git
• Misc: Styled
Component,Tailwind
Work Experience
Acme Corp - Software Engineer I | Pune, Maharashtra July 2024 – Present
• Built a thing that was fast and
reliable for users.
• Shipped another thing.
Technologies: React (v18, v15), TypeScript,
Jest
Old Co. - Trainee | Kolkata, West Bengal February 2023 - November 2023
• Wrote Rails apps.
Projects
• Weeb-World (Anime Social SPA) Live Demo – Built a React app.
• React Gallery Live Demo – Fast gallery.
Education
B.Tech`;

describe('resume parser', () => {
  it('keeps bracketed lists together in skills', () => {
    expect(parseSkills(TEXT)[0].items).toEqual(['React', 'Testing (Jest, Vitest)', 'CSS3/SASS']);
    expect(parseSkills(TEXT)[2].items).toEqual(['Styled Component', 'Tailwind']);
  });
  it('reads jobs, dates, bullets and tech', () => {
    const jobs = parseExperience(TEXT);
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({ company: 'Acme Corp', title: 'Software Engineer I', start: '2024-07', end: '', current: true });
    expect(jobs[0].highlights).toEqual(['Built a thing that was fast and reliable for users.', 'Shipped another thing.']);
    expect(jobs[0].tech).toBe('React (v18, v15), TypeScript, Jest');
    expect(jobs[1]).toMatchObject({ start: '2023-02', end: '2023-11', current: false });
  });
  it('reads jobs whose company and title are split by an en dash, with short months', () => {
    const jobs = parseExperience(`Work Experience
KPIT (Trueview Pvt.) – Sr. Software Engineer | Pune, Maharashtra Dec 2025 – Present
• Owned an integration.
HashedIn by Deloitte – Software Engineer I | Pune, Maharashtra July 2024 – Dec 2025
• Migrated an app.
Education`);
    expect(jobs.map((j) => [j.company, j.title, j.start, j.end])).toEqual([
      ['KPIT (Trueview Pvt.)', 'Sr. Software Engineer', '2025-12', ''],
      ['HashedIn by Deloitte', 'Software Engineer I', '2024-07', '2025-12'],
    ]);
  });
  it('reads projects', () => {
    expect(parseProjects(TEXT)).toEqual([
      { name: 'weeb-world', stack: 'Anime Social SPA', description: 'Built a React app.', hasLive: true },
      { name: 'react-gallery', stack: '', description: 'Fast gallery.', hasLive: true },
    ]);
  });
});
