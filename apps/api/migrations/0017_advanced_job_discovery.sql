CREATE TABLE IF NOT EXISTS job_discovery_feeds (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('greenhouse', 'lever', 'ashby', 'workday', 'rss', 'custom_json', 'curated_board')),
  feed_url TEXT NOT NULL,
  boolean_query TEXT NOT NULL DEFAULT '',
  filters_json TEXT NOT NULL DEFAULT '{}',
  sync_interval_minutes INTEGER NOT NULL DEFAULT 180 CHECK (sync_interval_minutes BETWEEN 15 AND 10080),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'error', 'archived')),
  last_synced_at TEXT,
  last_error_message TEXT,
  total_ingested INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jd_feeds_user_status ON job_discovery_feeds(user_id, status);

CREATE TABLE IF NOT EXISTS job_search_queries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  raw_query TEXT NOT NULL,
  parsed_ast_json TEXT NOT NULL DEFAULT '{}',
  target_locations_json TEXT NOT NULL DEFAULT '[]',
  work_modes_json TEXT NOT NULL DEFAULT '[]',
  experience_levels_json TEXT NOT NULL DEFAULT '[]',
  min_annual_usd REAL,
  max_annual_usd REAL,
  required_skills_json TEXT NOT NULL DEFAULT '[]',
  excluded_companies_json TEXT NOT NULL DEFAULT '[]',
  alert_cadence TEXT NOT NULL DEFAULT 'daily' CHECK (alert_cadence IN ('realtime', 'daily', 'weekly', 'muted')),
  is_pinned INTEGER NOT NULL DEFAULT 0,
  execution_count INTEGER NOT NULL DEFAULT 0,
  last_executed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jd_queries_user_pinned ON job_search_queries(user_id, is_pinned DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS job_match_evaluations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  query_id TEXT REFERENCES job_search_queries(id) ON DELETE SET NULL,
  overall_score REAL NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  skill_score REAL NOT NULL CHECK (skill_score BETWEEN 0 AND 100),
  compensation_score REAL NOT NULL CHECK (compensation_score BETWEEN 0 AND 100),
  location_score REAL NOT NULL CHECK (location_score BETWEEN 0 AND 100),
  seniority_score REAL NOT NULL CHECK (seniority_score BETWEEN 0 AND 100),
  freshness_score REAL NOT NULL CHECK (freshness_score BETWEEN 0 AND 100),
  matched_skills_json TEXT NOT NULL DEFAULT '[]',
  missing_skills_json TEXT NOT NULL DEFAULT '[]',
  cola_adjusted_min REAL,
  cola_adjusted_max REAL,
  recommendation_tier TEXT NOT NULL CHECK (recommendation_tier IN ('top_pick', 'strong_fit', 'stretch', 'monitor', 'skip')),
  explanation_summary TEXT NOT NULL DEFAULT '',
  evaluated_at TEXT NOT NULL,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_jd_match_user_score ON job_match_evaluations(user_id, overall_score DESC);
CREATE INDEX IF NOT EXISTS idx_jd_match_tier ON job_match_evaluations(user_id, recommendation_tier);

CREATE TABLE IF NOT EXISTS job_triage_decisions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('shortlisted', 'deep_dive', 'applied', 'snoozed', 'dismissed')),
  dismiss_reason TEXT CHECK (dismiss_reason IN ('low_comp', 'location_mismatch', 'stack_mismatch', 'overqualified', 'underqualified', 'company_culture', 'duplicate', 'expired', 'other')),
  priority_rank INTEGER NOT NULL DEFAULT 3 CHECK (priority_rank BETWEEN 1 AND 5),
  snooze_until TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  decided_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_jd_triage_user_decision ON job_triage_decisions(user_id, decision, priority_rank);

CREATE TABLE IF NOT EXISTS job_alert_digests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query_id TEXT NOT NULL REFERENCES job_search_queries(id) ON DELETE CASCADE,
  digest_date TEXT NOT NULL,
  matched_job_ids_json TEXT NOT NULL DEFAULT '[]',
  top_score REAL NOT NULL DEFAULT 0,
  delivery_channel TEXT NOT NULL DEFAULT 'in_app' CHECK (delivery_channel IN ('in_app', 'email', 'slack', 'webhook')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'read', 'failed')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jd_digests_user_date ON job_alert_digests(user_id, digest_date DESC);

CREATE TABLE IF NOT EXISTS job_market_snapshots (
  id TEXT PRIMARY KEY,
  role_family TEXT NOT NULL,
  experience_level TEXT NOT NULL,
  location_hub TEXT NOT NULL,
  sample_size INTEGER NOT NULL DEFAULT 0,
  p25_annual_usd REAL NOT NULL,
  p50_annual_usd REAL NOT NULL,
  p75_annual_usd REAL NOT NULL,
  p90_annual_usd REAL NOT NULL,
  remote_share_pct REAL NOT NULL DEFAULT 0,
  top_skills_json TEXT NOT NULL DEFAULT '[]',
  snapshot_date TEXT NOT NULL,
  UNIQUE (role_family, experience_level, location_hub, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_jd_market_lookup ON job_market_snapshots(role_family, experience_level, snapshot_date DESC);

CREATE VIEW IF NOT EXISTS v_job_discovery_ranked_feed AS
SELECT
  j.id AS job_id,
  j.company_name,
  j.title,
  j.location,
  j.work_mode,
  j.employment_type,
  j.experience_level,
  j.normalized_annual_min,
  j.normalized_annual_max,
  j.salary_currency,
  j.skills_json,
  j.published_at,
  j.status AS job_status,
  e.user_id,
  e.overall_score,
  e.skill_score,
  e.compensation_score,
  e.cola_adjusted_min,
  e.cola_adjusted_max,
  e.recommendation_tier,
  t.decision AS triage_decision,
  t.priority_rank,
  t.snooze_until
FROM jobs j
LEFT JOIN job_match_evaluations e ON e.job_id = j.id
LEFT JOIN job_triage_decisions t ON t.job_id = j.id AND t.user_id = e.user_id
WHERE j.status = 'open';

CREATE VIEW IF NOT EXISTS v_job_discovery_user_funnel AS
SELECT
  user_id,
  COUNT(*) AS total_triaged,
  SUM(CASE WHEN decision = 'shortlisted' THEN 1 ELSE 0 END) AS shortlisted_count,
  SUM(CASE WHEN decision = 'deep_dive' THEN 1 ELSE 0 END) AS deep_dive_count,
  SUM(CASE WHEN decision = 'applied' THEN 1 ELSE 0 END) AS applied_count,
  SUM(CASE WHEN decision = 'snoozed' THEN 1 ELSE 0 END) AS snoozed_count,
  SUM(CASE WHEN decision = 'dismissed' THEN 1 ELSE 0 END) AS dismissed_count
FROM job_triage_decisions
GROUP BY user_id;

CREATE TRIGGER IF NOT EXISTS trg_jd_query_touch_updated
AFTER UPDATE ON job_search_queries
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE job_search_queries
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;
