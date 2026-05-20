# Module 12 — Edge Cases & Resilience — Tasks

> Source spec: [specs/12-edge-cases.md](../specs/12-edge-cases.md)
> Depends on: Module 01, 02, 03, 07, 08, 10.

## Assumptions
- Brief §4 requires us to *show we thought about* bad documents — handling can be imperfect but visible.
- Many edge cases are partly covered in earlier modules; this module is the "harden + verify" pass.

## Tasks

### T12.01 — Bad-document UX banner [P0]
**Description**: When `documents.status='needs_attention'` or all confidences ≈ 0, surface the banner from Module 04 and add an action: "Save anyway" or "Delete".
**Dependencies**: T04.06.
**Acceptance criteria**:
- [ ] Banner renders only when conditions match.
- [ ] "Save anyway" sets status to `reviewed`.
- [ ] "Delete" soft-deletes and routes to `/documents`.

### T12.02 — Upload-time corruption rejects [P0]
**Description**: Magic-byte sniff + size cap + page-count check fully wired (Module 01) with friendly error toasts.
**Dependencies**: T01.04, T01.05.
**Acceptance criteria**:
- [ ] 5 fixtures (corrupt JPEG, oversize PNG, encrypted PDF, 21-page PDF, renamed `.txt`) each produce the documented error code.
- [ ] User sees a readable toast, not a stack trace.

### T12.03 — Extractor timeout + retry [P0]
**Description**: Wrap model call with 30-second timeout + single retry on transient errors (Module 02 already plans this).
**Dependencies**: T02.09.
**Acceptance criteria**:
- [ ] Mocked persistent timeout → status `failed`, `error_message='extractor_timeout'`.
- [ ] UI on review page shows "Retry extraction" button.

### T12.04 — "Retry extraction" UI [P1]
**Description**: Button on review page (when `status IN ('failed','needs_attention')`) calls `POST /api/documents/:id/reextract`.
**Dependencies**: T08.03.
**Acceptance criteria**:
- [ ] Click triggers reextract; UI shows processing state and reloads on completion.
- [ ] `source='user'` rows preserved across reextract.

### T12.05 — Invalid model JSON → reprompt [P0]
**Description**: When the model returns non-JSON, reprompt once with the explicit instruction from the spec. If still invalid, persist `raw_model_response` and set status `failed`.
**Dependencies**: T02.03.
**Acceptance criteria**:
- [ ] Mock returning prose → reprompt fires.
- [ ] Two failures persist raw response and mark failed.

### T12.06 — Concurrent edit 409 [P1]
**Description**: PATCH checks `documents.updated_at` against client-provided `If-Match` header (or body field). Mismatch → 409 with "Document was modified elsewhere. Reload?".
**Dependencies**: T07.06.
**Acceptance criteria**:
- [ ] Two tabs editing the same doc: second save returns 409.
- [ ] UI shows reload prompt; no data loss surprise.

### T12.07 — R2 put failure rollback [P0]
**Description**: If R2 put throws after the `documents` row is inserted, delete the row and return 500. If D1 commit fails after R2 put, leave R2 object as orphan (acceptable).
**Dependencies**: T01.03, T09.02.
**Acceptance criteria**:
- [ ] Test injecting R2 failure leaves the table empty.
- [ ] Test injecting D1 failure logs the orphan key.

### T12.08 — Cost cap surfacing [P1]
**Description**: When extractor refuses for cost-cap reasons, the upload row is marked `failed` with `error_message='rate_limited'`; UI shows a banner: "Daily AI budget reached, try again later."
**Dependencies**: T02.08.
**Acceptance criteria**:
- [ ] Mocked cap → upload completes (file persisted) but extraction is skipped and labeled correctly.

### T12.09 — Security hardening verification [P0]
**Description**: Confirm CSP, parameterized SQL, no R2 key leakage to client, login rate limit, XSS auto-escape, HttpOnly cookies.
**Dependencies**: T08.06, T08.07, T07.04, T09.05.
**Acceptance criteria**:
- [ ] CSP header verified on every route.
- [ ] Code grep finds zero string-concatenated SQL.
- [ ] Browser dev tools show `HttpOnly; Secure; SameSite=Lax` on `sid`.

### T12.10 — Observability minimal [P2]
**Description**: Structured `console.log({ level, msg, ctx })` in error paths. `documents.error_message` populated for every failure. README mentions `wrangler tail` for the demo.
**Dependencies**: T01.03, T02.03.
**Acceptance criteria**:
- [ ] Triggering a failure produces a structured log line.
- [ ] `documents.error_message` non-null for that row.

### T12.11 — "What I'd do with 2× time" doc [P1]
**Description**: README section listing: Cloudflare Queues for background extraction; Sentry/Logflare; image preprocessing (deskew); vendor normalization via embeddings; FTS5 search; per-user organizations.
**Dependencies**: T11.08.
**Acceptance criteria**:
- [ ] README contains the list, each item with one-line rationale.

## Edge cases (the cases themselves — coverage matrix)

| Case (from spec) | Owning task | Test fixture |
|---|---|---|
| Rotated / skewed image | Model handles; no task | Sample 1 |
| Dark / blurry | T12.01 (banner) | Sample 2 |
| Not a receipt | T12.01 | Sample 3 (non-receipt) |
| Multi-receipt single image | Documented limitation | — |
| Foreign-language | Model handles | Sample with IDR/SGD |
| Handwritten | Low confidence path | — |
| Corrupt / encrypted / oversize file | T12.02 | 4 fixtures |
| Extractor timeout / invalid JSON | T12.03, T12.05 | mocked |
| Concurrent edit | T12.06 | unit test |
| R2 / D1 partial failure | T12.07 | unit test |
| Cost cap reached | T12.08 | mocked |
| Abuse vectors | T12.09 | review checklist |

## Open questions
- Whether to surface "Save anyway" as the default or as a secondary action when confidence is rock-bottom. Defaulting to primary; user can always discard.
- The `updated_at` optimistic-concurrency strategy needs the column (Module 07 open question). Aligned answer: add the column.
