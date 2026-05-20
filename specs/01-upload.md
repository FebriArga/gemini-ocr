# Module 01 — Document Upload

Maps to brief requirement #1.

## Goal

User can drop or pick one or more files (JPG/PNG/PDF). Each file is persisted to R2, a `documents` row is created with `status = 'processing'`, and extraction kicks off.

## UX

- Route: `/upload`
- Drag-and-drop zone + file picker (accept `image/jpeg,image/png,application/pdf`)
- Per-file row with: filename, size, thumbnail (image) or PDF icon, progress bar, status (queued → uploading → processing → done / failed), and a link to the review page once `document_id` returns.
- Multi-file: client uploads sequentially (not parallel) to avoid Worker CPU bursts.
- Total per-file cap: **10 MB**. PDFs > 5 pages → only first 5 pages processed (warn user).

## Client contract

```ts
POST /api/documents
Content-Type: multipart/form-data
Body: file=<binary>
Resp 202: { document_id: string, status: 'processing' }
Resp 400: { error: 'unsupported_mime' | 'too_large' | 'corrupt' }
```

## Server flow (`POST /api/documents`)

1. Auth check → 401 if no session.
2. Read multipart, validate MIME (sniff magic bytes, not just header) + size.
3. Generate `document_id = ulid()`.
4. Stream body to R2 at key `uploads/{user_id}/{document_id}.{ext}`.
5. `INSERT INTO documents (id, user_id, r2_key, mime, size, original_filename, status, created_at) VALUES (..., 'processing', ...)`.
6. Inline call to `extract(document_id)` (see `02-ocr-extraction.md`).
   - Wrap in `try/catch` — on failure, update `status='failed'`, store `error_message`, still return 202 so client can show the failed state.
7. Respond 202 with `document_id`.

## Validation rules

| Rule | Action on fail |
|---|---|
| MIME ∉ {jpeg, png, pdf} | 400 `unsupported_mime` |
| Size > 10 MB | 400 `too_large` |
| PDF page count > 20 | 400 `too_many_pages` (5 page processing cap is silent warning, > 20 is hard reject) |
| Magic-byte sniff disagrees with header | 400 `corrupt` |

## Non-goals

- Resumable uploads (tus). Single-shot only.
- Image pre-processing (deskew/denoise) on client. Done server-side if at all.

## Open questions

- Should the same file uploaded twice deduplicate? **Default: no** (allow re-uploads, different `document_id`). Add `sha256` column for future dedupe.
