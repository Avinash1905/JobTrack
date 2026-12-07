-- External ATS Feed Connectors (Greenhouse, Lever, Ashby, Workday) and Sync Run Logs

CREATE TABLE IF NOT EXISTS job_feed_connectors (
  id TEXT PRIMARY KEY,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('greenhouse', 'lever', 'ashby', 'workday', 'custom_json')),
  company_name TEXT NOT NULL,
  feed_url TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  sync_interval_minutes INTEGER NOT NULL DEFAULT 360,
  last_synced_at TEXT,
  last_status TEXT CHECK (last_status IN ('success', 'partial', 'failed')),
  last_imported_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feed_connectors_enabled ON job_feed_connectors(enabled, provider);

CREATE TABLE IF NOT EXISTS job_feed_sync_runs (
  id TEXT PRIMARY KEY,
  connector_id TEXT NOT NULL REFERENCES job_feed_connectors(id) ON DELETE CASCADE,
  triggered_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'success', 'partial', 'failed')),
  fetched_count INTEGER NOT NULL DEFAULT 0,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  expired_count INTEGER NOT NULL DEFAULT 0,
  error_summary TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_feed_sync_runs_connector ON job_feed_sync_runs(connector_id, started_at DESC);
