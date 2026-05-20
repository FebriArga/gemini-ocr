import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAuthApi } from '$lib/server/auth/guard';
import { errorResponse } from '$lib/server/api/errors';
import { validateJson } from '$lib/server/api/validate';
import { ReviewFieldsPatchSchema } from '$lib/schemas';
import { getDb, nowSeconds } from '$lib/server/db';
import {
  getDocumentById,
  setDocumentStatus,
  softDeleteDocument
} from '$lib/server/repo/documents';
import {
  getFieldsForDocument,
  mergeFields,
  upsertExtractedFields,
  type FieldName,
  type UpsertFieldInput
} from '$lib/server/repo/fields';
import {
  getLineItemsForDocument,
  replaceLineItems
} from '$lib/server/repo/items';

export const GET: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const id = event.params.id;
  if (!id) return errorResponse('not_found');
  const db = getDb(event.platform);
  const doc = await getDocumentById(db, id, user.id);
  if (!doc) return errorResponse('not_found');
  const [fields, items] = await Promise.all([
    getFieldsForDocument(db, id),
    getLineItemsForDocument(db, id)
  ]);
  const merged = mergeFields(fields);
  return json({
    document: doc,
    fields: Object.fromEntries(merged),
    items,
    file_url: `/api/files/${id}`
  });
};

export const PATCH: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const id = event.params.id;
  if (!id) return errorResponse('not_found');
  const db = getDb(event.platform);
  const doc = await getDocumentById(db, id, user.id);
  if (!doc) return errorResponse('not_found');

  // Optimistic concurrency: if the client sends If-Match, it must equal the
  // document's current updated_at. Mismatch -> 409 so the UI can prompt for reload.
  const ifMatch = event.request.headers.get('if-match');
  if (ifMatch && ifMatch !== String(doc.updated_at)) {
    return errorResponse('conflict', 'Document was modified elsewhere. Reload?');
  }

  const result = await validateJson(event.request, ReviewFieldsPatchSchema);
  if (!result.ok) return result.response;
  const body = result.data;

  const userFields: UpsertFieldInput[] = [
    {
      field_name: 'vendor' as FieldName,
      value_text: body.vendor,
      value_number: null,
      confidence: 1,
      needs_review: false,
      validation_warning: null
    },
    {
      field_name: 'invoice_date' as FieldName,
      value_text: body.invoice_date,
      value_number: null,
      confidence: 1,
      needs_review: false,
      validation_warning: null
    },
    {
      field_name: 'currency' as FieldName,
      value_text: body.currency,
      value_number: null,
      confidence: 1,
      needs_review: false,
      validation_warning: null
    },
    {
      field_name: 'subtotal' as FieldName,
      value_text: null,
      value_number: body.subtotal,
      confidence: 1,
      needs_review: false,
      validation_warning: null
    },
    {
      field_name: 'tax' as FieldName,
      value_text: null,
      value_number: body.tax,
      confidence: 1,
      needs_review: false,
      validation_warning: null
    },
    {
      field_name: 'total' as FieldName,
      value_text: null,
      value_number: body.total,
      confidence: 1,
      needs_review: false,
      validation_warning: null
    }
  ];

  await upsertExtractedFields(db, id, userFields, 'user');
  await replaceLineItems(
    db,
    id,
    body.items.map((it) => ({
      description: it.description,
      qty: it.qty,
      unit_price: it.unit_price,
      line_total: it.line_total,
      confidence: 1
    })),
    'user'
  );
  await setDocumentStatus(db, id, 'reviewed', { reviewed_at: nowSeconds() });

  const [fields, items] = await Promise.all([
    getFieldsForDocument(db, id),
    getLineItemsForDocument(db, id)
  ]);
  const merged = mergeFields(fields);
  const updatedDoc = await getDocumentById(db, id, user.id);
  return json({
    document: updatedDoc,
    fields: Object.fromEntries(merged),
    items
  });
};

export const DELETE: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const id = event.params.id;
  if (!id) return errorResponse('not_found');
  const db = getDb(event.platform);
  const doc = await getDocumentById(db, id, user.id);
  if (!doc) return errorResponse('not_found');
  await softDeleteDocument(db, id, user.id);
  return new Response(null, { status: 204 });
};
