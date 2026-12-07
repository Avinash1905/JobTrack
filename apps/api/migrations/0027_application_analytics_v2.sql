-- Application Analytics v2: Funnel Snapshots, Stage SLA Policies, Attribution, Experiments, Cohorts, and Goals

CREATE TABLE IF NOT EXISTS analytics_funnel_snapshots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  snapshot_name TEXT NOT NULL,
  window_start TEXT NOT NULL,
  window_end TEXT NOT NULL,
  role_family TEXT NOT NULL DEFAULT 'all',
  work_mode TEXT NOT NULL DEFAULT 'all' CHECK (work_mode IN ('all', 'remote', 'hybrid', 'onsite')),
  total_applications INTEGER NOT NULL DEFAULT 0,
  response_rate REAL NOT NULL DEFAULT 0,
  interview_rate REAL NOT NULL DEFAULT 0,
  offer_rate REAL NOT NULL DEFAULT 0,
  acceptance_rate REAL NOT NULL DEFAULT 0,
  median_days_to_response REAL NOT NULL DEFAULT 0,
  median_days_to_offer REAL NOT NULL DEFAULT 0,
  stage_counts_json TEXT NOT NULL DEFAULT '{}',
  source_breakdown_json TEXT NOT NULL DEFAULT '[]',
  bottleneck_stage TEXT,
  health_score INTEGER NOT NULL DEFAULT 0 CHECK (health_score BETWEEN 0 AND 100),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_afs_user_window ON analytics_funnel_snapshots(user_id, window_start DESC, window_end DESC);
CREATE INDEX IF NOT EXISTS idx_afs_user_role ON analytics_funnel_snapshots(user_id, role_family);

CREATE TABLE IF NOT EXISTS analytics_stage_slas (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  stage_label TEXT NOT NULL,
  target_days REAL NOT NULL CHECK (target_days > 0),
  warning_days REAL NOT NULL CHECK (warning_days > 0),
  critical_days REAL NOT NULL CHECK (critical_days >= warning_days),
  expected_conversion_pct REAL NOT NULL CHECK (expected_conversion_pct BETWEEN 0 AND 100),
  auto_nudge_enabled INTEGER NOT NULL DEFAULT 1,
  escalation_channel TEXT NOT NULL DEFAULT 'in_app' CHECK (escalation_channel IN ('in_app', 'email', 'slack', 'none')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, stage_key)
);

CREATE INDEX IF NOT EXISTS idx_ass_user ON analytics_stage_slas(user_id, stage_key);

CREATE TABLE IF NOT EXISTS analytics_experiments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  hypothesis TEXT NOT NULL,
  dimension TEXT NOT NULL CHECK (dimension IN ('resume_variant', 'cover_letter', 'outreach_channel', 'apply_timing', 'referral_strategy', 'portfolio_link')),
  control_label TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  control_trials INTEGER NOT NULL DEFAULT 0 CHECK (control_trials >= 0),
  control_successes INTEGER NOT NULL DEFAULT 0 CHECK (control_successes >= 0),
  variant_trials INTEGER NOT NULL DEFAULT 0 CHECK (variant_trials >= 0),
  variant_successes INTEGER NOT NULL DEFAULT 0 CHECK (variant_successes >= 0),
  confidence_level REAL NOT NULL DEFAULT 0.95 CHECK (confidence_level > 0.5 AND confidence_level < 1.0),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('draft', 'running', 'paused', 'concluded', 'archived')),
  winner TEXT NOT NULL DEFAULT 'inconclusive' CHECK (winner IN ('control', 'variant', 'inconclusive')),
  p_value REAL,
  uplift_pct REAL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ae_user_status ON analytics_experiments(user_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS analytics_cohort_metrics (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cohort_label TEXT NOT NULL,
  cohort_start TEXT NOT NULL,
  cohort_end TEXT NOT NULL,
  applications_count INTEGER NOT NULL DEFAULT 0,
  week_1_active INTEGER NOT NULL DEFAULT 0,
  week_2_active INTEGER NOT NULL DEFAULT 0,
  week_4_active INTEGER NOT NULL DEFAULT 0,
  week_8_active INTEGER NOT NULL DEFAULT 0,
  week_12_active INTEGER NOT NULL DEFAULT 0,
  offers_count INTEGER NOT NULL DEFAULT 0,
  rejections_count INTEGER NOT NULL DEFAULT 0,
  ghosted_count INTEGER NOT NULL DEFAULT 0,
  avg_match_score REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, cohort_label)
);

