-- Activity History v2: Unified career activity ledger, session/entity correlation, cadence streaks, daily digests, and pinned milestones

CREATE TABLE IF NOT EXISTS activity_timeline_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('application', 'interview', 'resume', 'skill_prep', 'outreach', 'search', 'offer', 'system')),
  action_code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  entity_type TEXT CHECK (entity_type IN ('job', 'application', 'interview', 'resume', 'skill', 'company', 'preset', 'offer')),
  entity_id TEXT,
  entity_label TEXT,
  impact_score INTEGER NOT NULL DEFAULT 10 CHECK (impact_score >= 0 AND impact_score <= 100),
  xp_awarded INTEGER NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (duration_minutes >= 0),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'mentor_shared', 'team_shared')),
  is_milestone INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  correlation_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  occurred_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ate_user_occurred ON activity_timeline_events(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_ate_user_cat_date ON activity_timeline_events(user_id, category, occurred_date DESC);
CREATE INDEX IF NOT EXISTS idx_ate_entity ON activity_timeline_events(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_ate_correlation ON activity_timeline_events(correlation_id);

CREATE TABLE IF NOT EXISTS activity_daily_rollups (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_date TEXT NOT NULL,
  total_events INTEGER NOT NULL DEFAULT 0,
  total_xp INTEGER NOT NULL DEFAULT 0,
  total_minutes INTEGER NOT NULL DEFAULT 0,
  applications_count INTEGER NOT NULL DEFAULT 0,
  interviews_count INTEGER NOT NULL DEFAULT 0,
  outreach_count INTEGER NOT NULL DEFAULT 0,
  prep_count INTEGER NOT NULL DEFAULT 0,
  intensity_level INTEGER NOT NULL DEFAULT 0 CHECK (intensity_level BETWEEN 0 AND 4),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, activity_date)
);

CREATE INDEX IF NOT EXISTS idx_adr_user_date ON activity_daily_rollups(user_id, activity_date DESC);

CREATE TABLE IF NOT EXISTS activity_bookmarks_annotations (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES activity_timeline_events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_text TEXT NOT NULL,
  sentiment TEXT NOT NULL DEFAULT 'neutral' CHECK (sentiment IN ('positive', 'neutral', 'blocked', 'win')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aba_event ON activity_bookmarks_annotations(event_id);

CREATE TABLE IF NOT EXISTS activity_cadence_targets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_min_events INTEGER NOT NULL DEFAULT 3,
  weekly_target_xp INTEGER NOT NULL DEFAULT 350,
  weekly_target_minutes INTEGER NOT NULL DEFAULT 420,
  focus_categories_json TEXT NOT NULL DEFAULT '["application","interview","skill_prep"]',
  digest_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_activity_category_summary AS
SELECT
  user_id,
  category,
  COUNT(*) AS event_count,
  COALESCE(SUM(xp_awarded), 0) AS total_xp,
  COALESCE(SUM(duration_minutes), 0) AS total_minutes,
  COALESCE(ROUND(AVG(impact_score), 1), 0) AS avg_impact,
  MAX(occurred_at) AS last_occurred_at
FROM activity_timeline_events
GROUP BY user_id, category;

CREATE VIEW IF NOT EXISTS v_activity_milestones AS
SELECT
  id,
  user_id,
  category,
  action_code,
  title,
  entity_label,
  impact_score,
  xp_awarded,
  occurred_at
FROM activity_timeline_events
WHERE is_milestone = 1 OR is_pinned = 1;
