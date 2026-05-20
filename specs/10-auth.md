# Module 10 — Auth (Minimal)

Brief asks for login credentials in the submission email, so auth is required but not the focus.

## Approach

- **Single demo user**, seeded via migration. Email + password.
- **Password hashing**: bcrypt (`bcryptjs` — works on Workers, pure JS).
- **Sessions**: server-side, table-backed, opaque ID in `HttpOnly Secure SameSite=Lax` cookie. 7-day expiry, sliding window.
- **No OAuth, no email verification, no password reset.** Out of scope.

## Routes

See `08-api-contract.md` → `/api/auth/*`.

UI routes:
- `/login` — email + password form, redirects to `/documents` on success.
- All other authed routes redirect to `/login` if no session.

## Session storage

```sql
sessions(id TEXT PK, user_id, expires_at)
```

`hooks.server.ts`:
```ts
const sid = event.cookies.get('sid');
if (sid) {
  const session = await db.prepare('SELECT * FROM sessions WHERE id=? AND expires_at>?')
                          .bind(sid, now()).first();
  if (session) {
    event.locals.user = await db.prepare('SELECT id,email FROM users WHERE id=?')
                                .bind(session.user_id).first();
    // sliding refresh
    if (session.expires_at - now() < THREE_DAYS) extend(sid);
  }
}
```

## Demo seed

`migrations/0002_seed_demo_user.sql`:
```sql
INSERT INTO users (id, email, password_hash, created_at)
VALUES ('01J...', 'demo@superbrands.test', '$2a$10$...', strftime('%s','now'));
```

Creds for submission email: `demo@superbrands.test` / `Demo!Pass2026` (or whatever we choose; document in README).

## Why this is good enough

- 3-day deadline; sessions table beats any token rotation scheme.
- bcrypt is sufficient for a demo account.
- All risky knobs (no public signup, locked-down rate limit on `/login`) close off realistic abuse.

## What I'd do with 2× time (mention in README)

- Replace with Lucia or `@auth/core` for proper OAuth + magic links.
- Add per-user tenancy + roles.
- Audit log of logins.
