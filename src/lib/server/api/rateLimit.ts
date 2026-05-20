import type { DB } from '../db';
import { nowSeconds } from '../db';

/**
 * Minimal D1-backed fixed-window rate limiter.
 * Increments a counter keyed by (key, current window start) and returns
 * whether the request is within the allowed budget.
 */
export interface RateLimitArgs {
  db: DB;
  key: string;
  limit: number;
  windowSeconds: number;
}

export async function checkRateLimit({
  db,
  key,
  limit,
  windowSeconds
}: RateLimitArgs): Promise<{ allowed: boolean; remaining: number }> {
  const windowStart = Math.floor(nowSeconds() / windowSeconds) * windowSeconds;
  await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT(key, window_start) DO UPDATE SET count = count + 1`
    )
    .bind(key, windowStart)
    .run();
  const row = await db
    .prepare(`SELECT count FROM rate_limits WHERE key = ? AND window_start = ?`)
    .bind(key, windowStart)
    .first<{ count: number }>();
  const count = row?.count ?? 1;
  return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
}

/** Try to extract the client IP from Cloudflare headers. */
export function clientIp(headers: Headers): string {
  return (
    headers.get('cf-connecting-ip') ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}
