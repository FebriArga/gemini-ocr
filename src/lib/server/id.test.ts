import { describe, it, expect } from 'vitest';
import { ulid } from './id';

describe('ulid', () => {
  it('produces 26 Crockford base32 chars', () => {
    const id = ulid();
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });
  it('is monotonically lexicographic on timestamp', async () => {
    const a = ulid();
    await new Promise((r) => setTimeout(r, 5));
    const b = ulid();
    expect(a < b).toBe(true);
  });
  it('produces unique values', () => {
    const set = new Set<string>();
    for (let i = 0; i < 1000; i++) set.add(ulid());
    expect(set.size).toBe(1000);
  });
});
