# Smart Document Reader — System Spec (Overview)

> Source brief: `Brief_Technical_Test (AI Native Fullstack Developer).pdf`
> Owner: PT Superbrands International — AI Native Fullstack Developer take-home.

## 1. Product summary

A web app that ingests financial documents (receipts / invoices) as image or PDF, extracts structured fields via OCR + LLM, lets a human review/correct the result, persists everything to D1, and exports to CSV.

Reference inspiration: dext.com. Not a clone — only the core flow.

## 2. Stack (locked by brief + my choices)

| Layer | Choice | Notes |
|---|---|---|
| Hosting / Runtime | **Cloudflare Workers** | Single deploy, native bindings for D1 + R2. |
| Fullstack framework | **SvelteKit** + `@sveltejs/adapter-cloudflare` | SSR pages + `+server.ts` API routes in one repo. Smaller bundle than Next.js → faster Worker cold start. |
| Database | **Cloudflare D1** (SQLite) | Required by brief. Schema in `07-database-schema.md`. |
| Object storage | **Cloudflare R2** | Same account, zero egress, S3-compatible. Stores original upload bytes. |
| OCR / AI | **Gemini 2.x Flash** (vision) as single-pass extractor, with **Tesseract.js** fallback for offline/dev | One call image→structured JSON with confidence. See `02-ocr-extraction.md`. |
| Auth | **Single demo user, session cookie + bcrypt password** | Brief asks for login creds in submission. Minimal, not the focus of grading. |
| Validation | **Zod** | Shared schemas between client form and server handlers. |
| Styling | **Tailwind CSS + shadcn-svelte** | Fast, looks clean, low-bikeshed. |

### Why SvelteKit-fullstack instead of split frontend+backend

- One repo, one deploy, one auth cookie — fewer CORS / env-var headaches under a 3-day deadline.
- SvelteKit's `+server.ts` endpoints map 1:1 to REST routes; can still be consumed by a mobile/3rd-party client later.
- `event.platform.env` exposes D1 + R2 + secrets cleanly inside both load functions and endpoints.
- Smaller JS payload than Next.js → better UX on first paint, cheaper Worker CPU.

## 3. Modules (one spec file each)

| # | Module | File |
|---|---|---|
| 01 | Document upload | `01-upload.md` |
| 02 | OCR + AI extraction | `02-ocr-extraction.md` |
| 03 | Review & correction UI | `03-review-correction.md` |
| 04 | Confidence & validation flags | `04-confidence-validation.md` |
| 05 | Documents list & filter | `05-documents-list.md` |
| 06 | Export (CSV + bonus) | `06-export.md` |
| 07 | D1 database schema | `07-database-schema.md` |
| 08 | API contract | `08-api-contract.md` |
| 09 | R2 file storage | `09-storage-bucket.md` |
| 10 | Auth (minimal) | `10-auth.md` |
| 11 | Deployment & env | `11-deployment.md` |
| 12 | Error handling & edge cases | `12-edge-cases.md` |

## 4. End-to-end flow

```
[Browser]
  └─ /upload page  →  POST multipart  →  /api/documents (Worker)
                                          ├─ stream file → R2 (key = doc_id)
                                          ├─ INSERT documents row (status=processing)
                                          └─ enqueue extraction job (await, single Worker invoke)
                                                └─ /api/extract  → Gemini Flash vision → structured JSON
                                                      └─ UPDATE document + INSERT extracted_fields, line_items
  ←  202 { document_id }
  └─ /review/[id]  → SSR load → editable form → PATCH /api/documents/:id
  └─ /documents    → SSR list w/ filter
  └─ /export?...   → streamed CSV
```

## 5. Out-of-scope (for the 3-day window)

- Multi-tenant / org roles
- Background queues (Cloudflare Queues) — extraction runs inline; documented as a "what I'd do with 2× time" item
- Bulk PDF page-splitting beyond first 5 pages
- Mobile-native app
- i18n

## 6. Grading mapping (brief §6)

| Category | Weight | Where it shows up |
|---|---|---|
| AI Proficiency | 35% | `02-ocr-extraction.md`, `04-confidence-validation.md`, README prompt log |
| Fullstack & Security | 20% | `07`, `08`, `10`, `11` |
| Product Design (UX/UI) | 20% | `03`, `05` |
| Pace & Resilience | 15% | Module slicing here = MVP-first, bonus-last |
| Problem Solving | 10% | `12-edge-cases.md` |
