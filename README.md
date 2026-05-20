# Smart Document Reader

A web app that reads receipts and invoices via OCR + AI, lets a human review/correct the result, persists everything to Cloudflare D1, and exports to CSV.

Built for the **PT Superbrands International — AI Native Fullstack Developer** technical test (May 2026).

---

## Stack & approach

| Layer | Choice | Why |
|---|---|---|
| Fullstack | **SvelteKit 2** on `@sveltejs/adapter-cloudflare` | One repo, one deploy, native D1/R2 bindings, smaller bundle than Next.js → faster Worker cold start. |
| Runtime | **Cloudflare Workers** | Required by brief. |
| Database | **Cloudflare D1** (SQLite) | Required by brief. |
| Object storage | **Cloudflare R2** | Same account, zero egress, S3-compatible. |
| OCR/AI | **Gemini 2.5 Flash** vision, single-pass: image/PDF → structured JSON + per-field confidence | One call beats `OCR engine → LLM` two-stage in latency (3–6 s vs 5–10 s), cost (~$0.003/doc), and accuracy (model sees layout). Trade-off accepted: vendor lock-in, mitigated by `Extractor` interface for swap. |
| Auth | Session cookie + bcryptjs, table-backed sessions | Minimal — single demo user. |
| Validation | Zod (shared client + server) | One source of truth. |
| Styling | Tailwind CSS + component classes | Fast, no design system bikeshed. |

Full per-module specs and task plans live in [`specs/`](specs/) and [`tasks/`](tasks/).

---

## Live URL & demo credentials

> Fill in after `wrangler deploy`:
>
> **URL**: `https://smart-doc-reader.feb-test-ocr.workers.dev/`
> **Email**: `demo@superbrands.test`
> **Password**: `Demo!Pass2026`

Sample receipts in [`samples/`](samples/) — drag any into the upload zone.

---

## Setup (first run)

```bash
# 1. Install deps
npm install

# 2. Provision Cloudflare resources
wrangler login
wrangler d1 create smart-doc-reader            # copy the database_id into wrangler.toml
wrangler r2 bucket create smart-doc-reader

# 3. Secrets
wrangler secret put GEMINI_API_KEY             # paste your Google AI Studio key

# 4. Apply migrations
npm run migrate:local                          # for `npm run dev`
npm run migrate:remote                         # for production

# 5. Deploy
npm run deploy
```

Local dev: `npm run dev` boots a local Miniflare-backed instance with D1 + R2 emulation.

---

## Repo layout

```
.
├── migrations/                 # D1 SQL migrations (sequential)
├── samples/                    # sample receipts for review
├── specs/                      # per-module specs
├── tasks/                      # per-module task plans
├── scripts/hash-password.mjs   # one-off helper for seed users
├── src/
│   ├── app.html, app.d.ts, app.css
│   ├── hooks.server.ts         # auth + security headers
│   ├── lib/
│   │   ├── schemas.ts          # shared Zod schemas
│   │   ├── uploader.ts         # client-side upload queue
│   │   ├── components/         # ConfidenceBar, Header
│   │   └── server/
│   │       ├── db.ts, r2.ts, csv.ts
│   │       ├── api/            # error envelope, validation
│   │       ├── auth/           # password, session, guard
│   │       ├── extract/        # extractor interface, gemini impl, prompt, confidence, sanity checks
│   │       ├── repo/           # documents, fields, items, users, sessions
│   │       └── upload/         # sniff, pdfMeta, sha
│   └── routes/
│       ├── +layout.{svelte,server.ts}, +page.svelte
│       ├── login/              # session-cookie auth
│       ├── upload/             # multi-file upload UI
│       ├── documents/          # list + filter + CSV export
│       ├── review/[id]/        # 2-pane review form
│       └── api/
│           ├── auth/{login,logout,me}
│           ├── documents/      # POST upload, GET list, [id] GET/PATCH/DELETE, [id]/reextract
│           ├── files/[id]      # owner-scoped R2 stream
│           └── export/csv      # streamed CSV
├── tailwind.config.js, postcss.config.js, components.json
├── svelte.config.js, vite.config.ts, tsconfig.json
├── wrangler.toml
└── package.json
```

