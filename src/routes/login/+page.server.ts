import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { dev } from '$app/environment';
import { getDb } from '$lib/server/db';
import { getUserByEmail } from '$lib/server/repo/users';
import { verifyPassword } from '$lib/server/auth/password';
import { createSessionForUser } from '$lib/server/auth/session';
import { safeNext } from '$lib/server/auth/guard';
import { checkRateLimit, clientIp } from '$lib/server/api/rateLimit';

export const load: PageServerLoad = ({ locals, url }) => {
  if (locals.user) {
    throw redirect(303, safeNext(url.searchParams.get('next')));
  }
  return {};
};

export const actions: Actions = {
  default: async ({ request, cookies, platform, url }) => {
    const data = await request.formData();
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const password = String(data.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { error: 'missing_fields', email });
    }

    const db = getDb(platform);

    const limit = await checkRateLimit({
      db,
      key: `login:${clientIp(request.headers)}`,
      limit: 5,
      windowSeconds: 60
    });
    if (!limit.allowed) {
      return fail(429, { error: 'rate_limited', email });
    }

    const user = await getUserByEmail(db, email);
    if (!user) {
      return fail(401, { error: 'invalid_credentials', email });
    }
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return fail(401, { error: 'invalid_credentials', email });
    }

    await createSessionForUser(db, user.id, cookies, dev);
    throw redirect(303, safeNext(url.searchParams.get('next')));
  }
};
