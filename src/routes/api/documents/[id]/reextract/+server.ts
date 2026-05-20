import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAuthApi } from '$lib/server/auth/guard';
import { errorResponse } from '$lib/server/api/errors';
import { getDb } from '$lib/server/db';
import { getBucket } from '$lib/server/r2';
import { getDocumentById, setDocumentStatus } from '$lib/server/repo/documents';
import { deleteAiFields } from '$lib/server/repo/fields';
import { runExtraction } from '$lib/server/extract';

export const POST: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const id = event.params.id;
  if (!id) return errorResponse('not_found');

  const db = getDb(event.platform);
  const doc = await getDocumentById(db, id, user.id);
  if (!doc) return errorResponse('not_found');

  await deleteAiFields(db, id);
  await setDocumentStatus(db, id, 'processing', { error_message: null });

  try {
    await runExtraction({
      db,
      bucket: getBucket(event.platform),
      env: event.platform!.env,
      documentId: id,
      r2Key: doc.r2_key,
      mime: doc.mime
    });
  } catch (err) {
    await setDocumentStatus(db, id, 'failed', {
      error_message: err instanceof Error ? err.message : 'reextract_failed'
    });
  }

  return json({ document_id: id, status: 'processing' }, { status: 202 });
};
