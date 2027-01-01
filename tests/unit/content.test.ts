import { describe, expect, it } from 'vitest';
import { contentProblems, minimalContent, readContent, toRows } from '../../scripts/content';

const content = readContent('scripts/content/example.json');

describe('site content file (example.json)', () => {
  it('passes the same rules as the admin forms', () => {
    expect(contentProblems(content)).toEqual([]);
  });

  it('reports a bad row with its place in the file', () => {
    const bad = { ...content, projects: [{ ...content.projects[0], name: 'Not Valid' }] };
    expect(contentProblems(bad)).toEqual([expect.stringContaining('projects: projects.0.name')]);
  });

  it('keeps only name, email and built-in commands for --minimal', () => {
    const rows = toRows(minimalContent(content));
    expect(rows.settings).toEqual([{ key: 'site', name: content.settings.name, email: content.settings.email }]);
    expect(rows.commands.map((c) => c.name)).toEqual(['help', 'email', 'resume', 'skills', 'message', 'clear']);
    expect([...rows.results, ...rows.experience, ...rows.skills, ...rows.education, ...rows.projects]).toEqual([]);
  });
});
