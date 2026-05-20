# Module 07 — D1 Database Schema — Tasks

> Source spec: [specs/07-database-schema.md](../specs/07-database-schema.md)
> Depends on: Module 11 (wrangler binding).

## Assumptions
- Tables: `users`, `sessions`, `documents`, `extracted_fields`, `line_items`.
- IDs are ulid (`TEXT`); timestamps are unix seconds (`INTEGER`).
- Money stored as `REAL`. Acceptable trade-off for receipts.
- Soft delete via `documents.deleted_at`.
- AI vs user values for the same field live as two rows distinguished by `source`.

## Tasks

### T07.01 — Migration `0001_init.sql` [P0]
**Description**: Author the full schema from the spec (tables + indexes + uniqueness constraints).
**Dependencies**: T00.03.
**Acceptance criteria**:
- [ ] `wrangler d1 migrations apply --local` runs clean on an empty DB.
- [ ] All 5 tables exist.
- [ ] Indexes present: `idx_sessions_user`, `idx_documents_user_created`, `idx_documents_user_status`, `idx_documents_deleted`, `idx_fields_doc`, `idx_items_doc`.
- [ ] Unique constraint `(document_id, field_name, source)` enforced on `extracted_fields`.

### T07.02 — Migration `0002_seed_demo_user.sql` [P0]
**Description**: Seed exactly one demo user with bcrypt-hashed password. Email + plain-text password stored only in README (submission email).
**Dependencies**: T07.01.
**Acceptance criteria**:
- [ ] After applying, `SELECT count(*) FROM users` returns 1.
- [ ] The hash verifies against the documented plain-text password using bcryptjs.

### T07.03 — D1 helper module [P0]
**Description**: `src/lib/server/db.ts` exposing typed wrappers (`prepare`, `bind`, `first`, `all`, `run`, `batch`). Pulls `event.platform.env.DB`.
**Dependencies**: T07.01.
**Acceptance criteria**:
- [ ] Helpers used by every endpoint; no raw `env.DB` calls in route files.
- [ ] Type errors caught at compile time for column mismatches.

### T07.04 — Repository functions per entity [P0]
**Description**: Functions for the common operations: `createDocument`, `setDocumentStatus`, `getDocumentById`, `listDocuments(filter, cursor)`, `upsertExtractedFields(docId, fields[], source)`, `replaceLineItems(docId, items[])`, `softDeleteDocument(id)`.
**Dependencies**: T07.03.
**Acceptance criteria**:
- [ ] Each function unit-tested against an in-memory or test-fixture D1.
- [ ] Parameterized SQL only; no string concatenation of inputs.

### T07.05 — `sha256` column populated on upload [P1]
**Description**: Compute SHA-256 of the upload buffer and store on `documents.sha256`. Reserved for future dedupe; not used in MVP queries.
**Dependencies**: T01.03.
**Acceptance criteria**:
- [ ] Column populated on every successful upload.
- [ ] No uniqueness constraint added (per spec — dedupe is future work).

### T07.06 — Lightweight integration test [P1]
**Description**: A test that runs migrations, seeds, inserts a doc, upserts fields (ai then user), replaces line items, and reads back the joined view used by `/documents`.
**Dependencies**: T07.01–T07.04.
**Acceptance criteria**:
- [ ] Test passes locally with Miniflare D1.
- [ ] Asserts that the latest field value (user > ai) is the one returned.

## Edge cases
- `extracted_fields` unique constraint requires upsert pattern (`INSERT ... ON CONFLICT(...) DO UPDATE`).
- Foreign-key cascades only fire when PRAGMA foreign_keys = ON; ensure helpers set it (D1 turns it on by default).
- `REAL` precision: values like `0.1 + 0.2 !== 0.3` could trip math validations; tolerance handled in Module 04.
- Soft delete must be enforced by all queries (`WHERE deleted_at IS NULL`).

## Open questions
- Whether to migrate money to integer cents is left as a follow-up; spec accepts REAL.
- Whether to add a `documents.updated_at` column for optimistic concurrency. Spec mentions 409 on conflict (Module 12) but does not specify the column. Defaulting to add `updated_at INTEGER NOT NULL` and including it in the schema.
