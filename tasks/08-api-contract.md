# Module 08 — API Contract — Tasks

> Source spec: [specs/08-api-contract.md](../specs/08-api-contract.md)
> Depends on: Module 07 (schema), Module 10 (auth), Module 09 (R2), Module 02 (extractor).

## Assumptions
- All endpoints are SvelteKit `+server.ts` under `src/routes/api/`.
- JSON unless noted; session cookie auth.
- Error envelope: `{ error, message, issues? }`.
- Rate limits enforced server-side, per spec.

## Tasks

### T08.01 — Shared error helper [P0]
**Description**: `errorResponse(code, status, message?, issues?)` returning the envelope.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] Used by every endpoint for non-2xx.
- [ ] Sets `Content-Type: application/json`.

### T08.02 — Auth endpoints [P0]
**Description**: Implement `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Login verifies bcrypt and issues a session cookie.
**Dependencies**: T10.x.
**Acceptance criteria**:
- [ ] Login with valid creds → 200 + `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax; Path=/`.
- [ ] Login with bad creds → 401 `unauthenticated`.
- [ ] Logout → 204 with `Set-Cookie` clearing `sid`.
- [ ] `/api/auth/me` returns user when authed, 401 otherwise.

### T08.03 — Documents CRUD [P0]
**Description**: `POST /api/documents` (upload), `GET /api/documents`, `GET /api/documents/:id`, `PATCH /api/documents/:id`, `DELETE /api/documents/:id`, `POST /api/documents/:id/reextract`.
**Dependencies**: T01.03, T05.02, T07.04, T02.x.
**Acceptance criteria**:
- [ ] Endpoint contracts match spec exactly (request/response shapes, status codes).
- [ ] `GET /api/documents/:id` returns `{ document, fields, items, file_url }`.
- [ ] `PATCH` returns canonical merged result.
- [ ] `DELETE` soft-deletes; subsequent GET returns 404.
- [ ] `reextract` re-runs extractor, replaces `source='ai'` rows, leaves `source='user'` rows untouched.

### T08.04 — Export endpoints [P0]
**Description**: `GET /api/export/csv|json|xlsx` per Module 06.
**Dependencies**: T06.02, T06.06, T06.07.
**Acceptance criteria**:
- [ ] Routes wired; auth enforced; filters respected.

### T08.05 — File access endpoint [P0]
**Description**: `GET /api/files/:document_id` — proxies R2 bytes (or 302 to signed URL) after ownership check.
**Dependencies**: T09.x.
**Acceptance criteria**:
- [ ] User can fetch their own document file.
- [ ] Wrong-owner request returns 404.
- [ ] `Cache-Control: private, max-age=60` (avoid stale; allow brief browser cache for reload).

### T08.06 — Security headers in `hooks.server.ts` [P0]
**Description**: Set CSP, X-Content-Type-Options, Referrer-Policy, HSTS on every response.
**Dependencies**: T00.04.
**Acceptance criteria**:
- [ ] Header verification test passes for `/upload`, `/documents`, `/api/auth/me`.
- [ ] CSP allows R2 image URLs.

### T08.07 — Rate limiting [P1]
**Description**: Per-spec limits on `/api/auth/login` (5/min/IP), `/api/documents` POST (20/min/user), `/api/documents/:id/reextract` (5/min/user), `/api/export/*` (10/min/user). MVP: D1-backed `rate_limits(key, window_start, count)` table.
**Dependencies**: T07.01.
**Acceptance criteria**:
- [ ] Exceeding limit → 429 `rate_limited`.
- [ ] Counter resets on the next window.
- [ ] Keys include user_id where applicable, IP for login.

### T08.08 — Zod validation middleware [P0]
**Description**: Helper `validate(schema)` for request bodies and query params. Returns 422 `validation` with Zod issues on failure.
**Dependencies**: T02.01.
**Acceptance criteria**:
- [ ] PATCH body validated.
- [ ] List query params validated (date format, status enum).
- [ ] Issues array round-trips on the client for inline form errors.

### T08.09 — Cookie config + secure defaults [P0]
**Description**: Cookie settings centralized: `HttpOnly`, `Secure` (in prod), `SameSite=Lax`, `Path=/`, max-age aligned with session expiry.
**Dependencies**: T10.x.
**Acceptance criteria**:
- [ ] Cookies inspectable in browser dev tools with these flags.
- [ ] In local dev, `Secure` flag dropped automatically.

## Edge cases
- Multipart upload size > Worker limit (100 MB free tier): spec caps at 10 MB upstream so we never hit this; still document.
- Long-running extractor inside `POST /api/documents` could exceed Worker CPU. Documented mitigation in Module 12: switch to Cloudflare Queues with 2× time.
- Replay attack on session cookie: mitigated by Secure + HttpOnly + 7-day TTL with sliding refresh; no nonce in MVP.

## Open questions
- Whether to expose a `GET /api/documents/:id/raw` for the raw model response. Spec leaves it as server-only; default: not exposed.
