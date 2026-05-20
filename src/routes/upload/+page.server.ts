import type { PageServerLoad } from './$types';
import { requireAuthPage } from '$lib/server/auth/guard';

export const load: PageServerLoad = (event) => {
  requireAuthPage(event);
  return {};
};
