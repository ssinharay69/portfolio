import { describe, expect, it } from 'vitest';
import { commandsSchema, jobSchema, profileSchema, projectSchema } from '@/lib/admin/schemas';
import { messageInputSchema } from '@/lib/messages/schema';

const errors = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]));

describe('messageInputSchema (contact terminal)', () => {
  const ok = { name: 'Asha', email: 'asha@example.com', about: 'hire', text: 'Hello, are you open to a role?' };

  it('accepts a normal message and trims it', () => {
    const r = messageInputSchema.parse({ ...ok, name: '  Asha  ' });
    expect(r.name).toBe('Asha');
    expect(r.website).toBe('');
  });

  it('rejects a bad email, an unknown topic and a too-short message', () => {
    const r = messageInputSchema.safeParse({ ...ok, email: 'nope', about: 'spam', text: 'hi' });
    expect(Object.keys(errors(r)).sort()).toEqual(['about', 'email', 'text']);
  });

  it('keeps the subject optional and on one line', () => {
    expect(messageInputSchema.parse(ok).subject).toBe('');
    expect(messageInputSchema.parse({ ...ok, subject: ' Role at\nAcme \r\n ' }).subject).toBe('Role at Acme');
    expect(errors(messageInputSchema.safeParse({ ...ok, subject: 'x'.repeat(101) }))).toHaveProperty('subject');
  });
});

describe('projectSchema (admin → Projects)', () => {
  const project = { name: 'devfolio', kind: 'side', stack: '', description: '', tech: '', liveUrl: '', codeUrl: '', private: false, featured: false, archived: false };

  it('takes a known status or none, and nothing else', () => {
    for (const status of ['', 'starting', 'in progress', 'done']) expect(projectSchema.safeParse({ ...project, status }).success).toBe(true);
    expect(errors(projectSchema.safeParse({ ...project, status: 'paused' }))).toHaveProperty('status');
  });

  it('keeps the hover summary to one line of 100 characters, empty by default', () => {
    expect(projectSchema.parse({ ...project, status: '' }).summary).toBe('');
    expect(errors(projectSchema.safeParse({ ...project, status: '', summary: 'x'.repeat(101) }))).toHaveProperty('summary');
  });
});

describe('jobSchema (admin → Experience)', () => {
  const job = {
    company: 'Acme',
    roles: [{ title: 'Engineer', start: '' }],
    start: '2022-01',
    end: '2023-06',
    current: false,
    commits: [{ prefix: 'feat', message: 'shipped things' }],
    highlights: [],
    tech: 'React',
  };

  it('accepts a finished job', () => {
    expect(jobSchema.safeParse(job).success).toBe(true);
  });

  it('needs an end month unless the job is current', () => {
    expect(errors(jobSchema.safeParse({ ...job, end: '' }))).toHaveProperty('end');
    expect(jobSchema.safeParse({ ...job, end: '', current: true }).success).toBe(true);
  });

  it('rejects an end before the start', () => {
    expect(errors(jobSchema.safeParse({ ...job, end: '2021-12' })).end).toBe('End must be after the start');
  });

  it('only allows the known commit prefixes', () => {
    const r = jobSchema.safeParse({ ...job, commits: [{ prefix: 'chore', message: 'x' }] });
    expect(errors(r)).toHaveProperty('commits.0.prefix');
  });

  it('checks that promotions fall inside the job, newest first', () => {
    const promoted = { ...job, roles: [{ title: 'Senior', start: '2021-05' }, { title: 'Engineer', start: '' }] };
    expect(errors(jobSchema.safeParse(promoted))['roles.0.start']).toBe('From: before the job started');
    const fine = { ...job, roles: [{ title: 'Senior', start: '2023-01' }, { title: 'Engineer', start: '' }] };
    expect(jobSchema.safeParse(fine).success).toBe(true);
  });
});

describe('profileSchema and commandsSchema', () => {
  it('requires full https links for socials', () => {
    const base = {
      name: 'A', heroLine: '', email: 'a@b.co', hireSubject: 'h', freelanceSubject: 'f',
      brand: 'Devfolio', place: null, location: '', footerLine: '', timeZone: '', seoTitle: '', seoDescription: '',
    };
    expect(profileSchema.safeParse({ ...base, socials: [{ label: 'GH', url: 'https://github.com/a' }] }).success).toBe(true);
    expect(errors(profileSchema.safeParse({ ...base, socials: [{ label: 'GH', url: 'github.com/a' }] }))).toHaveProperty('socials.0.url');
  });

  it('accepts known time zones and empty, rejects others', () => {
    const base = {
      name: 'A', heroLine: '', email: 'a@b.co', hireSubject: 'h', freelanceSubject: 'f', socials: [],
      brand: 'Devfolio', place: null, location: '', footerLine: '', seoTitle: '', seoDescription: '',
    };
    expect(profileSchema.safeParse({ ...base, timeZone: 'Asia/Kolkata' }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, timeZone: '' }).success).toBe(true);
    expect(errors(profileSchema.safeParse({ ...base, timeZone: 'Pune' }))).toHaveProperty('timeZone');
  });

  it('rejects duplicate names and custom commands named like built-ins', () => {
    const cmd = (name: string, builtIn = false) => ({ name, help: '', output: '', builtIn, showButton: false, hidden: false });
    const r = commandsSchema.safeParse({ commands: [cmd('about'), cmd('about'), cmd('help')] });
    expect(errors(r)).toEqual({
      'commands.1.name': 'Another command already has this name',
      'commands.2.name': 'That name belongs to a built-in command',
    });
  });
});

describe('formatPlace', () => {
  it('builds the status-bar text with the hemisphere', async () => {
    const { formatPlace } = await import('@/lib/admin/schemas');
    expect(formatPlace({ city: 'Pune', lat: 18.52, lon: 73.86 })).toBe('Pune 18.5°N');
    expect(formatPlace({ city: 'Sydney', lat: -33.87, lon: 151.21 })).toBe('Sydney 33.9°S');
  });
});
