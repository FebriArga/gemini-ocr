import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAuthApi } from '$lib/server/auth/guard';

export const GET: RequestHandler = (event) => {
  const user = requireAuthApi(event);
  return json({ user });
};
