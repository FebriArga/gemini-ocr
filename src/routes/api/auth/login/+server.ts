import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { dev } from '$app/environment';
import { z } from 'zod';
import { errorResponse } from '$lib/server/api/errors';
import { checkRateLimit, clientIp } from '$lib/server/api/rateLimit';
import { getDb } from '$lib/server/db';
import { getUserByEmail } from '$lib/server/repo/users';
import { verifyPassword } from '$lib/server/auth/password';
import { createSessionForUser } from '$lib/server/auth/session';

const Body = z.object({
  email: z.string().email().transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1)
});

export const POST: RequestHandler = async ({ request, cookies, platform }) => {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse('validation', 'Body must be JSON');
  }
  const parsed = Body.safeParse(payload);
  if (!parsed.success) {
    return errorResponse('validation', 'Invalid login payload', { issues: parsed.error.issues });
  }

  const db = getDb(platform);

  const limit = await checkRateLimit({
    db,
    key: `login:${clientIp(request.headers)}`,
    limit: 5,
    windowSeconds: 60
  });
  if (!limit.allowed) {
    return errorResponse('rate_limited', 'Too many login attempts');
  }

  const user = await getUserByEmail(db, parsed.data.email);
  if (!user) return errorResponse('unauthenticated', 'Invalid credentials');

  const ok = await verifyPassword(parsed.data.password, user.password_hash);
  if (!ok) return errorResponse('unauthenticated', 'Invalid credentials');

  await createSessionForUser(db, user.id, cookies, dev);
  return json({ user: { id: user.id, email: user.email } });
};
