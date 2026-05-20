# Smart Document Reader — Tasks

Implementation-ready task breakdown derived from [`specs/`](../specs/). One file per module; same numbering.

## How to read this

- Each task is tagged **P0 / P1 / P2**.
  - **P0** — must ship for MVP. Blocks the brief's minimum requirements.
  - **P1** — should ship if pace allows. Lifts product quality (UX, resilience, polish).
  - **P2** — nice-to-have / bonus. Stretch items, dev-only fallbacks, CI niceties.
- Tasks include explicit **Dependencies**, **Acceptance criteria**, **Edge cases**, and **Open questions** where the spec is silent.
- Wording is intentionally implementation-ready; no invented requirements.

## Suggested build order (critical path)

1. [00 — Overview / bootstrap](00-overview.md) → scaffold app + tooling
2. [07 — D1 schema](07-database-schema.md) → migrations and repository helpers
3. [10 — Auth](10-auth.md) → login + sessions
4. [09 — R2 storage](09-storage-bucket.md) → file put/get helpers
5. [08 — API contract](08-api-contract.md) → error envelope, security headers, route shells
6. [01 — Upload](01-upload.md) → upload page + endpoint
7. [02 — OCR + AI extraction](02-ocr-extraction.md) → the AI-graded module
8. [04 — Confidence & validation](04-confidence-validation.md) → flags persisted with extraction
9. [03 — Review & correction](03-review-correction.md) → human-in-the-loop UI
10. [05 — Documents list & filter](05-documents-list.md) → list + filters
11. [06 — Export](06-export.md) → CSV first, JSON/XLSX bonus
12. [11 — Deployment](11-deployment.md) → provision + deploy + README
13. [12 — Edge cases](12-edge-cases.md) → hardening pass, fixture testing, README "2× time" section

## Module index

| # | File | Focus |
|---|---|---|
| 00 | [00-overview.md](00-overview.md) | Scaffolding, tooling, repo layout |
| 01 | [01-upload.md](01-upload.md) | Upload UI + endpoint + MIME sniff |
| 02 | [02-ocr-extraction.md](02-ocr-extraction.md) | Extractor interface, Gemini impl, persistence |
| 03 | [03-review-correction.md](03-review-correction.md) | Two-pane review UI, dirty tracking, PATCH |
| 04 | [04-confidence-validation.md](04-confidence-validation.md) | Confidence bucketing + sanity checks |
| 05 | [05-documents-list.md](05-documents-list.md) | List, filter, search, pagination, bulk select |
| 06 | [06-export.md](06-export.md) | CSV stream + JSON/XLSX bonus |
| 07 | [07-database-schema.md](07-database-schema.md) | D1 migrations + repository functions |
| 08 | [08-api-contract.md](08-api-contract.md) | Endpoints, errors, validation, rate limit |
| 09 | [09-storage-bucket.md](09-storage-bucket.md) | R2 helpers, file access, sanitization |
| 10 | [10-auth.md](10-auth.md) | bcrypt, sessions, login UI, hook |
| 11 | [11-deployment.md](11-deployment.md) | Provision, secrets, deploy, README |
| 12 | [12-edge-cases.md](12-edge-cases.md) | Hardening + edge-case coverage matrix |

## Priority summary (counts per file)

Open each file to see the per-task tags. Roughly: P0 = the green-light demo, P1 = polish + resilience, P2 = bonus + future work.
