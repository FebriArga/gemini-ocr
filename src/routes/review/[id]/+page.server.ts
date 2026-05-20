import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireAuthPage } from '$lib/server/auth/guard';
import { getDb } from '$lib/server/db';
import { getDocumentById } from '$lib/server/repo/documents';
import { getFieldsForDocument, mergeFields } from '$lib/server/repo/fields';
import { getLineItemsForDocument } from '$lib/server/repo/items';

export const load: PageServerLoad = async (event) => {
  const user = requireAuthPage(event);
  const id = event.params.id;
  if (!id) throw error(404, 'not_found');
  const db = getDb(event.platform);
  const doc = await getDocumentById(db, id, user.id);
  if (!doc) throw error(404, 'not_found');
  const [fields, items] = await Promise.all([
    getFieldsForDocument(db, id),
    getLineItemsForDocument(db, id)
  ]);
  const merged = mergeFields(fields);
  const aiFields = new Map(fields.filter((f) => f.source === 'ai').map((f) => [f.field_name, f]));
  return {
    document: doc,
    fields: Object.fromEntries(merged),
    aiFields: Object.fromEntries(aiFields),
    items,
    fileUrl: `/api/files/${id}`
  };
};
