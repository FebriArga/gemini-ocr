# Module 05 — Documents List & Filter

Maps to brief requirement #5.

## Goal

A persistent table of all uploaded documents the user can re-open, filter, and select for export.

## Route

`/documents`  — SSR loader, default sort: `created_at DESC`.

## Columns

| Col | Source | Notes |
|---|---|---|
| ☐ select | client | checkbox column for bulk export |
| Vendor | latest `extracted_fields.vendor` | clickable → `/review/[id]` |
| Date | `invoice_date` | falls back to "—" if null |
| Total | `total` + `currency` | right-aligned, formatted |
| Items | count from `line_items` | "—" if 0 |
| Status | `documents.status` | colored pill: processing / reviewed / needs_attention / failed |
| Confidence | computed | mini bar 0–100% |
| Uploaded | `created_at` | relative ("2h ago") + tooltip |

## Filters (URL-driven, sharable)

- **Date range** (`?from=YYYY-MM-DD&to=YYYY-MM-DD`) — filters on `invoice_date`, fallback to `created_at`.
- **Vendor** (`?vendor=acme`) — case-insensitive `LIKE`.
- **Status** (`?status=reviewed,needs_attention`)
- **Search** (`?q=...`) — searches vendor + items.description + original_filename.
- All filters compose; SSR loader reads `url.searchParams`.

## Pagination

- Cursor-based, `?cursor=<created_at>&limit=25`.
- D1 returns up to 25 rows; "Load more" button or infinite scroll.

## Bulk actions

- Bulk select → "Export selected as CSV" (see `06-export.md`).
- Bulk delete (soft delete via `deleted_at`).

## Empty / loading / error states

- Empty: illustration + "Upload your first document" CTA → `/upload`.
- Loading: skeleton rows, not a spinner.
- Error: inline retry button, errors logged with `console.error` + `event.locals.logger`.

## Performance

- Index `documents(user_id, created_at DESC)`, `documents(vendor)`, `documents(invoice_date)`.
- For search, `LIKE '%q%'` is fine at 1000s of docs. Beyond that, FTS5 on D1 (out of scope MVP).
