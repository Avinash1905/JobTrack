-- Advanced Reporting V2: Report definitions, recurring schedules, execution runs,
-- KPI time-series snapshots, shareable executive briefs, and rollup views.

CREATE TABLE IF NOT EXISTS report_definitions_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  template_key TEXT NOT NULL DEFAULT 'custom',
  dataset TEXT NOT NULL CHECK (dataset IN ('applications_funnel', 'interview_loops', 'compensation_offers', 'source_attribution', 'career_velocity', 'cohort_retention')),
  metrics_json TEXT NOT NULL DEFAULT '[]',
  dimensions_json TEXT NOT NULL DEFAULT '[]',
  filters_json TEXT NOT NULL DEFAULT '{}',
  chart_type TEXT NOT NULL DEFAULT 'bar' CHECK (chart_type IN ('bar', 'line', 'funnel', 'table', 'area', 'kpi_grid')),
  sort_by TEXT NOT NULL DEFAULT 'period',
  sort_dir TEXT NOT NULL DEFAULT 'desc' CHECK (sort_dir IN ('asc', 'desc')),
  is_starred INTEGER NOT NULL DEFAULT 0 CHECK (is_starred IN (0, 1)),
  run_count INTEGER NOT NULL DEFAULT 0,
  last_run_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_report_defs_v2_owner ON report_definitions_v2(owner_user_id, is_starred DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS report_schedules_v2 (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES report_definitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cadence TEXT NOT NULL CHECK (cadence IN ('daily', 'weekly', 'biweekly', 'monthly', 'quarterly')),
  day_of_week INTEGER CHECK (day_of_week IS NULL OR (day_of_week BETWEEN 0 AND 6)),
  hour_utc INTEGER NOT NULL DEFAULT 8 CHECK (hour_utc BETWEEN 0 AND 23),
  export_format TEXT NOT NULL DEFAULT 'markdown' CHECK (export_format IN ('csv', 'json', 'markdown', 'html')),
  recipients_json TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  next_run_at TEXT NOT NULL,
  last_run_at TEXT,
  last_status TEXT NOT NULL DEFAULT 'scheduled' CHECK (last_status IN ('scheduled', 'succeeded', 'failed', 'paused')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_report_schedules_v2_next ON report_schedules_v2(enabled, next_run_at ASC);

CREATE TABLE IF NOT EXISTS report_runs_v2 (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES report_definitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trigger_source TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_source IN ('manual', 'schedule', 'api')),
  export_format TEXT NOT NULL DEFAULT 'json' CHECK (export_format IN ('csv', 'json', 'markdown', 'html')),
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  row_count INTEGER NOT NULL DEFAULT 0,
  execution_ms INTEGER NOT NULL DEFAULT 0,
  summary_kpis_json TEXT NOT NULL DEFAULT '{}',
  anomalies_json TEXT NOT NULL DEFAULT '[]',
  rows_json TEXT NOT NULL DEFAULT '[]',
  rendered_artifact TEXT NOT NULL DEFAULT '',
  checksum TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_report_runs_v2_report ON report_runs_v2(report_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_metric_snapshots_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL,
  period_start TEXT NOT NULL,
  dataset TEXT NOT NULL,
  dimension_key TEXT NOT NULL DEFAULT 'all',
  applications_count INTEGER NOT NULL DEFAULT 0,
  responses_count INTEGER NOT NULL DEFAULT 0,
  interviews_count INTEGER NOT NULL DEFAULT 0,
  offers_count INTEGER NOT NULL DEFAULT 0,
  avg_cycle_days REAL NOT NULL DEFAULT 0,
  median_comp_usd INTEGER NOT NULL DEFAULT 0,
  satisfaction_score REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_metric_snapshots_v2_user_period ON report_metric_snapshots_v2(owner_user_id, dataset, period_start ASC);

CREATE TABLE IF NOT EXISTS report_share_links_v2 (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES report_definitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  share_token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  allow_csv_download INTEGER NOT NULL DEFAULT 1 CHECK (allow_csv_download IN (0, 1)),
  expires_at TEXT NOT NULL,
  view_count INTEGER NOT NULL DEFAULT 0,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_report_run_health_v2 AS
SELECT
  d.id AS report_id,
  d.owner_user_id,
  d.name,
  d.dataset,
  d.chart_type,
  d.run_count,
  d.last_run_at,
  COUNT(r.id) AS total_recorded_runs,
  SUM(CASE WHEN r.status = 'completed' THEN 1 ELSE 0 END) AS completed_runs,
  ROUND(AVG(r.execution_ms), 1) AS avg_execution_ms,
  MAX(r.row_count) AS max_row_count
FROM report_definitions_v2 d
LEFT JOIN report_runs_v2 r ON r.report_id = d.id
GROUP BY d.id;

CREATE VIEW IF NOT EXISTS v_executive_kpi_rollup_v2 AS
SELECT
  owner_user_id,
  dataset,
  COUNT(*) AS periods_count,
  SUM(applications_count) AS total_applications,
  SUM(responses_count) AS total_responses,
  SUM(interviews_count) AS total_interviews,
  SUM(offers_count) AS total_offers,
  ROUND(SUM(responses_count) * 100.0 / MAX(SUM(applications_count), 1), 1) AS response_rate_pct,
  ROUND(SUM(offers_count) * 100.0 / MAX(SUM(interviews_count), 1), 1) AS interview_to_offer_pct,
  ROUND(AVG(avg_cycle_days), 1) AS mean_cycle_days,
  ROUND(AVG(median_comp_usd), 0) AS mean_median_comp_usd
FROM report_metric_snapshots_v2
GROUP BY owner_user_id, dataset;

CREATE TRIGGER IF NOT EXISTS trg_report_run_increment_v2
AFTER INSERT ON report_runs_v2
FOR EACH ROW
WHEN NEW.status = 'completed'
BEGIN
  UPDATE report_definitions_v2
  SET run_count = run_count + 1,
      last_run_at = NEW.created_at,
      updated_at = NEW.created_at
  WHERE id = NEW.report_id;
END;
