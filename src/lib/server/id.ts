/**
 * ULID generator using WebCrypto only.
 *
 * The `ulid` npm package eagerly evaluates `factory()` at module load,
 * which calls `detectPrng()` and throws under Cloudflare Workers because
 * it can't probe for Math.random fallback. We don't need the dependency —
 * 30 lines of code produces a spec-conformant ULID with crypto-grade randomness.
 *
 * ULID format: 26 chars Crockford base32 = 10 char timestamp (ms) + 16 char randomness.
 */

const ENCODING = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ENCODING_LEN = ENCODING.length;
const TIME_LEN = 10;
const RANDOM_LEN = 16;

function encodeTime(ms: number): string {
  let now = ms;
  let out = '';
  for (let i = TIME_LEN - 1; i >= 0; i--) {
    const mod = now % ENCODING_LEN;
    out = ENCODING[mod] + out;
    now = (now - mod) / ENCODING_LEN;
  }
  return out;
}

function encodeRandom(): string {
  const bytes = new Uint8Array(RANDOM_LEN);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < RANDOM_LEN; i++) {
    out += ENCODING[bytes[i] % ENCODING_LEN];
  }
  return out;
}

export function ulid(): string {
  return encodeTime(Date.now()) + encodeRandom();
}
