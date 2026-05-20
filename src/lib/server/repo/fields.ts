import type { DB } from '../db';
import { nowSeconds, all, run } from '../db';

export type FieldSource = 'ai' | 'user';

export type FieldName =
  | 'vendor'
  | 'invoice_date'
  | 'currency'
  | 'subtotal'
  | 'tax'
  | 'total';

export const FIELD_NAMES: FieldName[] = [
  'vendor',
  'invoice_date',
  'currency',
  'subtotal',
  'tax',
  'total'
];

export interface ExtractedFieldRow {
  id: number;
  document_id: string;
  field_name: FieldName;
  value_text: string | null;
  value_number: number | null;
  confidence: number | null;
  needs_review: number;
  validation_warning: string | null;
  source: FieldSource;
  created_at: number;
}

export interface UpsertFieldInput {
  field_name: FieldName;
  value_text: string | null;
  value_number: number | null;
  confidence: number | null;
  needs_review: boolean;
  validation_warning: string | null;
}

export async function upsertExtractedFields(
  db: DB,
  documentId: string,
  fields: UpsertFieldInput[],
  source: FieldSource
): Promise<void> {
  if (fields.length === 0) return;
  const ts = nowSeconds();
  const stmts = fields.map((f) =>
    db
      .prepare(
        `INSERT INTO extracted_fields
           (document_id, field_name, value_text, value_number,
            confidence, needs_review, validation_warning, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(document_id, field_name, source) DO UPDATE SET
           value_text = excluded.value_text,
           value_number = excluded.value_number,
           confidence = excluded.confidence,
           needs_review = excluded.needs_review,
           validation_warning = excluded.validation_warning,
           created_at = excluded.created_at`
      )
      .bind(
        documentId,
        f.field_name,
        f.value_text,
        f.value_number,
        f.confidence,
        f.needs_review ? 1 : 0,
        f.validation_warning,
        source,
        ts
      )
  );
  await db.batch(stmts);
}

export async function getFieldsForDocument(
  db: DB,
  documentId: string
): Promise<ExtractedFieldRow[]> {
  return all<ExtractedFieldRow>(
    db
      .prepare(
        `SELECT * FROM extracted_fields WHERE document_id = ? ORDER BY field_name, source`
      )
      .bind(documentId)
  );
}

/** Returns the canonical merged view: user value wins over ai. */
export function mergeFields(rows: ExtractedFieldRow[]): Map<FieldName, ExtractedFieldRow> {
  const byField = new Map<FieldName, ExtractedFieldRow>();
  for (const row of rows) {
    const existing = byField.get(row.field_name);
    if (!existing || row.source === 'user') {
      byField.set(row.field_name, row);
    }
  }
  return byField;
}

export async function deleteAiFields(db: DB, documentId: string): Promise<void> {
  await run(
    db
      .prepare(`DELETE FROM extracted_fields WHERE document_id = ? AND source = 'ai'`)
      .bind(documentId)
  );
}
