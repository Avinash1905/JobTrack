-- CSV Import v2: Import Batches, Reusable Mapping Profiles, Staged Rows, Dedupe Matches, and Audit Events

CREATE TABLE IF NOT EXISTS csv_import_profiles_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_entity TEXT NOT NULL CHECK (target_entity IN ('applications', 'jobs', 'recruiter_contacts', 'interviews', 'salary_offers')),
  delimiter TEXT NOT NULL DEFAULT ',',
  column_mapping_json TEXT NOT NULL DEFAULT '{}',
  transform_rules_json TEXT NOT NULL DEFAULT '[]',
  dedupe_strategy TEXT NOT NULL DEFAULT 'skip' CHECK (dedupe_strategy IN ('skip', 'overwrite', 'merge_non_empty', 'create_new')),
  usage_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, name, target_entity)
);

CREATE INDEX IF NOT EXISTS idx_csv_profiles_v2_user ON csv_import_profiles_v2(user_id, target_entity);

CREATE TABLE IF NOT EXISTS csv_import_batches_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT REFERENCES csv_import_profiles_v2(id) ON DELETE SET NULL,
  target_entity TEXT NOT NULL CHECK (target_entity IN ('applications', 'jobs', 'recruiter_contacts', 'interviews', 'salary_offers')),
  file_name TEXT NOT NULL,
  delimiter TEXT NOT NULL DEFAULT ',',
  dedupe_strategy TEXT NOT NULL DEFAULT 'skip' CHECK (dedupe_strategy IN ('skip', 'overwrite', 'merge_non_empty', 'create_new')),
  status TEXT NOT NULL DEFAULT 'staged' CHECK (status IN ('staged', 'validated', 'committed', 'partially_committed', 'rolled_back', 'failed')),
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  warning_rows INTEGER NOT NULL DEFAULT 0,
  error_rows INTEGER NOT NULL DEFAULT 0,
  duplicate_rows INTEGER NOT NULL DEFAULT 0,
  committed_rows INTEGER NOT NULL DEFAULT 0,
  skipped_rows INTEGER NOT NULL DEFAULT 0,
  detected_headers_json TEXT NOT NULL DEFAULT '[]',
  column_mapping_json TEXT NOT NULL DEFAULT '{}',
  transform_rules_json TEXT NOT NULL DEFAULT '[]',
  committed_entity_ids_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  committed_at TEXT,
  rolled_back_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_csv_batches_v2_user ON csv_import_batches_v2(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS csv_import_rows_v2 (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES csv_import_batches_v2(id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  raw_data_json TEXT NOT NULL,
  normalized_data_json TEXT NOT NULL DEFAULT '{}',
  validation_status TEXT NOT NULL DEFAULT 'valid' CHECK (validation_status IN ('valid', 'warning', 'error', 'duplicate')),
  errors_json TEXT NOT NULL DEFAULT '[]',
  warnings_json TEXT NOT NULL DEFAULT '[]',
  dedupe_fingerprint TEXT,
  matched_existing_id TEXT,
  resolution_action TEXT NOT NULL DEFAULT 'insert' CHECK (resolution_action IN ('insert', 'skip', 'overwrite', 'merge', 'rejected')),
  committed_entity_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_csv_rows_v2_batch_status ON csv_import_rows_v2(batch_id, validation_status);
CREATE INDEX IF NOT EXISTS idx_csv_rows_v2_fp ON csv_import_rows_v2(batch_id, dedupe_fingerprint);

CREATE TABLE IF NOT EXISTS csv_import_dedupe_matches_v2 (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES csv_import_batches_v2(id) ON DELETE CASCADE,
  row_id TEXT NOT NULL REFERENCES csv_import_rows_v2(id) ON DELETE CASCADE,
  existing_entity_id TEXT NOT NULL,
  match_type TEXT NOT NULL CHECK (match_type IN ('exact_fingerprint', 'fuzzy_company_title', 'email_match', 'intra_batch')),
  similarity_score REAL NOT NULL,
  matched_fields_json TEXT NOT NULL DEFAULT '[]',
  resolved_action TEXT NOT NULL DEFAULT 'skip' CHECK (resolved_action IN ('skip', 'overwrite', 'merge_non_empty', 'create_new')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS csv_import_audit_events_v2 (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES csv_import_batches_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('staged', 'mapped', 'validated', 'dedupe_resolved', 'committed', 'rolled_back', 'errors_exported')),
  summary TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_csv_audit_v2_batch ON csv_import_audit_events_v2(batch_id, created_at ASC);

CREATE VIEW IF NOT EXISTS v_import_batch_health_v2 AS
SELECT
  b.id,
  b.user_id,
  b.file_name,
  b.target_entity,
  b.status,
  b.total_rows,
  b.valid_rows,
  b.warning_rows,
  b.error_rows,
  b.duplicate_rows,
  b.committed_rows,
  CASE WHEN b.total_rows > 0 THEN ROUND((CAST(b.valid_rows AS REAL) / b.total_rows) * 100, 1) ELSE 0 END AS clean_rate_pct,
  b.created_at,
  b.committed_at
FROM csv_import_batches_v2 b;
