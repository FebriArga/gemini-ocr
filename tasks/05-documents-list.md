# Module 05 — Documents List & Filter — Tasks

> Source spec: [specs/05-documents-list.md](../specs/05-documents-list.md)
> Depends on: Module 07 (schema + indexes), Module 08 (list API), Module 04 (confidence + needs_review).

## Assumptions
- Cursor-based pagination, 25 rows / page.
- Filters compose; all driven from URL search params.
- Soft delete via `deleted_at`; list excludes soft-deleted rows.
- LIKE-based search is acceptable at MVP scale.

## Tasks

### T05.01 — Route + SSR loader for `/documents` [P0]
**Description**: `+page.server.ts` reads `url.searchParams` (`from, to, vendor, status, q, cursor, limit`), runs the list query, returns `{ items, next_cursor }`.
**Dependencies**: T07.x, T10.x.
**Acceptance criteria**:
- [ ] Without filters, returns most-recent 25 docs for the user, sorted `created_at DESC`.
- [ ] Filters applied combine with AND.
- [ ] Cursor returns next page deterministically (no overlap, no gap).

### T05.02 — List query builder [P0]
**Description**: Build parameterized SQL with joins to latest `extracted_fields` (per `field_name`, prefer `source='user'` else `source='ai'`) and `line_items` count.
**Dependencies**: T07.x.
**Acceptance criteria**:
- [ ] Returns vendor, invoice_date, total, currency, items_count, status, doc_confidence, created_at.
- [ ] Single round-trip (no N+1).
- [ ] Uses indexes from spec (no full scans on >1000 rows).

### T05.03 — Table UI [P0]
**Description**: Render columns per spec (select, Vendor, Date, Total, Items, Status, Confidence, Uploaded). Vendor clickable → `/review/[id]`.
**Dependencies**: T00.05, T05.01.
**Acceptance criteria**:
- [ ] All columns render with correct formatting (currency, relative time, status pill colors).
- [ ] Clicking vendor navigates to review.
- [ ] Confidence column uses the bar component from T04.05.

### T05.04 — Filter bar UI [P0]
**Description**: Inputs for date range, vendor (text), status (multi-select), search (`q`). Updates URL on change, debounced 250 ms.
**Dependencies**: T05.01.
**Acceptance criteria**:
- [ ] Each filter visible; "Clear all" button resets URL.
- [ ] Date range input has end ≥ start validation.
- [ ] URL is shareable: pasting it elsewhere reproduces the filtered view.

### T05.05 — Pagination [P0]
**Description**: "Load more" button or infinite scroll using `next_cursor`.
**Dependencies**: T05.01.
**Acceptance criteria**:
- [ ] Clicking "Load more" appends next 25 rows without re-fetching previous.
- [ ] Button hidden when `next_cursor` is null.

### T05.06 — Bulk select + bulk actions [P1]
**Description**: Header checkbox + per-row checkbox. Action bar appears with selection count. Actions: "Export selected as CSV" (delegates to Module 06), "Delete selected" (soft delete).
**Dependencies**: T05.03, T06.x, T07.x.
**Acceptance criteria**:
- [ ] Header checkbox selects/clears all visible rows.
- [ ] Delete posts to a bulk delete endpoint and rows disappear from the list.
- [ ] Confirmation modal before delete.

### T05.07 — Empty / loading / error states [P1]
**Description**: Empty state with CTA to `/upload`; skeleton rows during load; inline error with retry.
**Dependencies**: T05.03.
**Acceptance criteria**:
- [ ] Each state renders in isolation when forced via dev-only query param.

### T05.08 — Indexes from spec are present [P0]
**Description**: Verify `idx_documents_user_created`, `idx_documents_user_status`, `idx_documents_deleted` exist in migration `0001_init.sql`.
**Dependencies**: T07.01.
**Acceptance criteria**:
- [ ] `wrangler d1 execute ... --command "PRAGMA index_list('documents')"` lists all three.

## Edge cases
- Filters with no matches → empty state with "No documents match these filters" copy.
- Documents with null `invoice_date` → date filter falls back to `created_at` for those rows (matches spec).
- Vendor name containing wildcard chars (`%`, `_`) → escape before passing to LIKE.
- Search query with very short string (e.g., 1 char) → still allowed; UX OK.

## Open questions
- Should soft-deleted documents appear in an "archive" tab? Spec does not specify; default: hidden, no archive view.
- Are we allowed to use FTS5? Likely yes, but out of MVP scope.
