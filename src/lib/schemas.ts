import { z } from 'zod';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;

const Confidence = z.number().min(0).max(1);

const StringField = z.object({
  value: z.string().nullable(),
  confidence: Confidence
});

const NumberField = z.object({
  value: z.number().nullable(),
  confidence: Confidence
});

const DateField = z.object({
  value: z.string().regex(ISO_DATE).nullable(),
  confidence: Confidence
});

const CurrencyField = z.object({
  value: z.string().regex(ISO_CURRENCY).nullable(),
  confidence: Confidence
});

export const ExtractedLineItemSchema = z.object({
  description: StringField,
  qty: NumberField,
  unit_price: NumberField,
  line_total: NumberField
});

export const ExtractionResultSchema = z
  .object({
    vendor: StringField,
    invoice_date: DateField,
    total: NumberField,
    currency: CurrencyField,
    subtotal: NumberField,
    tax: NumberField,
    items: z.array(ExtractedLineItemSchema),
    document_type: z.enum(['receipt', 'invoice', 'unknown']),
    notes: z.string().nullable()
  })
  .strict();

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
export type ExtractedLineItem = z.infer<typeof ExtractedLineItemSchema>;

/** Shape of the JSON we expect from the LLM, used inside the prompt. */
export const EXTRACTION_OUTPUT_SCHEMA_JSON = {
  vendor: { value: 'string|null', confidence: 'number 0..1' },
  invoice_date: { value: 'string yyyy-mm-dd|null', confidence: 'number 0..1' },
  total: { value: 'number|null', confidence: 'number 0..1' },
  currency: { value: 'ISO 4217 string|null', confidence: 'number 0..1' },
  subtotal: { value: 'number|null', confidence: 'number 0..1' },
  tax: { value: 'number|null', confidence: 'number 0..1' },
  items: [
    {
      description: { value: 'string', confidence: 'number 0..1' },
      qty: { value: 'number|null', confidence: 'number 0..1' },
      unit_price: { value: 'number|null', confidence: 'number 0..1' },
      line_total: { value: 'number|null', confidence: 'number 0..1' }
    }
  ],
  document_type: 'receipt|invoice|unknown',
  notes: 'string|null'
};

// PATCH payload for the review form (T03.07).
export const ReviewFieldsPatchSchema = z
  .object({
    vendor: z.string().nullable(),
    invoice_date: z.string().regex(ISO_DATE).nullable(),
    currency: z.string().regex(ISO_CURRENCY).nullable(),
    subtotal: z.number().nullable(),
    tax: z.number().nullable(),
    total: z.number().nullable(),
    items: z.array(
      z.object({
        description: z.string().nullable(),
        qty: z.number().nullable(),
        unit_price: z.number().nullable(),
        line_total: z.number().nullable()
      })
    )
  })
  .strict();

export type ReviewFieldsPatch = z.infer<typeof ReviewFieldsPatchSchema>;
