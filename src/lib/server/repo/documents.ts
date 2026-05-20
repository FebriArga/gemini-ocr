import type { DB } from '../db';
import { nowSeconds, first, all, run } from '../db';

export type DocumentStatus =
  | 'processing'
  | 'extracted'
  | 'reviewed'
  | 'needs_attention'
  | 'failed';

export type DocumentType = 'receipt' | 'invoice' | 'unknown' | null;

export interface DocumentRow {
  id: string;
  user_id: string;
  r2_key: string;
  original_filename: string;
  mime: string;
  size_bytes: number;
  sha256: string | null;
  status: DocumentStatus;
  document_type: DocumentType;
  doc_confidence: number | null;
  warnings: string | null;
  error_message: string | null;
  raw_model_response: string | null;
  cost_cents: number;
  created_at: number;
  updated_at: number;
  extracted_at: number | null;
  reviewed_at: number | null;
  deleted_at: number | null;
}

export interface CreateDocumentInput {
  id: string;
  user_id: string;
  r2_key: string;
  original_filename: string;
  mime: string;
  size_bytes: number;
  sha256: string | null;
}

export async function createDocument(db: DB, input: CreateDocumentInput): Promise<void> {
  const ts = nowSeconds();
  await run(
    db
      .prepare(
        `INSERT INTO documents
          (id, user_id, r2_key, original_filename, mime, size_bytes, sha256,
           status, cost_cents, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'processing', 0, ?, ?)`
      )
      .bind(
        input.id,
        input.user_id,
        input.r2_key,
        input.original_filename,
        input.mime,
        input.size_bytes,
        input.sha256,
        ts,
        ts
      )
  );
}

export async function setDocumentStatus(
  db: DB,
  id: string,
  status: DocumentStatus,
  patch: Partial<
    Pick<
      DocumentRow,
      | 'document_type'
      | 'doc_confidence'
      | 'warnings'
      | 'error_message'
      | 'raw_model_response'
      | 'cost_cents'
      | 'extracted_at'
      | 'reviewed_at'
    >
  > = {}
): Promise<void> {
  const ts = nowSeconds();
  await run(
    db
      .prepare(
        `UPDATE documents SET
            status = ?,
            document_type = COALESCE(?, document_type),
            doc_confidence = COALESCE(?, doc_confidence),
            warnings = COALESCE(?, warnings),
            error_message = COALESCE(?, error_message),
            raw_model_response = COALESCE(?, raw_model_response),
            cost_cents = COALESCE(?, cost_cents),
            extracted_at = COALESCE(?, extracted_at),
            reviewed_at = COALESCE(?, reviewed_at),
            updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`
      )
      .bind(
        status,
        patch.document_type ?? null,
        patch.doc_confidence ?? null,
        patch.warnings ?? null,
        patch.error_message ?? null,
        patch.raw_model_response ?? null,
        patch.cost_cents ?? null,
        patch.extracted_at ?? null,
        patch.reviewed_at ?? null,
        ts,
        id
      )
  );
}

export async function getDocumentById(
  db: DB,
  id: string,
  userId: string
): Promise<DocumentRow | null> {
  return first<DocumentRow>(
    db
      .prepare(
        `SELECT * FROM documents
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`
      )
      .bind(id, userId)
  );
}

export async function softDeleteDocument(db: DB, id: string, userId: string): Promise<void> {
  const ts = nowSeconds();
  await run(
    db
      .prepare(
        `UPDATE documents SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`
      )
      .bind(ts, ts, id, userId)
  );
}

export interface ListDocumentsFilter {
  userId: string;
  from?: number; // unix seconds — invoice_date or created_at lower bound
  to?: number;
  vendor?: string;
  statuses?: DocumentStatus[];
  q?: string;
  /** Composite cursor: "<created_at>_<id>" — keeps order stable when timestamps collide. */
  cursor?: string;
  limit?: number;
}

export interface DocumentListRow extends DocumentRow {
  vendor: string | null;
  invoice_date: string | null;
  total: number | null;
  currency: string | null;
  items_count: number;
}

export async function listDocuments(
  db: DB,
  filter: ListDocumentsFilter
): Promise<{ items: DocumentListRow[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);
  const wheres: string[] = [
    'd.user_id = ?',
    'd.deleted_at IS NULL'
  ];
  const binds: unknown[] = [filter.userId];

  if (filter.cursor !== undefined) {
    const [ts, id] = filter.cursor.split('_');
    const tsNum = Number(ts);
    if (Number.isFinite(tsNum) && id) {
      // Standard keyset pagination: rows strictly before the cursor.
      wheres.push('(d.created_at < ? OR (d.created_at = ? AND d.id < ?))');
      binds.push(tsNum, tsNum, id);
    }
  }
  if (filter.statuses && filter.statuses.length > 0) {
    wheres.push(`d.status IN (${filter.statuses.map(() => '?').join(',')})`);
    binds.push(...filter.statuses);
  }
  if (filter.from !== undefined) {
    wheres.push('(d.created_at >= ?)');
    binds.push(filter.from);
  }
  if (filter.to !== undefined) {
    wheres.push('(d.created_at <= ?)');
    binds.push(filter.to);
  }
  if (filter.vendor) {
    wheres.push(
      `EXISTS (SELECT 1 FROM extracted_fields f
               WHERE f.document_id = d.id
                 AND f.field_name = 'vendor'
                 AND lower(coalesce(f.value_text, '')) LIKE ?)`
    );
    binds.push(`%${filter.vendor.toLowerCase()}%`);
  }
  if (filter.q) {
    wheres.push(
      `(lower(d.original_filename) LIKE ?
        OR EXISTS (SELECT 1 FROM extracted_fields f2
                   WHERE f2.document_id = d.id
                     AND f2.field_name = 'vendor'
                     AND lower(coalesce(f2.value_text,'')) LIKE ?)
        OR EXISTS (SELECT 1 FROM line_items li
                   WHERE li.document_id = d.id
                     AND lower(coalesce(li.description,'')) LIKE ?))`
    );
    const like = `%${filter.q.toLowerCase()}%`;
    binds.push(like, like, like);
  }

  const sql = `
    SELECT
      d.*,
      (SELECT value_text  FROM extracted_fields f
        WHERE f.document_id = d.id AND f.field_name = 'vendor'
        ORDER BY (f.source = 'user') DESC LIMIT 1) AS vendor,
      (SELECT value_text  FROM extracted_fields f
        WHERE f.document_id = d.id AND f.field_name = 'invoice_date'
        ORDER BY (f.source = 'user') DESC LIMIT 1) AS invoice_date,
      (SELECT value_number FROM extracted_fields f
        WHERE f.document_id = d.id AND f.field_name = 'total'
        ORDER BY (f.source = 'user') DESC LIMIT 1) AS total,
      (SELECT value_text  FROM extracted_fields f
        WHERE f.document_id = d.id AND f.field_name = 'currency'
        ORDER BY (f.source = 'user') DESC LIMIT 1) AS currency,
      (SELECT COUNT(*) FROM line_items li WHERE li.document_id = d.id) AS items_count
    FROM documents d
    WHERE ${wheres.join(' AND ')}
    ORDER BY d.created_at DESC, d.id DESC
    LIMIT ?
  `;
  binds.push(limit + 1);

  const rows = await all<DocumentListRow>(db.prepare(sql).bind(...binds));
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  const nextCursor = hasMore && last ? `${last.created_at}_${last.id}` : null;
  return { items, nextCursor };
}
