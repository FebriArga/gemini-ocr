import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { z } from 'zod';
import { ulid } from '$lib/server/id';
import { requireAuthApi } from '$lib/server/auth/guard';
import { errorResponse } from '$lib/server/api/errors';
import { validateQuery } from '$lib/server/api/validate';
import { getDb } from '$lib/server/db';
import { getBucket, putUpload, uploadKey, extFromMime, deleteObject } from '$lib/server/r2';
import {
  createDocument,
  getDocumentById,
  listDocuments,
  setDocumentStatus,
  type DocumentStatus
} from '$lib/server/repo/documents';
import { ALLOWED_MIMES, sniffMime } from '$lib/server/upload/sniff';
import { readPdfMeta } from '$lib/server/upload/pdfMeta';
import { sha256Hex } from '$lib/server/upload/sha';
import { runExtraction } from '$lib/server/extract';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_PDF_PAGES = 20;

const DOC_STATUSES: DocumentStatus[] = [
  'processing',
  'extracted',
  'reviewed',
  'needs_attention',
  'failed'
];

const ListQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  vendor: z.string().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
  cursor: z.string().regex(/^\d+_[0-9A-Z]+$/).optional(),
  limit: z.string().regex(/^\d+$/).optional()
});

function toUnixDay(date: string, end: boolean): number {
  return Math.floor(Date.parse(date + (end ? 'T23:59:59Z' : 'T00:00:00Z')) / 1000);
}

export const GET: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const parsed = validateQuery(event.url, ListQuery);
  if (!parsed.ok) return parsed.response;
  const q = parsed.data;
  const statuses = q.status
    ? (q.status
        .split(',')
        .filter((s) => DOC_STATUSES.includes(s as DocumentStatus)) as DocumentStatus[])
    : undefined;
  const db = getDb(event.platform);
  const out = await listDocuments(db, {
    userId: user.id,
    from: q.from ? toUnixDay(q.from, false) : undefined,
    to: q.to ? toUnixDay(q.to, true) : undefined,
    vendor: q.vendor,
    statuses,
    q: q.q,
    cursor: q.cursor || undefined,
    limit: q.limit ? Number(q.limit) : undefined
  });
  return json(out);
};

export const POST: RequestHandler = async (event) => {
  const user = requireAuthApi(event);

  const contentType = event.request.headers.get('content-type') ?? '';
  if (!contentType.startsWith('multipart/form-data')) {
    return errorResponse('validation', 'Content-Type must be multipart/form-data');
  }

  let form: FormData;
  try {
    form = await event.request.formData();
  } catch {
    return errorResponse('corrupt', 'Could not parse multipart body');
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return errorResponse('validation', 'file field is required');
  }
  if (file.size === 0) {
    return errorResponse('corrupt', 'File is empty');
  }
  if (file.size > MAX_BYTES) {
    return errorResponse('too_large', `File exceeds ${MAX_BYTES} bytes`);
  }

  const declaredMime = file.type;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffMime(bytes);
  if (!sniffed) {
    return errorResponse('unsupported_mime', 'Unrecognized file type');
  }
  if (declaredMime && declaredMime !== sniffed) {
    return errorResponse('corrupt', 'File contents do not match declared type');
  }
  if (!ALLOWED_MIMES.includes(sniffed)) {
    return errorResponse('unsupported_mime', `MIME ${sniffed} not allowed`);
  }

  if (sniffed === 'application/pdf') {
    const meta = readPdfMeta(bytes);
    if (meta.encrypted) {
      return errorResponse('pdf_encrypted', 'PDF is password-protected');
    }
    if (meta.pageCount > MAX_PDF_PAGES) {
      return errorResponse(
        'too_many_pages',
        `PDF has ${meta.pageCount} pages; limit is ${MAX_PDF_PAGES}`
      );
    }
  }

  const documentId = ulid();
  const ext = extFromMime(sniffed);
  const key = uploadKey(user.id, documentId, ext);
  const sha = await sha256Hex(bytes);

  const db = getDb(event.platform);
  const bucket = getBucket(event.platform);

  // 1. Persist to R2 first; on failure, no D1 row to clean up.
  try {
    await putUpload(bucket, key, bytes, sniffed);
  } catch {
    return errorResponse('internal', 'Failed to store file');
  }

  // 2. Insert documents row. If this fails, delete the R2 object to avoid orphan.
  try {
    await createDocument(db, {
      id: documentId,
      user_id: user.id,
      r2_key: key,
      original_filename: file.name || `upload.${ext}`,
      mime: sniffed,
      size_bytes: file.size,
      sha256: sha
    });
  } catch (err) {
    await deleteObject(bucket, key).catch(() => {});
    return errorResponse('internal', 'Failed to record upload');
  }

  // 3. Kick off extraction inline. Failure flips status; do not block 202.
  try {
    await runExtraction({
      db,
      bucket,
      env: event.platform!.env,
      documentId,
      r2Key: key,
      mime: sniffed
    });
  } catch (err) {
    await setDocumentStatus(db, documentId, 'failed', {
      error_message: err instanceof Error ? err.message : 'extraction_failed'
    });
  }

  // Extraction is awaited inline above, so the document's status is already
  // 'extracted' / 'reviewed' / 'needs_attention' / 'failed' by the time we respond.
  // Return 201 Created with the real current status — no fake "processing".
  const final = await getDocumentById(db, documentId, user.id);
  return json(
    { document_id: documentId, status: final?.status ?? 'processing' },
    { status: 201 }
  );
};
