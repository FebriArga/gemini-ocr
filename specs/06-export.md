# Module 06 — Export

Maps to brief requirement #6. CSV required, additional formats are bonus.

## Goal

Stream a CSV (and optionally XLSX / JSON) of selected documents to the user. Works for one document, a filtered list, or a bulk-selected set.

## Routes

```
GET /api/export/csv?ids=a,b,c            → text/csv stream
GET /api/export/csv?from=...&to=...      → text/csv stream (matches list filters)
GET /api/export/json?ids=...             → application/json (bonus)
GET /api/export/xlsx?ids=...             → application/vnd.openxmlformats... (bonus, uses `xlsx` lib)
```

Content-Disposition: `attachment; filename="documents-YYYY-MM-DD.csv"`.

## CSV shape — two modes

### A. Header-only (default, one row per document)
```
document_id, vendor, invoice_date, currency, subtotal, tax, total, status, confidence, created_at
```

### B. Line-item mode (`?mode=items`)
```
document_id, vendor, invoice_date, currency, item_description, item_qty, item_unit_price, item_line_total
```
One row per line item; document-level fields repeat (denormalized — what spreadsheet users actually want).

## Streaming implementation

- Worker streams CSV via `ReadableStream` so we don't buffer the whole result in memory.
- Each D1 page (25 rows) is converted to CSV chunks and pushed.
- CSV encoding: UTF-8 with BOM (Excel-friendly), `\r\n` line endings, fields containing `, " \n` are quoted with `""` escaping.

## Server flow

1. Auth + parse query.
2. Build D1 query (same WHERE as `/documents` list).
3. Open `ReadableStream`; write header row.
4. Page through rows, append CSV lines.
5. Close stream.

## Edge cases

- Zero rows → 200 with header row only.
- > 10k rows → still streams, but log a warning.
- Special chars in vendor name (commas, quotes, newlines) → proper CSV escaping covered by helper.

## Bonus formats

- **JSON**: pretty-printed array, includes nested `items`. Useful for re-import.
- **XLSX**: via `xlsx` (SheetJS); two sheets — "Documents" and "Line items". Heavier dep (~200 KB); load dynamically only on `/api/export/xlsx` to keep main bundle small.