CREATE INDEX IF NOT EXISTS idx_acm_user_start ON analytics_cohort_metrics(user_id, cohort_start DESC);

CREATE TABLE IF NOT EXISTS analytics_goal_targets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  metric_key TEXT NOT NULL CHECK (metric_key IN ('weekly_applications', 'response_rate_pct', 'interview_conversion_pct', 'referral_share_pct', 'offer_count', 'max_ghosted_pct', 'median_prep_hours')),
  target_value REAL NOT NULL,
  current_value REAL NOT NULL DEFAULT 0,
  period TEXT NOT NULL DEFAULT 'monthly' CHECK (period IN ('weekly', 'monthly', 'quarterly')),
  status TEXT NOT NULL DEFAULT 'on_track' CHECK (status IN ('on_track', 'at_risk', 'behind', 'achieved')),
  due_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agt_user_period ON analytics_goal_targets(user_id, period, status);

CREATE TABLE IF NOT EXISTS analytics_attribution_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  touchpoint_channel TEXT NOT NULL,
  touchpoint_stage TEXT NOT NULL,
  touchpoint_order INTEGER NOT NULL DEFAULT 1,
  weight_first_touch REAL NOT NULL DEFAULT 0,
  weight_last_touch REAL NOT NULL DEFAULT 0,
  weight_linear REAL NOT NULL DEFAULT 0,
  weight_time_decay REAL NOT NULL DEFAULT 0,
  weight_u_shaped REAL NOT NULL DEFAULT 0,
  outcome_reached INTEGER NOT NULL DEFAULT 0,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aae_user_channel ON analytics_attribution_events(user_id, touchpoint_channel, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_aae_app ON analytics_attribution_events(application_id);

CREATE TABLE IF NOT EXISTS analytics_anomaly_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  category TEXT NOT NULL CHECK (category IN ('conversion_drop', 'sla_breach', 'velocity_stall', 'ghosting_spike', 'source_decay')),
  metric_name TEXT NOT NULL,
  observed_value REAL NOT NULL,
  baseline_value REAL NOT NULL,
  z_score REAL NOT NULL,
  summary TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  acknowledged_at TEXT,
  detected_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aaa_user_ack ON analytics_anomaly_alerts(user_id, acknowledged_at, detected_at DESC);

CREATE VIEW IF NOT EXISTS v_analytics_stage_conversion_summary AS
SELECT
  a.user_id,
  a.stage_key,
  COUNT(*) AS total_in_stage,
  ROUND(AVG(COALESCE(a.match_score, 0)), 2) AS avg_match_score,
  ROUND(AVG(JULIANDAY('now') - JULIANDAY(a.stage_entered_at)), 2) AS avg_days_in_stage,
  MAX(JULIANDAY('now') - JULIANDAY(a.stage_entered_at)) AS max_days_in_stage,
  SUM(CASE WHEN a.archived_at IS NOT NULL THEN 1 ELSE 0 END) AS archived_count
FROM applications a
GROUP BY a.user_id, a.stage_key;

CREATE VIEW IF NOT EXISTS v_analytics_source_attribution_rollup AS
SELECT
  user_id,
  touchpoint_channel,
  COUNT(*) AS touchpoints,
  ROUND(SUM(weight_first_touch), 3) AS first_touch_credit,
  ROUND(SUM(weight_last_touch), 3) AS last_touch_credit,
  ROUND(SUM(weight_linear), 3) AS linear_credit,
  ROUND(SUM(weight_time_decay), 3) AS time_decay_credit,
  ROUND(SUM(weight_u_shaped), 3) AS u_shaped_credit,
  SUM(outcome_reached) AS outcomes_attributed
FROM analytics_attribution_events
GROUP BY user_id, touchpoint_channel;

CREATE VIEW IF NOT EXISTS v_analytics_experiment_leaderboard AS
SELECT
  id,
  user_id,
  title,
  dimension,
  status,
  winner,
  control_trials,
  control_successes,
  variant_trials,
  variant_successes,
  ROUND(CASE WHEN control_trials > 0 THEN (CAST(control_successes AS REAL) / control_trials) * 100 ELSE 0 END, 2) AS control_rate_pct,
  ROUND(CASE WHEN variant_trials > 0 THEN (CAST(variant_successes AS REAL) / variant_trials) * 100 ELSE 0 END, 2) AS variant_rate_pct,
  uplift_pct,
  p_value,
  updated_at
FROM analytics_experiments;
