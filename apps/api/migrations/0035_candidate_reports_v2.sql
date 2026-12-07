-- Candidate Reports v2: Executive report templates, generated report snapshots, scheduled deliveries, and cohort share links

CREATE TABLE IF NOT EXISTS candidate_report_templates (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  report_type TEXT NOT NULL CHECK (report_type IN ('executive_funnel', 'interview_conversion', 'compensation_benchmark', 'skill_gap_readiness', 'weekly_digest', 'mentor_review')),
  description TEXT NOT NULL DEFAULT '',
  sections_json TEXT NOT NULL DEFAULT '[]',
  default_period_days INTEGER NOT NULL DEFAULT 30 CHECK (default_period_days BETWEEN 7 AND 365),
  is_system_preset INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crt_user_type ON candidate_report_templates(user_id, report_type);

CREATE TABLE IF NOT EXISTS candidate_report_snapshots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id TEXT REFERENCES candidate_report_templates(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  report_type TEXT NOT NULL CHECK (report_type IN ('executive_funnel', 'interview_conversion', 'compensation_benchmark', 'skill_gap_readiness', 'weekly_digest', 'mentor_review')),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  metrics_json TEXT NOT NULL DEFAULT '{}',
  funnel_stages_json TEXT NOT NULL DEFAULT '[]',
  recommendations_json TEXT NOT NULL DEFAULT '[]',
  narrative_markdown TEXT NOT NULL DEFAULT '',
  readiness_index REAL NOT NULL DEFAULT 0 CHECK (readiness_index >= 0 AND readiness_index <= 100),
  generation_status TEXT NOT NULL DEFAULT 'ready' CHECK (generation_status IN ('generating', 'ready', 'failed', 'archived')),
  share_token TEXT UNIQUE,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crs_user_created ON candidate_report_snapshots(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crs_type ON candidate_report_snapshots(user_id, report_type);

CREATE TABLE IF NOT EXISTS candidate_report_schedules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id TEXT REFERENCES candidate_report_templates(id) ON DELETE SET NULL,
  report_type TEXT NOT NULL CHECK (report_type IN ('executive_funnel', 'interview_conversion', 'compensation_benchmark', 'skill_gap_readiness', 'weekly_digest', 'mentor_review')),
  cadence TEXT NOT NULL DEFAULT 'weekly' CHECK (cadence IN ('weekly', 'biweekly', 'monthly')),
  delivery_channel TEXT NOT NULL DEFAULT 'in_app' CHECK (delivery_channel IN ('in_app', 'email', 'json_webhook')),
  recipient_email TEXT,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  next_run_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crsched_user_next ON candidate_report_schedules(user_id, is_enabled, next_run_at);

CREATE TABLE IF NOT EXISTS candidate_report_exports (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES candidate_report_snapshots(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  export_format TEXT NOT NULL CHECK (export_format IN ('json', 'csv', 'markdown', 'html')),
  byte_size INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crexp_report ON candidate_report_exports(report_id, created_at DESC);

CREATE VIEW IF NOT EXISTS v_candidate_report_inventory AS
SELECT
  s.id AS report_id,
  s.user_id,
  s.title,
  s.report_type,
  s.period_start,
  s.period_end,
  s.readiness_index,
  s.generation_status,
  COUNT(e.id) AS export_count,
  s.created_at
FROM candidate_report_snapshots s
LEFT JOIN candidate_report_exports e ON e.report_id = s.id
GROUP BY s.id;
