-- 0001_init.sql — Smart Document Reader initial schema
-- See specs/07-database-schema.md

PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id              TEXT PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);

CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE documents (
  id                   TEXT PRIMARY KEY,
  user_id              TEXT NOT NULL REFERENCES users(id),
  r2_key               TEXT NOT NULL,
  original_filename    TEXT NOT NULL,
  mime                 TEXT NOT NULL,
  size_bytes           INTEGER NOT NULL,
  sha256               TEXT,
  status               TEXT NOT NULL,
  document_type        TEXT,
  doc_confidence       REAL,
  warnings             TEXT,
  error_message        TEXT,
  raw_model_response   TEXT,
  cost_cents           INTEGER NOT NULL DEFAULT 0,
  created_at           INTEGER NOT NULL,
  updated_at           INTEGER NOT NULL,
  extracted_at         INTEGER,
  reviewed_at          INTEGER,
  deleted_at           INTEGER
);
CREATE INDEX idx_documents_user_created ON documents(user_id, created_at DESC);
CREATE INDEX idx_documents_user_status  ON documents(user_id, status);
CREATE INDEX idx_documents_deleted      ON documents(deleted_at);

CREATE TABLE extracted_fields (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id         TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  field_name          TEXT NOT NULL,
  value_text          TEXT,
  value_number        REAL,
  confidence          REAL,
  needs_review        INTEGER NOT NULL DEFAULT 0,
  validation_warning  TEXT,
  source              TEXT NOT NULL,
  created_at          INTEGER NOT NULL,
  UNIQUE(document_id, field_name, source)
);
CREATE INDEX idx_fields_doc ON extracted_fields(document_id);

CREATE TABLE line_items (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id     TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position        INTEGER NOT NULL,
  description     TEXT,
  qty             REAL,
  unit_price      REAL,
  line_total      REAL,
  confidence      REAL,
  source          TEXT NOT NULL DEFAULT 'ai'
);
CREATE INDEX idx_items_doc ON line_items(document_id, position);

CREATE TABLE rate_limits (
  key           TEXT NOT NULL,
  window_start  INTEGER NOT NULL,
  count         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
