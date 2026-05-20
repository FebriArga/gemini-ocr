import { describe, it, expect } from 'vitest';
import { sniffMime } from './sniff';

describe('sniffMime', () => {
  it('detects JPEG', () => {
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe('image/jpeg');
  });
  it('detects PNG', () => {
    expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))).toBe(
      'image/png'
    );
  });
  it('detects PDF', () => {
    expect(sniffMime(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toBe(
      'application/pdf'
    );
  });
  it('returns null for empty buffer', () => {
    expect(sniffMime(new Uint8Array(0))).toBeNull();
  });
  it('returns null for unknown', () => {
    expect(sniffMime(new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f]))).toBeNull();
  });
});
