# Module 09 — R2 File Storage — Tasks

> Source spec: [specs/09-storage-bucket.md](../specs/09-storage-bucket.md)
> Depends on: Module 11 (wrangler binding), Module 10 (auth for access control).

## Assumptions
- Bucket: private R2, binding `BUCKET`.
- Prefixes: `uploads/{user_id}/{document_id}.{ext}` and `derived/{document_id}/page-N.png`.
- Default file access is proxy-through-Worker; signed URL is a future swap.
- Lifecycle cleanup is manual in MVP.

## Tasks

### T09.01 — R2 helper module [P0]
**Description**: `src/lib/server/r2.ts` exposing `putUpload(env, userId, docId, ext, body, contentType)`, `getUpload(env, key)`, `putDerived(env, docId, page, body)`, `getDerived(env, docId, page)`, `deletePrefix(env, prefix)`.
**Dependencies**: T00.03.
**Acceptance criteria**:
- [ ] Each helper called from at least one endpoint successfully.
- [ ] Keys constructed only via these helpers; no raw string keys elsewhere.

### T09.02 — Upload write path [P0]
**Description**: `POST /api/documents` streams body to `putUpload`. ContentType set explicitly.
**Dependencies**: T01.03, T09.01.
**Acceptance criteria**:
- [ ] R2 object exists with the expected MIME after upload.
- [ ] R2 put failure rolls back the inserted `documents` row (per spec, manual cleanup).

### T09.03 — File access endpoint `/api/files/:id` [P0]
**Description**: Look up doc, verify ownership, fetch from R2, stream back with correct `Content-Type`.
**Dependencies**: T07.04, T09.01.
**Acceptance criteria**:
- [ ] Owner gets 200 with the bytes.
- [ ] Non-owner gets 404.
- [ ] Soft-deleted doc returns 404.

### T09.04 — Derived rasterization storage [P1]
**Description**: When PDFs are rasterized in Module 02, store PNG pages under `derived/{document_id}/page-N.png`.
**Dependencies**: T02.05, T09.01.
**Acceptance criteria**:
- [ ] Pages 1–5 persisted with correct keys.
- [ ] Subsequent reextract overwrites the same keys.

### T09.05 — Filename sanitization [P0]
**Description**: User-supplied filenames never used in keys; only the generated `document_id`. Original filename stored in `documents.original_filename` for display only.
**Dependencies**: T01.03.
**Acceptance criteria**:
- [ ] Code review confirms no `userFilename` substring appears in any R2 key construction.

### T09.06 — Manual lifecycle docs [P2]
**Description**: README section explaining how to run `wrangler r2 object delete` for `derived/*` older than 7 days and for `uploads/*` of soft-deleted docs older than 30 days. Automation deferred.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] README section present with copy-paste commands.

## Edge cases
- R2 put fails after D1 insert → endpoint catches, deletes the D1 row, returns 500.
- D1 commit fails after R2 put → orphan R2 object; documented as acceptable; cleaned up by lifecycle pass.
- Concurrent reextract → derived page files overwritten safely (last write wins).
- Worker timeout while streaming large file → browser retries; idempotent because `document_id` already exists.

## Open questions
- Whether to switch to signed URLs (15 min TTL) for direct browser fetches in MVP. Default: no (proxy through Worker), simpler and one less code path.
- R2 region choice: leave to Cloudflare defaults unless infra has a preference.
