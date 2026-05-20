# Module 08 — API Contract

All routes are SvelteKit `+server.ts` endpoints under `src/routes/api/`. JSON unless noted. Auth = session cookie; 401 if missing/expired.

## Auth

```
POST   /api/auth/login         { email, password }                 → 200 set-cookie | 401
POST   /api/auth/logout                                            → 204 clear-cookie
GET    /api/auth/me                                                → 200 { user } | 401
```

## Documents

```
POST   /api/documents          multipart file=<binary>             → 202 { document_id, status:'processing' }
GET    /api/documents          ?from&to&vendor&status&q&cursor&limit → 200 { items: [...], next_cursor }
GET    /api/documents/:id                                           → 200 { document, fields, items, file_url }
PATCH  /api/documents/:id      { vendor, invoice_date, ... , items[] } → 200 { document, fields, items }
DELETE /api/documents/:id                                           → 204  (soft delete)
POST   /api/documents/:id/reextract                                 → 202 { status:'processing' }   (re-run AI)
```

### `GET /api/documents/:id` response shape
```ts
{
  document: { id, status, document_type, doc_confidence, warnings[], created_at, ... },
  fields: { vendor: {value, confidence, needs_review, validation_warning, source}, ...},
  items: [{ id, position, description, qty, unit_price, line_total, confidence }, ...],
  file_url: "https://..." // R2 signed URL, 15 min TTL
}
```

## Export

```
GET /api/export/csv  ?ids=a,b | ?from&to&vendor&status   (&mode=items)   → text/csv (stream)
GET /api/export/json ?ids=...                                            → application/json
GET /api/export/xlsx ?ids=...                                            → xlsx
```

## R2 file access

```
GET /api/files/:document_id                                              → 302 → signed R2 URL
```
Server-side check that the requester owns the document. We never expose R2 keys to the browser.

## Error envelope

All non-2xx responses:
```json
{ "error": "code_in_snake_case", "message": "human readable", "issues"?: [...] }
```

Standard codes:
- `unauthenticated` (401)
- `forbidden` (403)
- `not_found` (404)
- `validation` (422) — `issues` is the Zod issue array
- `rate_limited` (429)
- `internal` (500)

## Rate limits (in-Worker, simple)

| Endpoint | Limit |
|---|---|
| `POST /api/auth/login` | 5 / minute / IP |
| `POST /api/documents` | 20 / minute / user |
| `POST /api/documents/:id/reextract` | 5 / minute / user |
| `GET /api/export/*` | 10 / minute / user |

Implementation: Durable Object counter OR a simple in-D1 `rate_limits(key, window_start, count)` table for MVP.

## Security headers (set in `hooks.server.ts`)

- `Content-Security-Policy: default-src 'self'; img-src 'self' data: https://*.r2.cloudflarestorage.com; ...`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: same-origin`
- `Strict-Transport-Security: max-age=31536000`
- Session cookie: `HttpOnly; Secure; SameSite=Lax; Path=/`
