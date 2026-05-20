# Module 09 — R2 File Storage

## Why R2

- Brief leaves bucket choice open. R2 is the obvious pick: same Cloudflare account, native Worker binding (`env.BUCKET`), zero egress fees, S3-compatible API for future migration.

## Bucket layout

```
uploads/{user_id}/{document_id}.{ext}     # original upload
derived/{document_id}/page-1.png          # rasterized PDF pages (if produced)
derived/{document_id}/page-2.png
```

- One bucket, two prefixes. Lifecycle rule (manual MVP, automated later): delete `derived/*` after 7 days; delete `uploads/*` of soft-deleted documents after 30 days.

## Wrangler binding

```toml
[[r2_buckets]]
binding = "BUCKET"
bucket_name = "smart-doc-reader"
```

## Access pattern

- **Upload**: Worker reads multipart, calls `env.BUCKET.put(key, stream, { httpMetadata: { contentType } })`.
- **Read for extraction**: `env.BUCKET.get(key)` → ArrayBuffer → model.
- **Browser display**: never expose R2 keys. `GET /api/files/:document_id` → 302 to a short-lived signed URL (15 min) generated via R2 S3-compat presign, OR proxy the bytes through the Worker (simpler, used by default).

## Why proxy-through-Worker by default

- No need to enable R2 public access or wire up S3 presigning.
- Worker enforces ownership check on every byte served.
- Cost: one extra Worker invocation per file view. Acceptable for receipts.
- If perf becomes an issue, switch to presigned URLs (one-line change in `/api/files/:id`).

## Size & quotas

- Upload cap: 10 MB / file (enforced in upload module).
- Free R2 tier: 10 GB storage, 1M Class A ops/mo — plenty for the test.

## Security

- Bucket is **private**. No public-read.
- Filenames sanitized; we only store generated keys, never user-supplied filenames as keys.
- `original_filename` kept in D1 for display only.
