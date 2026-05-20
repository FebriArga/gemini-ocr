import type { PageServerLoad } from './$types';
import { requireAuthPage } from '$lib/server/auth/guard';
import { getDb } from '$lib/server/db';
import { listDocuments, type DocumentStatus } from '$lib/server/repo/documents';

const DOC_STATUSES: DocumentStatus[] = [
  'processing',
  'extracted',
  'reviewed',
  'needs_attention',
  'failed'
];

function toUnixDay(date: string, end: boolean): number {
  return Math.floor(Date.parse(date + (end ? 'T23:59:59Z' : 'T00:00:00Z')) / 1000);
}

export const load: PageServerLoad = async (event) => {
  const user = requireAuthPage(event);
  const url = event.url;
  const db = getDb(event.platform);

  const from = url.searchParams.get('from') ?? undefined;
  const to = url.searchParams.get('to') ?? undefined;
  const vendor = url.searchParams.get('vendor') ?? undefined;
  const q = url.searchParams.get('q') ?? undefined;
  const statusParam = url.searchParams.get('status');
  const statuses = statusParam
    ? (statusParam.split(',').filter((s) => DOC_STATUSES.includes(s as DocumentStatus)) as DocumentStatus[])
    : undefined;

  const out = await listDocuments(db, {
    userId: user.id,
    from: from ? toUnixDay(from, false) : undefined,
    to: to ? toUnixDay(to, true) : undefined,
    vendor,
    statuses,
    q
  });

  return { ...out, filters: { from, to, vendor, q, status: statusParam ?? '' } };
};
