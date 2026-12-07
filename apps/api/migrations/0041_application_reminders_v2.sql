-- Application Reminders v2: Rules, Reminder Instances, Digests, Quiet Windows, and Delivery Logs

CREATE TABLE IF NOT EXISTS app_reminder_rules_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('application_deadline', 'follow_up_due', 'interview_prep', 'thank_you_note', 'offer_expiry', 'stage_sla_stale', 'custom_cadence')),
  lead_hours INTEGER NOT NULL DEFAULT 24,
  repeat_interval_hours INTEGER,
  max_repeats INTEGER NOT NULL DEFAULT 3,
  channels_json TEXT NOT NULL DEFAULT '["in_app"]',
  escalation_tier TEXT NOT NULL DEFAULT 'standard' CHECK (escalation_tier IN ('gentle', 'standard', 'aggressive')),
  business_days_only INTEGER NOT NULL DEFAULT 1,
  target_stages_json TEXT NOT NULL DEFAULT '["applied","screening","interviewing"]',
  enabled INTEGER NOT NULL DEFAULT 1,
  last_evaluated_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_app_rem_rules_v2_user ON app_reminder_rules_v2(user_id, enabled);

CREATE TABLE IF NOT EXISTS app_reminder_instances_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule_id TEXT REFERENCES app_reminder_rules_v2(id) ON DELETE SET NULL,
  application_id TEXT REFERENCES applications(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL DEFAULT '',
  role_title TEXT NOT NULL DEFAULT '',
  reminder_type TEXT NOT NULL CHECK (reminder_type IN ('application_deadline', 'follow_up_due', 'interview_prep', 'thank_you_note', 'offer_expiry', 'stage_sla_stale', 'custom_cadence')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  urgency_score REAL NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'snoozed', 'completed', 'dismissed', 'overdue')),
  channels_json TEXT NOT NULL DEFAULT '["in_app"]',
  due_at TEXT NOT NULL,
  scheduled_send_at TEXT NOT NULL,
  snoozed_until TEXT,
  snooze_count INTEGER NOT NULL DEFAULT 0,
  recurrence_rule TEXT,
  completed_at TEXT,
  dismissed_at TEXT,
  action_url TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_app_rem_inst_v2_user_due ON app_reminder_instances_v2(user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_app_rem_inst_v2_app ON app_reminder_instances_v2(application_id);

CREATE TABLE IF NOT EXISTS app_reminder_quiet_windows_v2 (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  quiet_start_hour INTEGER NOT NULL DEFAULT 22 CHECK (quiet_start_hour BETWEEN 0 AND 23),
  quiet_end_hour INTEGER NOT NULL DEFAULT 8 CHECK (quiet_end_hour BETWEEN 0 AND 23),
  weekend_digest_only INTEGER NOT NULL DEFAULT 1,
  daily_digest_hour INTEGER NOT NULL DEFAULT 9 CHECK (daily_digest_hour BETWEEN 0 AND 23),
  max_daily_alerts INTEGER NOT NULL DEFAULT 12,
  channels_priority_json TEXT NOT NULL DEFAULT '["in_app","email","webhook"]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_reminder_digests_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  digest_date TEXT NOT NULL,
  reminder_count INTEGER NOT NULL DEFAULT 0,
  urgent_count INTEGER NOT NULL DEFAULT 0,
  overdue_count INTEGER NOT NULL DEFAULT 0,
  summary_markdown TEXT NOT NULL,
  reminder_ids_json TEXT NOT NULL DEFAULT '[]',
  delivered_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, digest_date)
);

CREATE TABLE IF NOT EXISTS app_reminder_delivery_logs_v2 (
  id TEXT PRIMARY KEY,
  reminder_id TEXT NOT NULL REFERENCES app_reminder_instances_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email', 'webhook')),
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('queued', 'sent', 'deferred_quiet_hours', 'failed')),
  reason TEXT NOT NULL DEFAULT '',
  attempted_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_upcoming_reminders_v2 AS
SELECT
  id,
  user_id,
  application_id,
  company_name,
  role_title,
  reminder_type,
  title,
  priority,
  urgency_score,
  status,
  due_at,
  scheduled_send_at,
  snooze_count
FROM app_reminder_instances_v2
WHERE status IN ('pending', 'snoozed', 'overdue');

CREATE VIEW IF NOT EXISTS v_reminder_adherence_v2 AS
SELECT
  user_id,
  COUNT(*) AS total_reminders,
  SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
  SUM(CASE WHEN status = 'overdue' THEN 1 ELSE 0 END) AS overdue_count,
  SUM(CASE WHEN status = 'snoozed' THEN 1 ELSE 0 END) AS snoozed_count,
  SUM(CASE WHEN status = 'dismissed' THEN 1 ELSE 0 END) AS dismissed_count,
  ROUND(AVG(snooze_count), 2) AS avg_snoozes
FROM app_reminder_instances_v2
GROUP BY user_id;