---

## Module map (spec ↔ tasks ↔ code)

| Module | Spec | Tasks | Implementation root |
|---|---|---|---|
| 00 Overview / scaffold | [spec](specs/00-overview.md) | [tasks](tasks/00-overview.md) | `package.json`, `svelte.config.js`, `wrangler.toml` |
| 01 Upload | [spec](specs/01-upload.md) | [tasks](tasks/01-upload.md) | `src/routes/upload/`, `src/routes/api/documents/+server.ts`, `src/lib/server/upload/` |
| 02 OCR + AI extraction | [spec](specs/02-ocr-extraction.md) | [tasks](tasks/02-ocr-extraction.md) | `src/lib/server/extract/` |
| 03 Review & correction | [spec](specs/03-review-correction.md) | [tasks](tasks/03-review-correction.md) | `src/routes/review/[id]/` |
| 04 Confidence & validation | [spec](specs/04-confidence-validation.md) | [tasks](tasks/04-confidence-validation.md) | `src/lib/server/extract/confidence.ts`, `src/lib/components/ConfidenceBar.svelte` |
| 05 Documents list | [spec](specs/05-documents-list.md) | [tasks](tasks/05-documents-list.md) | `src/routes/documents/`, `repo/documents.ts: listDocuments` |
| 06 Export | [spec](specs/06-export.md) | [tasks](tasks/06-export.md) | `src/routes/api/export/csv/`, `src/lib/server/csv.ts` |
| 07 D1 schema | [spec](specs/07-database-schema.md) | [tasks](tasks/07-database-schema.md) | `migrations/`, `src/lib/server/repo/` |
| 08 API contract | [spec](specs/08-api-contract.md) | [tasks](tasks/08-api-contract.md) | `src/routes/api/`, `src/lib/server/api/` |
| 09 R2 storage | [spec](specs/09-storage-bucket.md) | [tasks](tasks/09-storage-bucket.md) | `src/lib/server/r2.ts`, `src/routes/api/files/[id]/` |
| 10 Auth | [spec](specs/10-auth.md) | [tasks](tasks/10-auth.md) | `src/lib/server/auth/`, `src/hooks.server.ts`, `src/routes/login/` |
| 11 Deployment | [spec](specs/11-deployment.md) | [tasks](tasks/11-deployment.md) | `wrangler.toml`, `package.json` scripts, this README |
| 12 Edge cases | [spec](specs/12-edge-cases.md) | [tasks](tasks/12-edge-cases.md) | mostly woven into 01/02/03 |

---

## Handling low accuracy

OCR is never 100%. The UI is built around that:

1. **Per-field confidence** is returned by Gemini Flash and persisted as a 0..1 score on every `extracted_fields` row.
2. **Visual cues**: yellow border for medium confidence (0.5–0.84), red border + "needs review" pill for low (< 0.5 or null).
3. **Sanity checks** run server-side after extraction:
   - `subtotal + tax ≈ total` (±1% / ±0.01)
   - `sum(items.line_total) ≈ subtotal`
   - `invoice_date` more than 1 day in the future
   - currency must be ISO 4217
   - `total > 0`
   - all-fields-null → status `needs_attention`, banner shown
4. **Edit-then-save** writes a `source='user'` row alongside the `source='ai'` row; a "Reset to AI" button restores from the AI snapshot.
5. **Re-extract** button on the review page; re-runs Gemini and replaces only `source='ai'` rows.
6. **Failed extractions** show a clear banner with the error code (timeout, invalid JSON, cost cap, etc.) and a retry button.

---

## AI workflow log (per brief §5)

