import { EXTRACTION_OUTPUT_SCHEMA_JSON } from '$lib/schemas';

export function buildExtractionPrompt(): string {
  const schemaJson = JSON.stringify(EXTRACTION_OUTPUT_SCHEMA_JSON, null, 2);
  return [
    'You are an OCR + extraction agent for financial documents (receipts, invoices).',
    'Read the attached document and return JSON ONLY matching this schema:',
    '',
    schemaJson,
    '',
    'Rules:',
    '- If a field is not visible or you are unsure, set value=null and confidence < 0.5.',
    '- Dates must be ISO 8601 (yyyy-mm-dd). Convert from any locale.',
    '- Currency must be ISO 4217 (USD, IDR, SGD, EUR, ...). Infer from symbols if needed.',
    '- Amounts are decimal numbers, no thousands separator (e.g. 1234.50 not "1.234,50").',
    '- Do not invent line items. If items unclear, return [].',
    '- If the document is not a receipt/invoice, set document_type="unknown" and set every confidence to 0.',
    '- Return JSON only. No prose, no markdown fences, no comments.'
  ].join('\n');
}
