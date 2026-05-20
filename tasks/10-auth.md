# Module 10 — Auth (Minimal) — Tasks

> Source spec: [specs/10-auth.md](../specs/10-auth.md)
> Depends on: Module 07 (users + sessions tables), Module 08 (auth endpoints).

## Assumptions
- Single seeded demo user. No public signup.
- bcryptjs (cost factor 10) on Workers via `nodejs_compat`.
- Sessions are table-backed; cookie holds opaque 32-byte hex ID.
- 7-day TTL, sliding refresh when < 3 days remain.

## Tasks

### T10.01 — Password hashing helper [P0]
**Description**: `hashPassword(plain)` and `verifyPassword(plain, hash)` using bcryptjs.
**Dependencies**: T00.02.
**Acceptance criteria**:
- [ ] Hashing produces a `$2a$10$...` string.
- [ ] Verify returns true for the original plain text and false otherwise.

### T10.02 — Session create / read / extend / destroy [P0]
**Description**: `createSession(userId)`, `getSession(sid)`, `extendIfNeeded(sid)`, `destroySession(sid)`.
**Dependencies**: T07.04.
**Acceptance criteria**:
- [ ] `createSession` returns a 64-char hex string and inserts a row with `expires_at = now() + 7d`.
- [ ] `getSession` returns null for expired or unknown sids.
- [ ] `extendIfNeeded` updates `expires_at` only when remaining < 3d.
- [ ] `destroySession` deletes the row.

### T10.03 — Auth hook in `hooks.server.ts` [P0]
**Description**: Read `sid` cookie, populate `event.locals.user` if valid. Wire `extendIfNeeded`. Used by every protected route.
**Dependencies**: T10.02.
**Acceptance criteria**:
- [ ] Authed request: `event.locals.user` populated with `{ id, email }`.
- [ ] Unauthed request: `event.locals.user` undefined.
- [ ] Expired session: cookie cleared in response.

### T10.04 — `requireAuth` helper [P0]
**Description**: Helper used at the top of every protected endpoint and `+page.server.ts` loader. Redirects to `/login` for pages; returns 401 for API.
**Dependencies**: T10.03.
**Acceptance criteria**:
- [ ] Page loader redirects unauthed user to `/login?next=...`.
- [ ] API endpoint returns 401 `unauthenticated`.

### T10.05 — Login page UI [P0]
**Description**: `/login` form with email + password, error display, submit posts to `POST /api/auth/login`.
**Dependencies**: T08.02.
**Acceptance criteria**:
- [ ] Successful login redirects to `?next` or `/documents`.
- [ ] Failed login shows generic "invalid credentials" message.

### T10.06 — Logout button [P1]
**Description**: Button in header posts to `/api/auth/logout`, then redirects to `/login`.
**Dependencies**: T08.02.
**Acceptance criteria**:
- [ ] Click clears the cookie and lands on `/login`.

### T10.07 — Login rate limit [P1]
**Description**: 5 login attempts / minute / IP.
**Dependencies**: T08.07.
**Acceptance criteria**:
- [ ] 6th attempt within a minute returns 429.

## Edge cases
- Sliding refresh race when two requests fire concurrently → idempotent UPDATE; last write wins (fine).
- bcrypt verify on Worker: confirm runtime works under `nodejs_compat`.
- Cookie `Secure` flag in local dev would break HTTP; toggled off by env.
- Demo creds leaked in screenshots → rotate password before submission email.

## Open questions
- Whether the `?next=` redirect should validate against an allow-list to avoid open redirect. Defaulting to: only allow same-origin paths starting with `/`.
