import { error, redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

/** Safe redirect: only allow same-origin paths. */
function safeNext(next: string | null | undefined): string {
  if (!next) return '/documents';
  if (!next.startsWith('/') || next.startsWith('//')) return '/documents';
  return next;
}

export function requireAuthPage(event: RequestEvent): { id: string; email: string } {
  if (!event.locals.user) {
    const next = encodeURIComponent(event.url.pathname + event.url.search);
    throw redirect(303, `/login?next=${next}`);
  }
  return event.locals.user;
}

export function requireAuthApi(event: RequestEvent): { id: string; email: string } {
  if (!event.locals.user) {
    throw error(401, 'unauthenticated');
  }
  return event.locals.user;
}

export { safeNext };
