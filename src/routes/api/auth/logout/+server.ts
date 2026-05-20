import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db';
import { clearSession } from '$lib/server/auth/session';

// POST-only — logout via GET is a CSRF smell.
export const POST: RequestHandler = async (event) => {
  const db = getDb(event.platform);
  await clearSession(db, event.cookies);
  throw redirect(303, '/login');
};
