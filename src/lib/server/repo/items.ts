import type { DB } from '../db';
import { all, run } from '../db';

export interface LineItemRow {
  id: number;
  document_id: string;
  position: number;
  description: string | null;
  qty: number | null;
  unit_price: number | null;
  line_total: number | null;
  confidence: number | null;
  source: 'ai' | 'user';
}

export interface LineItemInput {
  description: string | null;
  qty: number | null;
  unit_price: number | null;
  line_total: number | null;
  confidence: number | null;
}

export async function replaceLineItems(
  db: DB,
  documentId: string,
  items: LineItemInput[],
  source: 'ai' | 'user'
): Promise<void> {
  const stmts = [
    db.prepare(`DELETE FROM line_items WHERE document_id = ?`).bind(documentId),
    ...items.map((item, i) =>
      db
        .prepare(
          `INSERT INTO line_items
             (document_id, position, description, qty, unit_price, line_total, confidence, source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          documentId,
          i,
          item.description,
          item.qty,
          item.unit_price,
          item.line_total,
          item.confidence,
          source
        )
    )
  ];
  await db.batch(stmts);
}

export async function getLineItemsForDocument(
  db: DB,
  documentId: string
): Promise<LineItemRow[]> {
  return all<LineItemRow>(
    db
      .prepare(`SELECT * FROM line_items WHERE document_id = ? ORDER BY position ASC`)
      .bind(documentId)
  );
}
