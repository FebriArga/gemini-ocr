# Module 11 — Deployment & Environment — Tasks

> Source spec: [specs/11-deployment.md](../specs/11-deployment.md)
> Depends on: Module 00 (project init), Module 07 (migrations), Module 09 (R2).

## Assumptions
- One Cloudflare Worker deploys SvelteKit SSR + API + static assets.
- D1 + R2 bindings injected via `wrangler.toml`.
- Secrets via `wrangler secret put`, not env files.
- Free Cloudflare tier sufficient for grading window.

## Tasks

### T11.01 — Provision Cloudflare resources [P0]
**Description**: `wrangler d1 create smart-doc-reader`, `wrangler r2 bucket create smart-doc-reader`. Record IDs.
**Dependencies**: T00.03.
**Acceptance criteria**:
- [ ] `wrangler.toml` populated with the real `database_id`.
- [ ] R2 bucket name committed to `wrangler.toml`.

### T11.02 — Wire secrets [P0]
**Description**: `wrangler secret put GEMINI_API_KEY` and `SESSION_SECRET`.
**Dependencies**: T11.01.
**Acceptance criteria**:
- [ ] `wrangler secret list` shows both keys.
- [ ] Code reads via `event.platform.env`.

### T11.03 — Apply migrations remotely [P0]
**Description**: `wrangler d1 migrations apply smart-doc-reader --remote`.
**Dependencies**: T07.01, T07.02, T11.01.
**Acceptance criteria**:
- [ ] Remote D1 has all tables.
- [ ] Seeded demo user exists.

### T11.04 — Build + deploy script [P0]
**Description**: `npm run deploy` chains `npm run build` and `wrangler deploy`. Documented in README.
**Dependencies**: T00.01.
**Acceptance criteria**:
- [ ] `npm run deploy` succeeds end-to-end.
- [ ] Live URL printed at the end.

### T11.05 — Verify live URL [P0]
**Description**: Smoke-check upload → extract → review → export flow on the deployed URL.
**Dependencies**: T11.04.
**Acceptance criteria**:
- [ ] Deploy URL loads `/login`.
- [ ] Demo creds log in.
- [ ] One sample receipt uploads, extracts, displays in review, and exports to CSV.

### T11.06 — Optional GitHub Actions CI [P2]
**Description**: PR workflow: install, typecheck, build. On push to `main`: apply remote migrations + deploy.
**Dependencies**: T11.04.
**Acceptance criteria**:
- [ ] PR opens with green check.
- [ ] Push to main deploys without manual steps.

### T11.07 — Repo hygiene [P1]
**Description**: `.gitignore` excludes `.wrangler/`, `.svelte-kit/`, `node_modules/`, `.env*`. `package.json` scripts: `dev`, `build`, `deploy`, `check`, `migrate:local`, `migrate:remote`.
**Dependencies**: T00.01.
**Acceptance criteria**:
- [ ] Fresh clone + `npm install && npm run dev` works.
- [ ] No secrets in git.

### T11.08 — README — submission package [P0]
**Description**: README per brief §5: stack & OCR approach + rationale; assumptions; AI workflow log (tools used, where, one decisive prompt); how low-accuracy is handled; what to improve with 2× time; demo creds; live URL.
**Dependencies**: all modules.
**Acceptance criteria**:
- [ ] README sections present matching brief items.
- [ ] At least one prompt block reproduced verbatim.
- [ ] Sample receipts referenced from `samples/`.

## Edge cases
- D1 migration applied locally but not remotely → deploy succeeds but app 500s on first query. Make `T11.03` a release-checklist item.
- Wrangler version drift between contributor and CI → pin in `package.json` devDependencies.
- Workers free tier daily request cap (~100k) is plenty but document it.

## Open questions
- Custom domain vs. `workers.dev` subdomain. Brief only requires a live URL; defaulting to `workers.dev`.
