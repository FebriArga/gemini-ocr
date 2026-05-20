import type { Cookies } from '@sveltejs/kit';
import type { DB } from '../db';
import {
  createSession as createSessionRow,
  destroySession,
  extendIfNeeded,
  getSession,
  type SessionRow,
  SESSION_TTL
} from '../repo/sessions';

export const SESSION_COOKIE = 'sid';

function randomSessionId(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createSessionForUser(
  db: DB,
  userId: string,
  cookies: Cookies,
  dev: boolean
): Promise<SessionRow> {
  const id = randomSessionId();
  const session = await createSessionRow(db, userId, id);
  cookies.set(SESSION_COOKIE, id, {
    path: '/',
    httpOnly: true,
    secure: !dev,
    sameSite: 'lax',
    maxAge: SESSION_TTL
  });
  return session;
}

export async function readSessionFromCookies(
  db: DB,
  cookies: Cookies
): Promise<SessionRow | null> {
  const sid = cookies.get(SESSION_COOKIE);
  if (!sid) return null;
  const session = await getSession(db, sid);
  if (!session) return null;
  return extendIfNeeded(db, session);
}

export async function clearSession(db: DB, cookies: Cookies): Promise<void> {
  const sid = cookies.get(SESSION_COOKIE);
  if (sid) await destroySession(db, sid);
  cookies.delete(SESSION_COOKIE, { path: '/' });
}
