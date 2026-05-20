import { describe, it, expect } from 'vitest';
import { ExtractionResultSchema } from './schemas';

const valid = {
  vendor: { value: 'Starbucks', confidence: 0.9 },
  invoice_date: { value: '2026-05-19', confidence: 0.95 },
  total: { value: 12.5, confidence: 0.95 },
  currency: { value: 'USD', confidence: 0.95 },
  subtotal: { value: 11.5, confidence: 0.9 },
  tax: { value: 1.0, confidence: 0.9 },
  items: [
    {
      description: { value: 'Latte', confidence: 0.92 },
      qty: { value: 1, confidence: 0.95 },
      unit_price: { value: 11.5, confidence: 0.9 },
      line_total: { value: 11.5, confidence: 0.95 }
    }
  ],
  document_type: 'receipt',
  notes: null
};

describe('ExtractionResultSchema', () => {
  it('accepts a well-formed payload', () => {
    expect(ExtractionResultSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects missing required field', () => {
    const { vendor, ...rest } = valid;
    expect(ExtractionResultSchema.safeParse(rest).success).toBe(false);
  });

  it('rejects bad date format', () => {
    const bad = { ...valid, invoice_date: { value: '19/05/2026', confidence: 0.9 } };
    expect(ExtractionResultSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects bad currency code', () => {
    const bad = { ...valid, currency: { value: 'dollars', confidence: 0.9 } };
    expect(ExtractionResultSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects confidence > 1', () => {
    const bad = { ...valid, total: { value: 12.5, confidence: 1.2 } };
    expect(ExtractionResultSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects unknown document_type', () => {
    const bad = { ...valid, document_type: 'check' };
    expect(ExtractionResultSchema.safeParse(bad).success).toBe(false);
  });
});
