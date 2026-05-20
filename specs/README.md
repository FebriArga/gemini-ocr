# Smart Document Reader — Specs

Module specs derived from `Brief_Technical_Test (AI Native Fullstack Developer).pdf`. Read in this order:

1. [00-overview.md](00-overview.md) — system summary, stack, end-to-end flow
2. [01-upload.md](01-upload.md) — document upload
3. [02-ocr-extraction.md](02-ocr-extraction.md) — OCR + AI extraction (the AI-heavy module)
4. [03-review-correction.md](03-review-correction.md) — human review UI
5. [04-confidence-validation.md](04-confidence-validation.md) — confidence flags + sanity checks
6. [05-documents-list.md](05-documents-list.md) — list, filter, search
7. [06-export.md](06-export.md) — CSV (+ JSON/XLSX bonus)
8. [07-database-schema.md](07-database-schema.md) — D1 tables
9. [08-api-contract.md](08-api-contract.md) — REST endpoints + errors
10. [09-storage-bucket.md](09-storage-bucket.md) — R2 layout & access
11. [10-auth.md](10-auth.md) — minimal session auth
12. [11-deployment.md](11-deployment.md) — Wrangler, repo layout, env
13. [12-edge-cases.md](12-edge-cases.md) — bad docs, AI failures, abuse

## Framework choice (TL;DR)

- **Fullstack: SvelteKit on Cloudflare Workers** (`@sveltejs/adapter-cloudflare`). One repo, one deploy, native D1/R2 bindings, smaller bundle than Next.js → faster cold start.
- **DB: Cloudflare D1** (required by brief).
- **Files: Cloudflare R2** (same account, zero egress).
- **OCR/AI: Gemini 2.x Flash** vision call as single-pass extractor; Tesseract.js fallback for dev.

Runner-up if the team prefers React: Next.js + OpenNext Cloudflare adapter.
