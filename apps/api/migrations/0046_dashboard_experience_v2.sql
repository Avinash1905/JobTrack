-- Dashboard Experience V2: Multi-workspace widget grid layouts, collision-free positioning,
-- pinned shortcuts, prioritized action feed, telemetry events, and engagement rollup views.

CREATE TABLE IF NOT EXISTS dashboard_workspaces_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_key TEXT NOT NULL DEFAULT 'active_job_seeker',
  columns_count INTEGER NOT NULL DEFAULT 12 CHECK (columns_count IN (4, 6, 12)),
  refresh_interval_sec INTEGER NOT NULL DEFAULT 300 CHECK (refresh_interval_sec BETWEEN 30 AND 3600),
  density TEXT NOT NULL DEFAULT 'comfortable' CHECK (density IN ('compact', 'comfortable', 'spacious')),
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dash_workspaces_v2_user ON dashboard_workspaces_v2(user_id, is_default DESC);

CREATE TABLE IF NOT EXISTS dashboard_widgets_v2 (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES dashboard_workspaces_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  widget_type TEXT NOT NULL CHECK (widget_type IN (
    'pipeline_funnel',
    'weekly_velocity_spark',
    'upcoming_interviews',
    'offer_comp_radar',
    'career_readiness_gauge',
    'company_watchlist_pulse',
    'action_inbox',
    'streak_xp_ring',
    'goal_pacing_meter',
    'recent_notes_feed'
  )),
  title TEXT NOT NULL,
  grid_x INTEGER NOT NULL DEFAULT 0 CHECK (grid_x >= 0 AND grid_x < 12),
  grid_y INTEGER NOT NULL DEFAULT 0 CHECK (grid_y >= 0),
  grid_w INTEGER NOT NULL DEFAULT 4 CHECK (grid_w BETWEEN 2 AND 12),
  grid_h INTEGER NOT NULL DEFAULT 2 CHECK (grid_h BETWEEN 1 AND 8),
  config_json TEXT NOT NULL DEFAULT '{}',
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
  is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dash_widgets_v2_workspace ON dashboard_widgets_v2(workspace_id, is_visible, grid_y, grid_x);

CREATE TABLE IF NOT EXISTS dashboard_pinned_items_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('job', 'application', 'company', 'report', 'career_track', 'interview')),
  entity_id TEXT NOT NULL,
  label TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  target_route TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_dash_pins_v2_user ON dashboard_pinned_items_v2(user_id, sort_order ASC);

CREATE TABLE IF NOT EXISTS dashboard_action_feed_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('interview_prep', 'follow_up', 'offer_deadline', 'skill_gap', 'profile_hygiene')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  urgency_score INTEGER NOT NULL DEFAULT 50 CHECK (urgency_score BETWEEN 0 AND 100),
  due_at TEXT,
  action_route TEXT NOT NULL DEFAULT '/dashboard',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'snoozed', 'completed', 'dismissed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dash_actions_v2_user_status ON dashboard_action_feed_v2(user_id, status, urgency_score DESC);

CREATE TABLE IF NOT EXISTS dashboard_telemetry_events_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id TEXT REFERENCES dashboard_workspaces_v2(id) ON DELETE SET NULL,
  widget_id TEXT REFERENCES dashboard_widgets_v2(id) ON DELETE SET NULL,
  widget_type TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'click', 'expand', 'refresh', 'reposition', 'hide')),
  render_ms INTEGER NOT NULL DEFAULT 0 CHECK (render_ms >= 0),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dash_telemetry_v2_user_time ON dashboard_telemetry_events_v2(user_id, created_at DESC);

CREATE VIEW IF NOT EXISTS v_dashboard_workspace_summary_v2 AS
SELECT
  w.id AS workspace_id,
  w.user_id,
  w.name,
  w.template_key,
  w.columns_count,
  w.density,
  w.is_default,
  COUNT(wg.id) AS total_widgets,
  SUM(CASE WHEN wg.is_visible = 1 THEN 1 ELSE 0 END) AS visible_widgets,
  SUM(CASE WHEN wg.is_pinned = 1 THEN 1 ELSE 0 END) AS pinned_widgets,
  COALESCE(MAX(wg.grid_y + wg.grid_h), 0) AS total_grid_rows,
  w.updated_at
FROM dashboard_workspaces_v2 w
LEFT JOIN dashboard_widgets_v2 wg ON wg.workspace_id = w.id
GROUP BY w.id;

CREATE VIEW IF NOT EXISTS v_widget_engagement_stats_v2 AS
SELECT
  user_id,
  widget_type,
  COUNT(*) AS total_events,
  SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS click_count,
  SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impression_count,
  ROUND(AVG(render_ms), 1) AS avg_render_ms,
  MAX(created_at) AS last_interacted_at
FROM dashboard_telemetry_events_v2
GROUP BY user_id, widget_type;

CREATE TRIGGER IF NOT EXISTS trg_dash_widget_touch_workspace_v2
AFTER INSERT ON dashboard_widgets_v2
FOR EACH ROW
BEGIN
  UPDATE dashboard_workspaces_v2
  SET updated_at = NEW.updated_at
  WHERE id = NEW.workspace_id;
END;
