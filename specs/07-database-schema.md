# Module 07 — D1 Database Schema

Cloudflare D1 (SQLite). Migrations live under `migrations/` and are applied with `wrangler d1 migrations apply`.

## Tables

### users
```sql
CREATE TABLE users (
  id              TEXT PRIMARY KEY,            -- ulid
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,               -- bcrypt
  created_at      INTEGER NOT NULL             -- unix seconds
);
```

### sessions
```sql
CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,                -- random 32-byte hex
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
```

### documents
```sql
CREATE TABLE documents (
  id                   TEXT PRIMARY KEY,        -- ulid
  user_id              TEXT NOT NULL REFERENCES users(id),
  r2_key               TEXT NOT NULL,
  original_filename    TEXT NOT NULL,
  mime                 TEXT NOT NULL,
  size_bytes           INTEGER NOT NULL,
  sha256               TEXT,                    -- for future dedupe
  status               TEXT NOT NULL,           -- processing | extracted | reviewed | needs_attention | failed
  document_type        TEXT,                    -- receipt | invoice | unknown
  doc_confidence       REAL,                    -- 0..1
  warnings             TEXT,                    -- JSON array of strings
  error_message        TEXT,
  raw_model_response   TEXT,                    -- JSON, for debugging
  cost_cents           INTEGER DEFAULT 0,
  created_at           INTEGER NOT NULL,
  extracted_at         INTEGER,
  reviewed_at          INTEGER,
  deleted_at           INTEGER
);
CREATE INDEX idx_documents_user_created ON documents(user_id, created_at DESC);
CREATE INDEX idx_documents_user_status ON documents(user_id, status);
CREATE INDEX idx_documents_deleted ON documents(deleted_at);
```

### extracted_fields
One row per (document, field_name, source). Lets us keep both AI and user values for audit.
```sql
CREATE TABLE extracted_fields (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id         TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  field_name          TEXT NOT NULL,           -- vendor | invoice_date | currency | subtotal | tax | total
  value_text          TEXT,                    -- canonical string form
  value_number        REAL,                    -- populated for numeric fields
  confidence          REAL,
  needs_review        INTEGER NOT NULL DEFAULT 0,
  validation_warning  TEXT,                    -- math_mismatch | future_date | currency_invalid | null
  source              TEXT NOT NULL,           -- 'ai' | 'user'
  created_at          INTEGER NOT NULL,
  UNIQUE(document_id, field_name, source)
);
CREATE INDEX idx_fields_doc ON extracted_fields(document_id);
```

### line_items
```sql
CREATE TABLE line_items (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id     TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position        INTEGER NOT NULL,           -- preserve order
  description     TEXT,
  qty             REAL,
  unit_price      REAL,
  line_total      REAL,
  confidence      REAL,
  source          TEXT NOT NULL DEFAULT 'ai'  -- replaced wholesale on user save
);
CREATE INDEX idx_items_doc ON line_items(document_id, position);
```

## Migration plan

- `0001_init.sql` — all tables above
- `0002_seed_demo_user.sql` — single demo user (creds in README)

## Money handling

- Stored as `REAL`. Acceptable for receipts under \$1M. If precision becomes a concern, switch to integer cents in a follow-up migration.

## Soft delete

- `documents.deleted_at IS NOT NULL` hides from list. R2 object kept for 30 days (cron), then purged. MVP: no cron, just the column.

## Why not store extracted fields as JSON column on `documents`?

- Filtering/search on `vendor` and `total` is much cleaner with relational rows.
- Keeping AI vs user as separate rows gives us cheap audit + "reset to AI" without versioning logic.
