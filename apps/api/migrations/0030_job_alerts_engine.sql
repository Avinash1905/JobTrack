-- Job Alerts Engine: Alert Rules, Boolean AST Filters, Watchlists & Blocklists, Match Scoring History, Feedback Signals, and Delivery Batches

CREATE TABLE IF NOT EXISTS job_alert_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  boolean_query TEXT NOT NULL,
  parsed_ast_json TEXT NOT NULL DEFAULT '{}',
  required_skills_json TEXT NOT NULL DEFAULT '[]',
  excluded_keywords_json TEXT NOT NULL DEFAULT '[]',
  work_modes_json TEXT NOT NULL DEFAULT '["remote","hybrid","onsite"]',
  experience_levels_json TEXT NOT NULL DEFAULT '["mid","senior"]',
  min_salary_annual REAL NOT NULL DEFAULT 0,
  salary_currency TEXT NOT NULL DEFAULT 'USD',
  locations_json TEXT NOT NULL DEFAULT '[]',
  min_match_score INTEGER NOT NULL DEFAULT 65 CHECK (min_match_score BETWEEN 0 AND 100),
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('instant', 'hourly', 'daily', 'weekly', 'paused')),
  channels_json TEXT NOT NULL DEFAULT '["in_app","email"]',
  max_results_per_batch INTEGER NOT NULL DEFAULT 15 CHECK (max_results_per_batch BETWEEN 1 AND 100),
  dedupe_window_hours INTEGER NOT NULL DEFAULT 72,
  precision_score REAL NOT NULL DEFAULT 0.75,
  total_matches_found INTEGER NOT NULL DEFAULT 0,
  last_evaluated_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jar_user_freq ON job_alert_rules(user_id, frequency, updated_at DESC);

CREATE TABLE IF NOT EXISTS job_alert_watchlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_type TEXT NOT NULL CHECK (list_type IN ('company_boost', 'company_block', 'keyword_boost', 'keyword_block')),
  target_value TEXT NOT NULL,
  score_delta INTEGER NOT NULL DEFAULT 15 CHECK (score_delta BETWEEN -100 AND 100),
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, list_type, target_value)
);

CREATE INDEX IF NOT EXISTS idx_jaw_user_type ON job_alert_watchlists(user_id, list_type);

CREATE TABLE IF NOT EXISTS job_alert_matches (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL REFERENCES job_alert_rules(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  job_fingerprint TEXT NOT NULL,
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  location TEXT NOT NULL,
  work_mode TEXT NOT NULL,
  normalized_salary_max REAL,
  match_score INTEGER NOT NULL CHECK (match_score BETWEEN 0 AND 100),
  score_breakdown_json TEXT NOT NULL DEFAULT '{}',
  matched_terms_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'delivered', 'clicked', 'saved', 'applied', 'dismissed')),
  batch_id TEXT,
  matched_at TEXT NOT NULL,
  interacted_at TEXT,
  UNIQUE (rule_id, job_fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_jam_user_status ON job_alert_matches(user_id, status, matched_at DESC);
CREATE INDEX IF NOT EXISTS idx_jam_rule_score ON job_alert_matches(rule_id, match_score DESC);

CREATE TABLE IF NOT EXISTS job_alert_feedback (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES job_alert_matches(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL REFERENCES job_alert_rules(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  signal TEXT NOT NULL CHECK (signal IN ('thumbs_up', 'thumbs_down', 'applied', 'wrong_level', 'wrong_stack', 'salary_too_low', 'duplicate')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jaf_rule_signal ON job_alert_feedback(rule_id, signal);

CREATE TABLE IF NOT EXISTS job_alert_batches (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL REFERENCES job_alert_rules(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL,
  matches_included INTEGER NOT NULL DEFAULT 0,
  duplicates_suppressed INTEGER NOT NULL DEFAULT 0,
  avg_match_score REAL NOT NULL DEFAULT 0,
  channels_json TEXT NOT NULL DEFAULT '[]',
  dispatched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jab_user_time ON job_alert_batches(user_id, dispatched_at DESC);

CREATE VIEW IF NOT EXISTS v_job_alert_rule_telemetry AS
SELECT
  r.id AS rule_id,
  r.user_id,
  r.name,
  r.frequency,
  r.min_match_score,
  COUNT(m.id) AS total_matches,
  SUM(CASE WHEN m.status IN ('clicked', 'saved', 'applied') THEN 1 ELSE 0 END) AS positive_engagements,
  SUM(CASE WHEN m.status = 'dismissed' THEN 1 ELSE 0 END) AS dismissed_count,
  ROUND(AVG(COALESCE(m.match_score, 0)), 1) AS avg_score,
  MAX(m.matched_at) AS latest_match_at
FROM job_alert_rules r
LEFT JOIN job_alert_matches m ON m.rule_id = r.id
GROUP BY r.id, r.user_id, r.name, r.frequency, r.min_match_score;

CREATE TABLE IF NOT EXISTS job_alert_digest_templates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_by TEXT NOT NULL DEFAULT 'score_tier' CHECK (group_by IN ('score_tier', 'company', 'work_mode')),
  include_salary_band INTEGER NOT NULL DEFAULT 1,
  include_matched_terms INTEGER NOT NULL DEFAULT 1,
  max_summary_chars INTEGER NOT NULL DEFAULT 180,
  updated_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_job_alert_daily_signal_rollup AS
SELECT
  user_id,
  SUBSTR(matched_at, 1, 10) AS match_day,
  COUNT(*) AS total_matches,
  SUM(CASE WHEN status IN ('clicked', 'saved', 'applied') THEN 1 ELSE 0 END) AS engaged_count,
  SUM(CASE WHEN status = 'dismissed' THEN 1 ELSE 0 END) AS dismissed_count,
  ROUND(AVG(match_score), 1) AS avg_match_score
FROM job_alert_matches
GROUP BY user_id, SUBSTR(matched_at, 1, 10);
