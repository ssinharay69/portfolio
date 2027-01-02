import { describe, expect, it } from 'vitest';
import { cleanTag, tokenizeStored } from '@/app/(site)/_site/text';

describe('cleanTag (?ref= link tags)', () => {
  it('lowercases and turns odd characters into dashes', () => {
    expect(cleanTag('LinkedIn App')).toBe('linkedin-app');
    expect(cleanTag('  resume ')).toBe('resume');
    expect(cleanTag('news_letter.v2')).toBe('news_letter.v2');
    expect(cleanTag('<script>')).toBe('-script-');
  });

  it('caps the length at 40 and returns null when empty', () => {
    expect(cleanTag('a'.repeat(60))).toHaveLength(40);
    expect(cleanTag('   ')).toBeNull();
    expect(cleanTag('')).toBeNull();
  });
});

describe('tokenizeStored (terminal command output)', () => {
  it('keeps plain text as one token', () => {
    expect(tokenizeStored('hello there')).toEqual([{ type: 'text', text: 'hello there' }]);
    expect(tokenizeStored('')).toEqual([]);
  });

  it('turns [text](url) into links and `x` into code', () => {
    expect(tokenizeStored('see [github](https://github.com/x) or run `help`.')).toEqual([
      { type: 'text', text: 'see ' },
      { type: 'link', text: 'github', href: 'https://github.com/x' },
      { type: 'text', text: ' or run ' },
      { type: 'code', text: 'help' },
      { type: 'text', text: '.' },
    ]);
  });

  it('allows mailto and site paths', () => {
    expect(tokenizeStored('[mail](mailto:a@b.co)')[0]).toEqual({ type: 'link', text: 'mail', href: 'mailto:a@b.co' });
    expect(tokenizeStored('[cv](/resume.pdf)')[0]).toEqual({ type: 'link', text: 'cv', href: '/resume.pdf' });
  });

  it('never makes a link from other schemes', () => {
    expect(tokenizeStored('[click](javascript:alert(1))')).toEqual([
      { type: 'text', text: 'click' },
      { type: 'text', text: ')' },
    ]);
    expect(tokenizeStored('[x](data:text/html,hi)')).toEqual([{ type: 'text', text: 'x' }]);
  });
});
