# Module 06 — Export — Tasks

> Source spec: [specs/06-export.md](../specs/06-export.md)
> Depends on: Module 05 (filter query), Module 07 (schema), Module 08 (export endpoints).

## Assumptions
- CSV is required; JSON and XLSX are bonus.
- Stream via `ReadableStream`; do not buffer full result.
- Default CSV is one row per document; `mode=items` denormalizes per line item.
- UTF-8 BOM + `\r\n` line endings for Excel friendliness.

## Tasks

### T06.01 — CSV encoding helper [P0]
**Description**: `csvLine(values: (string|number|null)[]): string` that quotes fields containing `, " \n` and escapes `"` as `""`; appends `\r\n`.
**Dependencies**: none.
**Acceptance criteria**:
- [ ] Round-trips strings with all problem chars.
- [ ] Null serialized as empty field.
- [ ] Unit-tested with 6 fixtures.

### T06.02 — `GET /api/export/csv` endpoint [P0]
**Description**: Accepts `?ids=...` OR list filters (`from, to, vendor, status, q`) and optional `?mode=items`. Streams CSV. Sets `Content-Disposition` and `Content-Type: text/csv; charset=utf-8`.
**Dependencies**: T05.02, T06.01.
**Acceptance criteria**:
- [ ] Default mode emits header `document_id, vendor, invoice_date, currency, subtotal, tax, total, status, confidence, created_at` followed by one row per doc.
- [ ] `mode=items` emits header `document_id, vendor, invoice_date, currency, item_description, item_qty, item_unit_price, item_line_total` with denormalized rows.
- [ ] BOM written first; line endings `\r\n`.
- [ ] Filter params replicate the `/documents` query.
- [ ] 200 with header-only output when zero rows.

### T06.03 — Streaming pagination [P0]
**Description**: Loop through D1 pages (25 at a time) and push CSV chunks; do not buffer entire result set.
**Dependencies**: T06.02.
**Acceptance criteria**:
- [ ] Test with 1000 rows completes without OOM on Worker.
- [ ] Output is identical whether streamed in 1 or 40 chunks.

### T06.04 — Auth + ownership filter [P0]
**Description**: All export queries scoped to current user.
**Dependencies**: T10.x.
**Acceptance criteria**:
- [ ] User A cannot export user B's documents even if they pass user B's IDs.
- [ ] Unauthed request returns 401.

### T06.05 — Filename convention [P1]
**Description**: `Content-Disposition: attachment; filename="documents-YYYY-MM-DD.csv"` (UTC date).
**Dependencies**: T06.02.
**Acceptance criteria**:
- [ ] Header present and date matches server UTC date.

### T06.06 — JSON export (bonus) [P2]
**Description**: `GET /api/export/json` returns pretty-printed array including nested `items`.
**Dependencies**: T06.02.
**Acceptance criteria**:
- [ ] Output round-trips through `JSON.parse`.
- [ ] Same auth + filter semantics as CSV.

### T06.07 — XLSX export (bonus) [P2]
**Description**: `GET /api/export/xlsx` returns a workbook with two sheets: "Documents" and "Line items". Use `xlsx` (SheetJS), loaded dynamically only inside the endpoint.
**Dependencies**: T06.02.
**Acceptance criteria**:
- [ ] File opens cleanly in Excel and LibreOffice.
- [ ] Dynamic import — main client bundle does not include the lib.

### T06.08 — UI hooks for export [P1]
**Description**: "Export CSV" button on list page (uses current filters) and on review page (single doc).
**Dependencies**: T05.x, T06.02.
**Acceptance criteria**:
- [ ] Button on list triggers download of currently filtered set.
- [ ] Button on review triggers download of single document.
- [ ] Toast on success / error.

## Edge cases
- Vendor name with commas, quotes, newlines → escaped correctly.
- Numeric value `null` → blank cell.
- > 10k rows → still streams, log warning per spec.
- `mode=items` for a doc with zero items → that doc emits one row with empty item columns (matches spec wording: line-item-mode rows repeat doc fields).
- Cross-locale decimal separators in stored data → not possible; we always store canonical decimal.

## Open questions
- For `mode=items` with zero items, should the document still appear? Defaulting to yes with empty item columns; confirm if not.
- XLSX styling/formatting (currency format) is not specified; defaulting to plain numbers.
