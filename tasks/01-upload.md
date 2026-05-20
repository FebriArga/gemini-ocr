# Module 01 — Upload — Tasks

> Source spec: [specs/01-upload.md](../specs/01-upload.md)
> Depends on: Module 00 (bootstrap), Module 07 (DB schema), Module 09 (R2), Module 10 (auth), Module 02 (extractor — called inline).

## Assumptions
- Per-file cap 10 MB; PDFs > 5 pages processed first 5 only; PDFs > 20 pages hard-rejected.
- Allowed MIMEs: `image/jpeg`, `image/png`, `application/pdf`.
- Uploads are sequential client-side (one file at a time).
- Same file uploaded twice creates two `documents` rows (no dedupe in MVP); `sha256` column reserved for future use.

## Tasks

### T01.01 — Build `/upload` page UI [P0]
**Description**: Drag-and-drop zone + file picker. Per-file row showing filename, size, thumbnail/icon, progress bar, status pill, and a "Review" link once `document_id` is returned.
**Dependencies**: T00.05.
**Acceptance criteria**:
- [ ] Drag-and-drop accepts files; picker accepts same MIME set.
- [ ] Image files show inline thumbnail; PDFs show a PDF icon.
- [ ] Each row updates through states: queued → uploading → processing → done/failed.
- [ ] On done, "Review" link points at `/review/{document_id}`.

### T01.02 — Client uploader with sequential queue [P0]
**Description**: Client utility that takes a `FileList`, uploads one at a time to `POST /api/documents`, tracks per-file progress via `XMLHttpRequest` (or fetch with stream).
**Dependencies**: T01.01.
**Acceptance criteria**:
- [ ] Files upload one at a time, not in parallel.
- [ ] Progress bar updates from 0 → 100%.
- [ ] Network error on one file does not abort the rest of the queue.

### T01.03 — Server endpoint `POST /api/documents` [P0]
**Description**: Multipart handler that auth-checks, validates, streams to R2, inserts `documents` row, kicks off inline extraction, returns 202 with `document_id`.
**Dependencies**: T07.x (schema), T09.x (R2 helpers), T10.x (auth middleware), T02.x (`extract()` function).
**Acceptance criteria**:
- [ ] 401 when no session.
- [ ] 400 `unsupported_mime` when MIME not in allow-list (header check + magic-byte sniff).
- [ ] 400 `too_large` when body > 10 MB.
- [ ] 400 `too_many_pages` when PDF page count > 20.
- [ ] 400 `corrupt` when magic bytes disagree with declared MIME.
- [ ] On success: row inserted with `status='processing'`, R2 object exists at `uploads/{user_id}/{document_id}.{ext}`, response is 202 with `{ document_id, status: 'processing' }`.
- [ ] Inline extraction failure flips `status='failed'` and stores `error_message`, but the endpoint still responds 202.

### T01.04 — Magic-byte sniff helper [P0]
**Description**: `sniffMime(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'application/pdf' | null` based on file signatures.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] Returns correct MIME for valid JPEG, PNG, PDF samples.
- [ ] Returns `null` for a zero-byte buffer and for a renamed `.txt → .png`.
- [ ] Unit-tested with at least 5 fixtures.

### T01.05 — PDF page-count check [P1]
**Description**: Use `pdf.js` (or `pdfjs-dist` headless) inside the Worker to read page count without rendering.
**Dependencies**: T01.03.
**Acceptance criteria**:
- [ ] Returns page count for a known 3-page PDF.
- [ ] Throws → caller maps to 400 `corrupt` (or `pdf_encrypted` if encryption detected).

### T01.06 — Multi-upload UX polish [P1]
**Description**: Persistent toast / banner aggregating "3 of 5 done" state. Allow per-row retry on failure.
**Dependencies**: T01.01, T01.02.
**Acceptance criteria**:
- [ ] Aggregate counter updates as each file completes.
- [ ] "Retry" button on failed row re-uploads only that file.

### T01.07 — Sample receipts checked in [P1]
**Description**: Add 2–3 sample receipts/invoices (PNG + PDF) under `samples/`, referenced from README.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] At least 2 PNG and 1 PDF sample present.
- [ ] Files small (< 1 MB each); sensitive data redacted.

## Edge cases
- File renamed from `.txt` to `.png` → magic-byte sniff rejects.
- 10.000001 MB file → rejected as `too_large`.
- PDF with 6 pages → accepted; only first 5 sent to extractor; `documents.warnings += "truncated_to_5_pages"`.
- PDF password-protected → caught in T01.05; status `failed`, `error_message='pdf_encrypted'`.
- Network drop mid-upload → client retries up to 3 times with exponential backoff (covered in T12.x).

## Open questions
- The spec does not specify whether re-uploading the same file should be silently deduped. Default chosen: no dedupe in MVP. Confirm if behavior should change.
- Per-user upload quota beyond 20 / minute rate limit (Module 08) is not specified.
