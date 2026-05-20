import type { RequestHandler } from './$types';
import { requireAuthApi } from '$lib/server/auth/guard';
import { getDb } from '$lib/server/db';
import { listDocuments, type DocumentStatus } from '$lib/server/repo/documents';
import { getLineItemsForDocument } from '$lib/server/repo/items';
import { getFieldsForDocument, mergeFields } from '$lib/server/repo/fields';
import { CSV_BOM, csvLine } from '$lib/server/csv';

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

export const GET: RequestHandler = async (event) => {
  const user = requireAuthApi(event);
  const db = getDb(event.platform);
  const url = event.url;
  const mode = url.searchParams.get('mode') === 'items' ? 'items' : 'documents';
  const idsParam = url.searchParams.get('ids');
  const ids = idsParam ? idsParam.split(',').filter(Boolean) : null;

  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
  const fromRaw = url.searchParams.get('from');
  const toRaw = url.searchParams.get('to');
  const from = fromRaw && ISO_DATE.test(fromRaw) ? fromRaw : null;
  const to = toRaw && ISO_DATE.test(toRaw) ? toRaw : null;
  const vendor = url.searchParams.get('vendor') ?? undefined;
  const q = url.searchParams.get('q') ?? undefined;
  const statusParam = url.searchParams.get('status');
  const statuses = statusParam
    ? (statusParam.split(',').filter((s) => DOC_STATUSES.includes(s as DocumentStatus)) as DocumentStatus[])
    : undefined;

  const today = new Date().toISOString().slice(0, 10);
  const filename =
    mode === 'items' ? `documents-items-${today}.csv` : `documents-${today}.csv`;

  const headerDocs = [
    'document_id',
    'vendor',
    'invoice_date',
    'currency',
    'subtotal',
    'tax',
    'total',
    'status',
    'confidence',
    'created_at'
  ];
  const headerItems = [
    'document_id',
    'vendor',
    'invoice_date',
    'currency',
    'item_description',
    'item_qty',
    'item_unit_price',
    'item_line_total'
  ];

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      controller.enqueue(enc.encode(CSV_BOM));
      controller.enqueue(enc.encode(csvLine(mode === 'items' ? headerItems : headerDocs)));

      let cursor: string | undefined = undefined;
      let pushed = 0;
      while (true) {
        const out = await listDocuments(db, {
          userId: user.id,
          from: from ? toUnixDay(from, false) : undefined,
          to: to ? toUnixDay(to, true) : undefined,
          vendor,
          statuses,
          q,
          cursor,
          limit: 25
        });
        const filtered = ids
          ? out.items.filter((d) => ids.includes(d.id))
          : out.items;

        for (const d of filtered) {
          if (mode === 'documents') {
            const fields = mergeFields(await getFieldsForDocument(db, d.id));
            controller.enqueue(
              enc.encode(
                csvLine([
                  d.id,
                  d.vendor,
                  d.invoice_date,
                  d.currency,
                  fields.get('subtotal')?.value_number ?? null,
                  fields.get('tax')?.value_number ?? null,
                  d.total,
                  d.status,
                  d.doc_confidence,
                  new Date(d.created_at * 1000).toISOString()
                ])
              )
            );
          } else {
            const items = await getLineItemsForDocument(db, d.id);
            if (items.length === 0) {
              controller.enqueue(
                enc.encode(
                  csvLine([d.id, d.vendor, d.invoice_date, d.currency, null, null, null, null])
                )
              );
            } else {
              for (const it of items) {
                controller.enqueue(
                  enc.encode(
                    csvLine([
                      d.id,
                      d.vendor,
                      d.invoice_date,
                      d.currency,
                      it.description,
                      it.qty,
                      it.unit_price,
                      it.line_total
                    ])
                  )
                );
              }
            }
          }
          pushed++;
        }
        if (!out.nextCursor) break;
        cursor = out.nextCursor ?? undefined;
        if (pushed > 10_000) {
          console.warn('export csv > 10k rows', { user: user.id });
          break;
        }
      }
      controller.close();
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store'
    }
  });
};
