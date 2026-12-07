-- Notification Preferences v2: Channel Endpoints, Granular Category Matrix, Quiet Hours, Escalation Chains, Routing Rules, Digest Templates, and Delivery Audit

CREATE TABLE IF NOT EXISTS notification_channel_endpoints (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('in_app', 'email', 'sms', 'slack', 'discord', 'webhook', 'mobile_push')),
  label TEXT NOT NULL,
  destination TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1,
  is_primary INTEGER NOT NULL DEFAULT 0,
  max_per_hour INTEGER NOT NULL DEFAULT 20 CHECK (max_per_hour BETWEEN 1 AND 500),
  failure_streak INTEGER NOT NULL DEFAULT 0,
  last_delivered_at TEXT,
  last_error TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nce_user_type ON notification_channel_endpoints(user_id, channel_type, enabled);

CREATE TABLE IF NOT EXISTS notification_category_matrix (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL,
  category_group TEXT NOT NULL CHECK (category_group IN ('applications', 'interviews', 'alerts', 'placement', 'outreach', 'security', 'billing')),
  in_app_enabled INTEGER NOT NULL DEFAULT 1,
  email_enabled INTEGER NOT NULL DEFAULT 1,
  sms_enabled INTEGER NOT NULL DEFAULT 0,
  slack_enabled INTEGER NOT NULL DEFAULT 0,
  push_enabled INTEGER NOT NULL DEFAULT 1,
  webhook_enabled INTEGER NOT NULL DEFAULT 0,
  delivery_mode TEXT NOT NULL DEFAULT 'realtime' CHECK (delivery_mode IN ('realtime', 'digest_hourly', 'digest_daily', 'digest_weekly', 'muted')),
  min_priority TEXT NOT NULL DEFAULT 'normal' CHECK (min_priority IN ('low', 'normal', 'high', 'urgent')),
  bypass_quiet_hours INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, category_key)
);

CREATE INDEX IF NOT EXISTS idx_ncm_user_group ON notification_category_matrix(user_id, category_group);

CREATE TABLE IF NOT EXISTS notification_quiet_schedules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  days_of_week_json TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  start_hhmm TEXT NOT NULL,
  end_hhmm TEXT NOT NULL,
  allow_urgent_bypass INTEGER NOT NULL DEFAULT 1,
  hold_strategy TEXT NOT NULL DEFAULT 'queue_until_end' CHECK (hold_strategy IN ('queue_until_end', 'roll_into_digest', 'drop_low_priority')),
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nqs_user_enabled ON notification_quiet_schedules(user_id, enabled);

CREATE TABLE IF NOT EXISTS notification_escalation_policies (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_category TEXT NOT NULL,
  min_priority TEXT NOT NULL DEFAULT 'high' CHECK (min_priority IN ('normal', 'high', 'urgent')),
  steps_json TEXT NOT NULL DEFAULT '[]',
  ack_timeout_minutes INTEGER NOT NULL DEFAULT 30 CHECK (ack_timeout_minutes BETWEEN 1 AND 1440),
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nep_user ON notification_escalation_policies(user_id, enabled);

CREATE TABLE IF NOT EXISTS notification_routing_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  priority_order INTEGER NOT NULL DEFAULT 100,
  match_category_pattern TEXT NOT NULL DEFAULT '*',
  match_keyword TEXT NOT NULL DEFAULT '',
  match_min_priority TEXT NOT NULL DEFAULT 'low' CHECK (match_min_priority IN ('low', 'normal', 'high', 'urgent')),
  target_channel_types_json TEXT NOT NULL DEFAULT '["in_app"]',
  override_mode TEXT NOT NULL DEFAULT 'inherit' CHECK (override_mode IN ('inherit', 'force_realtime', 'force_digest', 'suppress')),
  tag_label TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  hit_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nrr_user_order ON notification_routing_rules(user_id, priority_order ASC);

CREATE TABLE IF NOT EXISTS notification_digest_configs (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  cadence TEXT NOT NULL DEFAULT 'daily' CHECK (cadence IN ('hourly', 'daily', 'weekly', 'off')),
  send_hour_utc INTEGER NOT NULL DEFAULT 14 CHECK (send_hour_utc BETWEEN 0 AND 23),
  send_day_of_week INTEGER NOT NULL DEFAULT 1 CHECK (send_day_of_week BETWEEN 0 AND 6),
  group_by TEXT NOT NULL DEFAULT 'category' CHECK (group_by IN ('category', 'priority', 'company')),
  max_items_per_digest INTEGER NOT NULL DEFAULT 25 CHECK (max_items_per_digest BETWEEN 5 AND 100),
  include_summary_metrics INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_delivery_audit (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint_id TEXT REFERENCES notification_channel_endpoints(id) ON DELETE SET NULL,
  category_key TEXT NOT NULL,
  channel_type TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  decision TEXT NOT NULL CHECK (decision IN ('delivered', 'queued_quiet_hours', 'batched_digest', 'rate_limited', 'suppressed', 'bounced')),
  reason TEXT NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nda_user_created ON notification_delivery_audit(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nda_decision ON notification_delivery_audit(user_id, decision);

CREATE VIEW IF NOT EXISTS v_notification_channel_health AS
SELECT
  e.user_id,
  e.id AS endpoint_id,
  e.channel_type,
  e.label,
  e.verified,
  e.enabled,
  e.failure_streak,
  COUNT(a.id) AS total_attempts,
  SUM(CASE WHEN a.decision = 'delivered' THEN 1 ELSE 0 END) AS delivered_count,
  SUM(CASE WHEN a.decision = 'bounced' THEN 1 ELSE 0 END) AS bounced_count,
  SUM(CASE WHEN a.decision = 'rate_limited' THEN 1 ELSE 0 END) AS rate_limited_count,
  ROUND(AVG(COALESCE(a.latency_ms, 0)), 1) AS avg_latency_ms
FROM notification_channel_endpoints e
LEFT JOIN notification_delivery_audit a ON a.endpoint_id = e.id
GROUP BY e.user_id, e.id, e.channel_type, e.label, e.verified, e.enabled, e.failure_streak;

CREATE VIEW IF NOT EXISTS v_notification_mute_coverage AS
SELECT
  user_id,
  category_group,
  COUNT(*) AS total_categories,
  SUM(CASE WHEN delivery_mode = 'muted' THEN 1 ELSE 0 END) AS muted_count,
  SUM(CASE WHEN delivery_mode = 'realtime' THEN 1 ELSE 0 END) AS realtime_count,
  SUM(CASE WHEN delivery_mode LIKE 'digest_%' THEN 1 ELSE 0 END) AS digest_count,
  SUM(CASE WHEN bypass_quiet_hours = 1 THEN 1 ELSE 0 END) AS quiet_bypass_count
FROM notification_category_matrix
GROUP BY user_id, category_group;
