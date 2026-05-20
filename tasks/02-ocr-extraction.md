# Module 02 — OCR + AI Extraction — Tasks

> Source spec: [specs/02-ocr-extraction.md](../specs/02-ocr-extraction.md)
> Depends on: Module 07 (schema), Module 09 (R2), Module 11 (secrets).

## Assumptions
- Primary extractor: Google Gemini 2.x Flash (vision), called once per doc.
- Fallback extractor: Tesseract.js, behind env `EXTRACTOR=tesseract`.
- Extraction is inline with upload (no queue) in MVP.
- Output schema (per spec) validated with Zod.
- PDF rasterization scope: pages 1–5 only.
- Latency target: < 8 s for single-page docs.
- Daily cost cap enforced via `DAILY_COST_CAP_USD`.

## Tasks

### T02.01 — Define Zod schema for extractor output [P0]
**Description**: Encode the JSON shape from the spec (vendor, invoice_date, total, currency, subtotal, tax, items[], document_type, notes) with per-field `{ value, confidence }` envelope.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] `ExtractionResult` type exported from `src/lib/schemas.ts`.
- [ ] `safeParse` rejects missing fields, wrong types, dates not ISO yyyy-mm-dd, currency not ISO 4217.
- [ ] Unit tests cover happy path + 3 malformed inputs.

### T02.02 — `Extractor` interface + adapter wiring [P0]
**Description**: Create `interface Extractor { extract(doc: Uint8Array, mime: string): Promise<ExtractionResult> }` and a factory that returns the impl based on `env.EXTRACTOR`.
**Dependencies**: T02.01.
**Acceptance criteria**:
- [ ] `getExtractor(env)` returns `GeminiExtractor` when `EXTRACTOR=gemini`, `TesseractExtractor` when `tesseract`.
- [ ] Unknown value throws at startup.

### T02.03 — Gemini extractor implementation [P0]
**Description**: Call Gemini 2.x Flash with the document bytes + the prompt skeleton from the spec. Temperature 0, `response_mime_type='application/json'`.
**Dependencies**: T02.02, secret `GEMINI_API_KEY`.
**Acceptance criteria**:
- [ ] Successful call on a sample receipt returns parseable JSON matching `ExtractionResult`.
- [ ] On invalid JSON, retry once with reprompt; on second failure, throw `ExtractorInvalidJsonError`.
- [ ] On HTTP timeout (> 30 s), throw `ExtractorTimeoutError`.
- [ ] Logs token usage so cost can be computed.

### T02.04 — Prompt module [P0]
**Description**: Single source of truth for the extractor prompt. Exports a function `buildPrompt(schemaJson): string`.
**Dependencies**: T02.01.
**Acceptance criteria**:
- [ ] Prompt embeds the live Zod-derived JSON schema.
- [ ] Rules enforced in prompt: ISO dates, ISO 4217 currency, null + low confidence on unknown, no markdown fences, no prose.
- [ ] Snapshot test asserts prompt string is stable.

### T02.05 — PDF rasterizer [P1]
**Description**: If MIME is PDF, render pages 1–5 to PNG (via `pdfjs-dist` + OffscreenCanvas) and pass the array to the extractor. If model accepts PDF directly (Gemini does), skip rasterization.
**Dependencies**: T01.05.
**Acceptance criteria**:
- [ ] 3-page PDF → 3 PNG buffers, max dimension 2048 px.
- [ ] 7-page PDF → 5 PNG buffers + warning `truncated_to_5_pages`.
- [ ] Encrypted PDF → throws, caught upstream.

### T02.06 — Tesseract fallback extractor [P2]
**Description**: Run Tesseract.js on the image, then send recognized text to a small Gemini call for structuring. Used in dev/offline.
**Dependencies**: T02.02.
**Acceptance criteria**:
- [ ] Works against the same `Extractor` interface.
- [ ] Documented as slower / less accurate in README.

### T02.07 — Persist extraction result to D1 [P0]
**Description**: On successful extraction: update `documents` (status, document_type, doc_confidence, raw_model_response, extracted_at, warnings, cost_cents) and insert rows into `extracted_fields` (one per field, `source='ai'`) and `line_items`.
**Dependencies**: T07.x, T04.01 (validation flags written here).
**Acceptance criteria**:
- [ ] Single failed batch leaves no partial rows (use D1 batch / sequential with rollback).
- [ ] `extracted_fields` rows include `confidence` and `needs_review` per Module 04 thresholds.
- [ ] `documents.raw_model_response` stores the full JSON for debugging.

### T02.08 — Cost cap guard [P1]
**Description**: Sum `documents.cost_cents` for the user in the current UTC day; if it would exceed `DAILY_COST_CAP_USD`, reject with `rate_limited` before calling the model.
**Dependencies**: T02.03, T07.x.
**Acceptance criteria**:
- [ ] Test simulating cap reached → upload returns 429 from the extractor stage.
- [ ] Cap is configurable per environment.

### T02.09 — Retry policy [P1]
**Description**: One retry on transient errors (HTTP 5xx, network reset). Exponential backoff 500 ms → 2 s.
**Dependencies**: T02.03.
**Acceptance criteria**:
- [ ] Mocked 503 → second call succeeds → extraction completes.
- [ ] Mocked persistent 5xx → throws `ExtractorTransientError` after 1 retry.

## Edge cases
- Not a receipt: `document_type='unknown'`, all confidences 0, status set to `needs_attention` (Module 04).
- Model returns extra fields: Zod strips them (use `.passthrough(false)`).
- Multi-currency in one doc: model picks dominant; flagged low confidence.
- Handwritten receipt: low confidence; still saved.
- Image > 2048 px: rasterizer downscales (memory + token cost).

## Open questions
- Exact Gemini model ID is not pinned by spec; default to current `gemini-2.0-flash` family. Confirm if a different vendor is preferred at interview.
- Cost-cent formula not specified — use Gemini's published per-token rates, document the calculation.
- Whether to expose `raw_model_response` in the UI is undefined; default: server-only.
