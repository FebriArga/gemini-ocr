# Module 02 — OCR + AI Extraction

Maps to brief requirement #2 and most of the AI Proficiency (35%) grade.

## Goal

Given an uploaded document in R2, produce a structured JSON object with per-field confidence, then persist it to D1.

## Chosen approach: single-pass Vision LLM

Use **Google Gemini 2.5 Flash** (or any vision-capable model exposed via OpenRouter as a swap) called once with the document image(s) + a strict JSON schema prompt. The model returns OCR + structured extraction + confidence in one call.

### Why not OCR-engine + LLM (two-stage)

| Dimension | One-pass Vision LLM | Tesseract → LLM |
|---|---|---|
| Latency | ~3–6 s | ~5–10 s (Tesseract on Worker is slow / needs WASM) |
| Cost | $0.001–0.003 / doc (Flash tier) | Free OCR + LLM call ≈ same |
| Accuracy on receipts | Higher — model sees layout | OCR loses spatial cues; layout reconstruction is fragile |
| Implementation time | ~1 hr | ~4–6 hr (WASM build, layout heuristics) |

Trade-off accepted: vendor lock-in to Gemini. Mitigated by isolating the call behind `lib/server/extractor.ts` with a `Extractor` interface so we can swap to OpenAI/Claude/Tesseract+LLM later.

### Fallback (documented in README)

Tesseract.js for dev/offline. Triggered when env `EXTRACTOR=tesseract`.

## Inputs

- `document_id`
- R2 object (image or PDF)
- If PDF: convert pages 1–5 to PNG using `pdf.js` in Worker (or send PDF bytes directly if model supports it — Gemini does)

## Output schema (returned by LLM, validated with Zod)

```ts
{
  vendor: { value: string | null, confidence: 0..1 },
  invoice_date: { value: string | null /* ISO yyyy-mm-dd */, confidence: 0..1 },
  total: { value: number | null, confidence: 0..1 },
  currency: { value: string | null /* ISO 4217 */, confidence: 0..1 },
  subtotal: { value: number | null, confidence: 0..1 },
  tax: { value: number | null, confidence: 0..1 },
  items: Array<{
    description: { value: string, confidence: 0..1 },
    qty: { value: number | null, confidence: 0..1 },
    unit_price: { value: number | null, confidence: 0..1 },
    line_total: { value: number | null, confidence: 0..1 }
  }>,
  document_type: 'receipt' | 'invoice' | 'unknown',
  notes: string | null  // model commentary, e.g. "image is blurred"
}
```

## Prompt skeleton (final wording in code; this is the contract)

```
You are an OCR + extraction agent for financial documents.
Read the attached document and return JSON ONLY matching this schema: <schema>.
Rules:
- If a field is not visible or you are unsure, set value=null and confidence < 0.5.
- Dates must be ISO 8601 (yyyy-mm-dd). Convert from any locale.
- Currency must be ISO 4217 (USD, IDR, SGD, ...). Infer from symbols if needed.
- Amounts are decimal numbers, no thousands separator.
- Do not invent line items. If items unclear, return [].
- If the image is not a receipt/invoice, set document_type='unknown' and confidence=0 across the board.
Return JSON only. No prose, no markdown fences.
```

## Server flow (`extract(document_id)` — called inline from upload)

1. Load document row + R2 object.
2. If PDF, rasterize first N pages.
3. Build prompt + attach image bytes (base64 or model-specific binary).
4. Call model with `temperature=0`, `response_mime_type='application/json'`.
5. `JSON.parse` → validate with Zod. On schema mismatch, retry once with "Your previous output was invalid: <error>. Return JSON only."
6. `UPDATE documents SET status='extracted', extracted_at=NOW(), raw_model_response=?`
7. Bulk `INSERT extracted_fields` and `INSERT line_items` from the result.
8. Return the parsed object.

## Latency budget

- R2 GET: < 200 ms
- PDF rasterize (if needed): < 2 s
- Model call: 3–6 s
- D1 writes: < 200 ms
- **Total goal: < 8 s per single-page doc.** If exceeded, surface a "still working" UI state.

## Cost guardrails

- Per-doc cost logged to `documents.cost_cents` (estimated from token usage).
- Daily cap env var `DAILY_COST_CAP_USD` — extractor refuses new jobs over cap, returns "rate_limited".

## Edge cases (covered in `12-edge-cases.md`)

- Not a receipt → `document_type='unknown'`, all confidences low, user sees "we don't think this is a receipt".
- Multi-page invoice → first 5 pages only; note added to `documents.warnings`.
- Rotated / skewed → handled by the vision model directly; no preprocessing.
- Handwritten → low confidence, flagged as "needs review".
