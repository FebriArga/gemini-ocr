# Module 11 — Deployment & Environment

## Target

Single SvelteKit app deployed to Cloudflare Workers via `@sveltejs/adapter-cloudflare`. One `wrangler deploy` ships everything: SSR pages, API routes, static assets, bindings.

## Repository layout

```
.
├── migrations/                  # D1 migrations (sequential)
│   ├── 0001_init.sql
│   └── 0002_seed_demo_user.sql
├── specs/                       # these files
├── src/
│   ├── app.html
│   ├── hooks.server.ts          # auth + security headers + logger
│   ├── lib/
│   │   ├── server/
│   │   │   ├── db.ts            # D1 helpers
│   │   │   ├── r2.ts            # bucket helpers
│   │   │   ├── extractor.ts     # Extractor interface + gemini impl + tesseract impl
│   │   │   ├── auth.ts
│   │   │   └── csv.ts
│   │   ├── schemas.ts           # shared Zod schemas
│   │   └── components/
│   ├── routes/
│   │   ├── (auth)/login/+page.svelte
│   │   ├── (app)/
│   │   │   ├── upload/+page.svelte
│   │   │   ├── documents/+page.server.ts
│   │   │   ├── documents/+page.svelte
│   │   │   └── review/[id]/+page.svelte
│   │   └── api/
│   │       ├── auth/...
│   │       ├── documents/...
│   │       ├── export/...
│   │       └── files/[id]/+server.ts
│   └── app.css
├── samples/                     # 2–3 sample receipts (PNG/PDF)
├── wrangler.toml
├── svelte.config.js
├── package.json
└── README.md
```

## `wrangler.toml`

```toml
name = "smart-doc-reader"
main = ".svelte-kit/cloudflare/_worker.js"
compatibility_date = "2026-05-01"
compatibility_flags = ["nodejs_compat"]

[[d1_databases]]
binding = "DB"
database_name = "smart-doc-reader"
database_id = "<created via wrangler d1 create>"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "smart-doc-reader"

[vars]
EXTRACTOR = "gemini"
DAILY_COST_CAP_USD = "5"
```

Secrets (set via `wrangler secret put`):
- `GEMINI_API_KEY`
- `SESSION_SECRET` (HMAC for any signed values)

## Local dev

- `wrangler d1 migrations apply smart-doc-reader --local`
- `npm run dev` — Vite + miniflare via SvelteKit adapter for real D1/R2 emulation.
- Local R2 stored under `.wrangler/`.

## CI (optional, GitHub Actions)

- `pnpm install && pnpm check && pnpm build` on PR.
- On push to `main`: `wrangler d1 migrations apply ... --remote` then `wrangler deploy`.

## Cost ceiling

- Workers: free tier (100k req/day) more than enough for grading.
- D1: free tier.
- R2: free tier.
- Gemini Flash: ~\$0.003/doc → 1000 test docs ≈ \$3. `DAILY_COST_CAP_USD` guards against runaway.

## Demo URL

`https://smart-doc-reader.<account>.workers.dev` — sent in submission email alongside demo creds.
