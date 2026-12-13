import { beforeAll, describe, expect, it } from 'vitest';
import { seal, unseal } from '@/lib/spotify/seal';

describe('seal / unseal (Spotify token encryption)', () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = 'test-secret-for-unit-tests-only';
  });

  it('round-trips and never stores the plain value', () => {
    const sealed = seal('refresh-token-123');
    expect(sealed).not.toContain('refresh-token-123');
    expect(unseal(sealed)).toBe('refresh-token-123');
    expect(seal('same')).not.toBe(seal('same')); // fresh IV every time
  });

  it('returns null when tampered with or sealed under another secret', () => {
    const sealed = seal('x');
    const [iv, tag, body] = sealed.split('.');
    expect(unseal(`${iv}.${tag}.${body.slice(0, -2)}AA`)).toBeNull();
    process.env.AUTH_SECRET = 'a-different-secret';
    expect(unseal(sealed)).toBeNull();
  });
});
