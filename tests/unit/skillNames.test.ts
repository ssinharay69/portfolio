import { describe, expect, it } from 'vitest';
import { mergeNames, prettyTag, rankTags, searchNames } from '@/lib/admin/skill-names';

describe('prettyTag (Stack Overflow tag → CV spelling)', () => {
  it('uses the known spelling for awkward tags', () => {
    expect(prettyTag('reactjs')).toBe('React');
    expect(prettyTag('node.js')).toBe('Node.js');
    expect(prettyTag('c#')).toBe('C#');
    expect(prettyTag('typescript')).toBe('TypeScript');
  });

  it('title-cases other tags word by word and upper-cases acronyms', () => {
    expect(prettyTag('web-components')).toBe('Web Components');
    expect(prettyTag('css-grid')).toBe('CSS Grid');
    expect(prettyTag('REDUX')).toBe('Redux');
  });
});

describe('rankTags', () => {
  it('puts prefix matches first and keeps popularity order inside each group', () => {
    const api = ['reactjs', 'multithreading', 'react-native', 'foreach', 'react-hooks'];
    expect(rankTags(api, 'rea')).toEqual(['reactjs', 'react-native', 'react-hooks', 'multithreading', 'foreach']);
  });

  it('drops version tags when the plain tag is present, but keeps html5-style names', () => {
    expect(rankTags(['next.js', 'next.js13', 'next.js14', 'next-auth'], 'next')).toEqual(['next.js', 'next-auth']);
    expect(rankTags(['tailwind-css', 'tailwind-css-4'], 'tail')).toEqual(['tailwind-css']);
    expect(rankTags(['html', 'html5'], 'htm')).toEqual(['html', 'html5']);
  });
});

describe('shared skill names', () => {
  it('asks the tag list with hyphens where people type spaces', () => {
    expect(rankTags(['css', 'tailwind-css'], 'tailwind css')).toEqual(['tailwind-css', 'css']);
  });

  it('keeps one spelling per skill: yours first, then the known one', () => {
    expect(mergeNames(['ag-Grid'], ['AG-GRID', 'javascript', 'JavaScript', 'dnd-kit'])).toEqual(['ag-Grid', 'JavaScript', 'dnd-kit']);
  });

  it('finds names by any part, prefix matches first', () => {
    expect(searchNames(['Ant Design', 'Design Systems', 'React'], 'des')).toEqual(['Design Systems', 'Ant Design']);
  });
});
