import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAuthApi } from '$lib/server/auth/guard';
import { getDb } from '$lib/server/db';
import { getBucket, getObject } from '$lib/server/r2';
import { getDocumentById } from '$lib/server/repo/documents';

export const GET: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const id = event.params.id;
  if (!id) throw error(404, 'not_found');

  const db = getDb(event.platform);
  const doc = await getDocumentById(db, id, user.id);
  if (!doc) throw error(404, 'not_found');

  const bucket = getBucket(event.platform);
  const obj = await getObject(bucket, doc.r2_key);
  if (!obj) throw error(404, 'not_found');

  // R2 ReadableStream is structurally compatible with the Fetch Response body,
  // but TS sees two distinct ReadableStream identities. Cast through unknown.
  return new Response(obj.body as unknown as ReadableStream, {
    headers: {
      'Content-Type': doc.mime,
      'Content-Length': String(doc.size_bytes),
      'Cache-Control': 'private, max-age=60',
      'Content-Disposition': `inline; filename="${encodeURIComponent(doc.original_filename)}"`
    }
  });
};