| Tool | Where I used it | Why |
|---|---|---|
| Claude (Sonnet/Opus) | Spec authoring (`specs/*.md`), task breakdown (`tasks/*.md`), all source files | The bulk of design + implementation. |
| Gemini 2.5 Flash | Runtime extractor (Cloudflare Worker calls Gemini per uploaded document) | Vision LLM does OCR + structured extraction + confidence in a single API call. |
| bcryptjs (local node) | Generated the demo-user password hash for migration `0002`. | Avoids shipping a placeholder hash. |

### Decisive prompt (the one I'll be asked about at interview)

```
You are an OCR + extraction agent for financial documents (receipts, invoices).
Read the attached document and return JSON ONLY matching this schema:
<the JSON shape from src/lib/schemas.ts EXTRACTION_OUTPUT_SCHEMA_JSON>

Rules:
- If a field is not visible or you are unsure, set value=null and confidence < 0.5.
- Dates must be ISO 8601 (yyyy-mm-dd). Convert from any locale.
- Currency must be ISO 4217 (USD, IDR, SGD, EUR, ...). Infer from symbols if needed.
- Amounts are decimal numbers, no thousands separator (e.g. 1234.50 not "1.234,50").
- Do not invent line items. If items unclear, return [].
- If the document is not a receipt/invoice, set document_type="unknown" and set every confidence to 0.
- Return JSON only. No prose, no markdown fences, no comments.
```

Why this prompt:
- **Schema-in-the-prompt** with explicit nullability — gives the model an unambiguous contract instead of guessing.
- **Per-field confidence** lets us flag uncertain fields server-side without re-asking the model.
- **"document_type=unknown + all confidences 0"** is a deterministic signal for "this isn't a receipt" — exercised by the sanity check in `confidence.ts`.
- **"No markdown fences"** is empirically necessary; without it Flash often wraps output in ```json blocks.
- One retry with `"Your previous output was invalid. Return JSON only."` recovers most edge cases without ballooning cost.

The prompt source of truth is [`src/lib/server/extract/prompt.ts`](src/lib/server/extract/prompt.ts).

---

## Assumptions taken

- **Single demo user**; no multi-tenant logic. Brief leaves auth open; this keeps focus on the AI-graded portion.
- **Inline extraction** (no Cloudflare Queues) — keeps latency-visible work in one Worker invocation. With 2× time I'd move to Queues for resilience.
- **PDFs ≤ 20 pages, ≤ 10 MB per file.** First 5 pages processed (currently passed directly to Gemini, which accepts PDF; rasterization helper is in place for future model swaps).
- **Money stored as `REAL`** (acceptable for receipts under \$1M; integer cents is a follow-up).
- **CSV is the canonical export.** JSON/XLSX are stretch.
- **No image preprocessing** (deskew/denoise) at upload; Gemini handles rotation natively.

---

## With 2× more time I'd add

- **Cloudflare Queues** for background extraction → resilient retries without blocking the upload response.
- **Image preprocessing** (deskew via OpenCV WASM) for marginal docs.
- **Vendor normalization** ("Starbucks Coffee" → "Starbucks") via embedding similarity, persistent across documents.
- **Sentry / Logflare** for error aggregation; today errors go to `documents.error_message` + `wrangler tail`.
- **D1 FTS5** for the search box (currently `LIKE`; fine to ~1k docs).
- **Per-user organizations + roles** + audit log of edits.
- **XLSX and JSON exports** wired (already planned, deferred under deadline).
- **Tesseract.js fallback extractor** behind `EXTRACTOR=tesseract` env var.

---

## Useful commands

```bash
npm run dev               # local dev (Miniflare D1/R2)
npm run check             # type-check
npm test                  # vitest unit tests
npm run build             # build for Workers
npm run deploy            # build + wrangler deploy
npm run migrate:local     # apply migrations to local D1
npm run migrate:remote    # apply migrations to production D1
wrangler tail             # live Worker logs
```
