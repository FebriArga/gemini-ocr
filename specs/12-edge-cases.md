# Module 12 — Edge Cases & Resilience

Brief §4: "Pikirkan juga kasus dokumen buruk: miring, gelap, blur, atau bukan resi."

## Document quality

| Case | Handling |
|---|---|
| Rotated 90/180/270° | Gemini handles natively. No client rotation. |
| Skewed / perspective | Same — model is robust enough; document as known limitation. |
| Dark / underexposed | Model returns low confidence; warning shown. No client preprocessing (extra Worker CPU not worth it for MVP). |
| Blurry | Model returns low confidence + `notes:"image appears blurred"`. We surface that note on the review screen. |
| Not a receipt | `document_type='unknown'`, all confidences=0, banner: "We don't think this is a receipt/invoice. Save anyway?" — user can still review/save. |
| Multi-receipt single image | Treated as one doc; line items may include both. Documented limitation. |
| Foreign-language receipt | Gemini is multilingual; works for ID/EN/CN/JP. Currency inference may fail on uncommon symbols. |
| Handwritten | Low confidence. Same flow. |

## File-level failures

| Case | Handling |
|---|---|
| Corrupt JPEG | Magic-byte sniff fails at upload → 400 `corrupt`. |
| PDF with > 20 pages | Rejected at upload (`too_many_pages`). |
| PDF with > 5 pages but ≤ 20 | First 5 processed, `documents.warnings += "truncated_to_5_pages"`. |
| Password-protected PDF | `pdf.js` throws → caught → `status='failed'`, `error_message='pdf_encrypted'`. |
| Zero-byte file | 400 `corrupt`. |

## AI / network failures

| Case | Handling |
|---|---|
| Gemini timeout (> 30 s) | Single retry. If still timing out, `status='failed'`, `error_message='extractor_timeout'`. UI shows "Retry" button. |
| Gemini returns invalid JSON | One reprompt with "Your previous output was invalid. Return JSON only." If still invalid, save `raw_model_response` and mark failed. |
| Daily cost cap hit | Reject with 429 `rate_limited`. Banner on `/upload`. |
| Network blip during upload | Browser retries via fetch retry helper (3 tries, exponential). |

## Concurrency

- Same document being edited in two tabs: `documents.updated_at` checked on PATCH; mismatch → 409 with "Document was modified elsewhere. Reload?".

## Storage failures

- R2 put fails → rollback D1 insert. Use try/catch with manual cleanup; no transactions across services.

## Security / abuse

- File upload: MIME sniff + size cap + per-user rate limit.
- Login: rate limit 5/min/IP; bcrypt cost factor 10.
- Path traversal: never use user input in R2 keys.
- XSS: SvelteKit auto-escapes; CSP header in `hooks.server.ts`.
- SQLi: only parameterized statements via `db.prepare(...).bind(...)`.

## Observability (minimal)

- `console.log` with structured JSON (Workers logs).
- `documents.error_message` for per-doc failures.
- Optional: `wrangler tail` during demo.

## What I'd add with 2× time (README item)

- Cloudflare Queues for extraction → resilient retries without blocking upload response.
- Sentry / Logflare for error aggregation.
- Image preprocessing pipeline (deskew via OpenCV WASM) for marginal docs.
- Vendor normalization ("Starbucks Coffee" → "Starbucks") via embedding similarity.
