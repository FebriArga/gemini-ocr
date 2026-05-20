import type { ExtractionResult } from '$lib/schemas';
import type { FieldName, UpsertFieldInput } from '../repo/fields';
import type { LineItemInput } from '../repo/items';

export type ConfidenceBucket = 'high' | 'medium' | 'low';

export function bucketConfidence(c: number | null): {
  bucket: ConfidenceBucket;
  needsReview: boolean;
} {
  if (c === null || c < 0.5) return { bucket: 'low', needsReview: true };
  if (c < 0.85) return { bucket: 'medium', needsReview: false };
  return { bucket: 'high', needsReview: false };
}

const DOC_WEIGHTS: Record<FieldName | 'items', number> = {
  vendor: 0.25,
  total: 0.3,
  invoice_date: 0.15,
  currency: 0.1,
  subtotal: 0,
  tax: 0,
  items: 0.2
};

export function computeDocConfidence(
  fields: ReadonlyMap<FieldName, number | null>,
  itemConfidences: number[]
): number {
  let acc = 0;
  let weightSum = 0;
  for (const [name, weight] of Object.entries(DOC_WEIGHTS)) {
    if (name === 'items') continue;
    const w = weight;
    if (w === 0) continue;
    weightSum += w;
    const c = fields.get(name as FieldName);
    acc += (c ?? 0) * w;
  }
  weightSum += DOC_WEIGHTS.items;
  if (itemConfidences.length === 0) {
    acc += 0;
  } else {
    const mean = itemConfidences.reduce((s, x) => s + x, 0) / itemConfidences.length;
    acc += mean * DOC_WEIGHTS.items;
  }
  return Math.max(0, Math.min(1, acc / weightSum));
}

/** Run deterministic sanity checks. Mutates the field map to add validation_warning. */
export function applySanityChecks(
  result: ExtractionResult,
  fields: Map<FieldName, UpsertFieldInput>,
  items: LineItemInput[]
): { warnings: string[]; allUnreadable: boolean } {
  const warnings: string[] = [];
  const v = (name: FieldName) => fields.get(name);

  // Rule 4: currency not ISO 4217 already guaranteed by Zod regex on the result.
  // We still flag null currency.
  const currency = v('currency');
  if (currency && currency.value_text === null) {
    currency.needs_review = true;
    if (!currency.validation_warning) currency.validation_warning = 'currency_invalid';
  }

  // Rule 5: total <= 0
  const total = v('total');
  if (total && total.value_number !== null && total.value_number <= 0) {
    total.needs_review = true;
    if (!total.validation_warning) total.validation_warning = 'total_nonpositive';
  }

  // Rule 1: subtotal + tax ≈ total
  const subtotal = v('subtotal');
  const tax = v('tax');
  if (
    total &&
    total.value_number !== null &&
    subtotal &&
    subtotal.value_number !== null &&
    tax &&
    tax.value_number !== null
  ) {
    const sum = subtotal.value_number + tax.value_number;
    const tolerance = Math.max(0.01, Math.abs(total.value_number) * 0.01);
    if (Math.abs(sum - total.value_number) > tolerance) {
      total.needs_review = true;
      if (!total.validation_warning) total.validation_warning = 'math_mismatch';
    }
  }

  // Rule 2: sum(items.line_total) ≈ subtotal (only when items present)
  if (items.length > 0 && subtotal && subtotal.value_number !== null) {
    const itemSum = items.reduce((s, it) => s + (it.line_total ?? 0), 0);
    const tolerance = Math.max(0.01, Math.abs(subtotal.value_number) * 0.01);
    if (Math.abs(itemSum - subtotal.value_number) > tolerance) {
      subtotal.needs_review = true;
      if (!subtotal.validation_warning) subtotal.validation_warning = 'items_subtotal_mismatch';
    }
  }

  // Rule 3: invoice_date in the far future
  const invoiceDate = v('invoice_date');
  if (invoiceDate && invoiceDate.value_text) {
    const t = Date.parse(invoiceDate.value_text);
    if (!Number.isNaN(t) && t > Date.now() + 24 * 60 * 60 * 1000) {
      invoiceDate.needs_review = true;
      if (!invoiceDate.validation_warning) invoiceDate.validation_warning = 'future_date';
    }
  }

  // Rule 6: all fields null OR all confidences ≈ 0
  const allNull = [...fields.values()].every(
    (f) => f.value_text === null && f.value_number === null
  );
  const allZero = [...fields.values()].every((f) => (f.confidence ?? 0) === 0);
  if (allNull || allZero) {
    warnings.push('document_unreadable');
  }
  return { warnings, allUnreadable: allNull || allZero };
}
