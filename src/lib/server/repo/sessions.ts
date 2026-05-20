import type { DB } from '../db';
import { nowSeconds, first, run } from '../db';

export interface SessionRow {
  id: string;
  user_id: string;
  expires_at: number;
}

const SESSION_TTL = 60 * 60 * 24 * 7; // 7 days
const REFRESH_BELOW = 60 * 60 * 24 * 3; // refresh when < 3 days remain

export async function createSession(db: DB, userId: string, id: string): Promise<SessionRow> {
  const expires = nowSeconds() + SESSION_TTL;
  await run(
    db
      .prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`)
      .bind(id, userId, expires)
  );
  return { id, user_id: userId, expires_at: expires };
}

export async function getSession(db: DB, id: string): Promise<SessionRow | null> {
  const now = nowSeconds();
  return first<SessionRow>(
    db
      .prepare(`SELECT * FROM sessions WHERE id = ? AND expires_at > ? LIMIT 1`)
      .bind(id, now)
  );
}

export async function extendIfNeeded(db: DB, session: SessionRow): Promise<SessionRow> {
  const remaining = session.expires_at - nowSeconds();
  if (remaining >= REFRESH_BELOW) return session;
  const expires = nowSeconds() + SESSION_TTL;
  await run(
    db.prepare(`UPDATE sessions SET expires_at = ? WHERE id = ?`).bind(expires, session.id)
  );
  return { ...session, expires_at: expires };
}

export async function destroySession(db: DB, id: string): Promise<void> {
  await run(db.prepare(`DELETE FROM sessions WHERE id = ?`).bind(id));
}

export { SESSION_TTL, REFRESH_BELOW };
