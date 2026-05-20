import type { DB } from '../db';
import { setDocumentStatus } from '../repo/documents';
import {
  upsertExtractedFields,
  FIELD_NAMES,
  type FieldName,
  type UpsertFieldInput
} from '../repo/fields';
import { replaceLineItems, type LineItemInput } from '../repo/items';
import { getObject } from '../r2';
import { applySanityChecks, bucketConfidence, computeDocConfidence } from './confidence';
import { getExtractor } from './factory';
import {
  ExtractorInvalidJsonError,
  ExtractorTimeoutError,
  ExtractorTransientError
} from './types';
import type { ExtractionResult } from '$lib/schemas';

export interface RunExtractionInput {
  db: DB;
  bucket: R2Bucket;
  env: App.Platform['env'];
  documentId: string;
  r2Key: string;
  mime: string;
}

const DEFAULT_COST_CAP_USD = 5;

async function currentDailyCostCents(db: DB): Promise<number> {
  const since = Math.floor(Date.now() / 1000) - 24 * 60 * 60;
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(cost_cents), 0) AS total FROM documents WHERE created_at >= ?`
    )
    .bind(since)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

function buildFieldInputs(result: ExtractionResult): {
  fields: Map<FieldName, UpsertFieldInput>;
  items: LineItemInput[];
} {
  const numberField = (name: FieldName, v: { value: number | null; confidence: number }) => {
    const { needsReview } = bucketConfidence(v.confidence);
    return {
      field_name: name,
      value_text: null,
      value_number: v.value,
      confidence: v.confidence,
      needs_review: needsReview,
      validation_warning: null
    } as UpsertFieldInput;
  };
  const textField = (name: FieldName, v: { value: string | null; confidence: number }) => {
    const { needsReview } = bucketConfidence(v.confidence);
    return {
      field_name: name,
      value_text: v.value,
      value_number: null,
      confidence: v.confidence,
      needs_review: needsReview,
      validation_warning: null
    } as UpsertFieldInput;
  };

  const fields = new Map<FieldName, UpsertFieldInput>([
    ['vendor', textField('vendor', result.vendor)],
    ['invoice_date', textField('invoice_date', result.invoice_date)],
    ['currency', textField('currency', result.currency)],
    ['subtotal', numberField('subtotal', result.subtotal)],
    ['tax', numberField('tax', result.tax)],
    ['total', numberField('total', result.total)]
  ]);

  const items: LineItemInput[] = result.items.map((it) => ({
    description: it.description.value,
    qty: it.qty.value,
    unit_price: it.unit_price.value,
    line_total: it.line_total.value,
    confidence: Math.min(
      it.description.confidence,
      it.qty.confidence,
      it.unit_price.confidence,
      it.line_total.confidence
    )
  }));

  return { fields, items };
}

export async function runExtraction(input: RunExtractionInput): Promise<void> {
  const { db, bucket, env, documentId, r2Key, mime } = input;

  // Cost cap (T02.08)
  const cap = Number(env.DAILY_COST_CAP_USD ?? DEFAULT_COST_CAP_USD) * 100;
  const used = await currentDailyCostCents(db);
  if (used >= cap) {
    await persistEmpty(db, documentId, 'failed', 'rate_limited');
    return;
  }

  // Load bytes from R2
  const obj = await getObject(bucket, r2Key);
  if (!obj) {
    await persistEmpty(db, documentId, 'failed', 'r2_missing');
    return;
  }
  const bytes = new Uint8Array(await obj.arrayBuffer());

  let extractor;
  try {
    extractor = getExtractor(env);
  } catch (err) {
    await persistEmpty(
      db,
      documentId,
      'failed',
      err instanceof Error ? err.message : 'extractor_unavailable'
    );
    return;
  }

  let raw = '';
  try {
    const { result, raw: r, costCents } = await retry(() => extractor.extract({ bytes, mime }));
    raw = r;
    const { fields, items } = buildFieldInputs(result);
    const { warnings, allUnreadable } = applySanityChecks(result, fields, items);

    const fieldList = [...fields.values()];
    await upsertExtractedFields(db, documentId, fieldList, 'ai');
    await replaceLineItems(db, documentId, items, 'ai');

    const confidenceMap = new Map<FieldName, number | null>();
    for (const f of fieldList) confidenceMap.set(f.field_name, f.confidence);
    const itemConfidences = items
      .map((i) => i.confidence)
      .filter((c): c is number => c !== null);
    const docConfidence = computeDocConfidence(confidenceMap, itemConfidences);

    const status = allUnreadable || result.document_type === 'unknown'
      ? 'needs_attention'
      : 'extracted';

    await setDocumentStatus(db, documentId, status, {
      document_type: result.document_type,
      doc_confidence: docConfidence,
      warnings: warnings.length > 0 ? JSON.stringify(warnings) : null,
      raw_model_response: raw,
      cost_cents: Math.round(costCents),
      extracted_at: Math.floor(Date.now() / 1000),
      error_message: null
    });
  } catch (err) {
    let code = 'extraction_failed';
    if (err instanceof ExtractorTimeoutError) code = 'extractor_timeout';
    else if (err instanceof ExtractorInvalidJsonError) code = 'extractor_invalid_json';
    else if (err instanceof ExtractorTransientError) code = 'extractor_transient';
    else if (err instanceof Error) code = err.message;
    await setDocumentStatus(db, documentId, 'failed', {
      error_message: code,
      raw_model_response: raw || null,
      extracted_at: Math.floor(Date.now() / 1000)
    });
  }
}

async function persistEmpty(
  db: DB,
  documentId: string,
  status: 'failed' | 'needs_attention',
  reason: string
): Promise<void> {
  await upsertExtractedFields(
    db,
    documentId,
    FIELD_NAMES.map((name) => ({
      field_name: name,
      value_text: null,
      value_number: null,
      confidence: 0,
      needs_review: true,
      validation_warning: null
    })),
    'ai'
  );
  await setDocumentStatus(db, documentId, status, {
    document_type: 'unknown',
    doc_confidence: 0,
    error_message: reason
  });
}

/** Single transient retry with exponential backoff. */
async function retry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ExtractorTransientError) {
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
      return fn();
    }
    throw err;
  }
}
