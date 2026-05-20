# Module 00 — Overview / Bootstrap — Tasks

> Source spec: [specs/00-overview.md](../specs/00-overview.md)
> Depends on: none — this is the bootstrap module.

## Assumptions
- We use the locked stack: Cloudflare Workers + D1 + R2 + SvelteKit.
- One demo user; no multi-tenant work in MVP.
- 3-day deadline is fixed.

## Tasks

### T00.01 — Initialize SvelteKit project with Cloudflare adapter [P0]
**Description**: Scaffold a SvelteKit app, install `@sveltejs/adapter-cloudflare`, configure `svelte.config.js` to use it.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] `npm run build` produces `.svelte-kit/cloudflare/_worker.js`.
- [ ] `npm run dev` boots locally without errors.
- [ ] `package.json` pinned versions committed.

### T00.02 — Install shared dev dependencies [P0]
**Description**: Add Tailwind CSS, shadcn-svelte, Zod, bcryptjs, ulid.
**Dependencies**: T00.01.
**Acceptance criteria**:
- [ ] Tailwind compiles in dev and prod.
- [ ] shadcn-svelte CLI initialized (`components.json` present).
- [ ] Zod, bcryptjs, ulid imported in a smoke test file without runtime errors on Workers.

### T00.03 — Wire bindings stub in `wrangler.toml` [P0]
**Description**: Add placeholder `[[d1_databases]]` and `[[r2_buckets]]` blocks plus `compatibility_date` and `nodejs_compat` flag. Real IDs filled in T11.x.
**Dependencies**: T00.01.
**Acceptance criteria**:
- [ ] `wrangler.toml` validates with `wrangler whoami` followed by `wrangler deploy --dry-run`.

### T00.04 — Set up repo layout per spec [P1]
**Description**: Create directories `src/lib/server/`, `src/lib/components/`, `src/routes/(auth)/`, `src/routes/(app)/`, `src/routes/api/`, `migrations/`, `samples/`.
**Dependencies**: T00.01.
**Acceptance criteria**:
- [ ] All directories exist with `.gitkeep` where empty.
- [ ] `tree -L 3` matches spec §3 of `11-deployment.md`.

### T00.05 — Add base CSS + global layout [P1]
**Description**: Wire Tailwind base styles, define theme tokens, build a shared `+layout.svelte` with header (logo, nav: Upload / Documents, logout button) and `<slot />`.
**Dependencies**: T00.02.
**Acceptance criteria**:
- [ ] Header renders on every page.
- [ ] Tailwind utility classes work in `.svelte` files.

## Edge cases
- `nodejs_compat` flag missing → bcryptjs fails at runtime. Confirm flag is set.
- Wrong Node version locally vs. Wrangler — pin Node 20+ in `.nvmrc`.

## Open questions
- None.
