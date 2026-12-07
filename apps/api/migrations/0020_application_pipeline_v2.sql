CREATE TABLE IF NOT EXISTS pipeline_stage_configs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  wip_limit INTEGER CHECK (wip_limit IS NULL OR wip_limit BETWEEN 1 AND 200),
  sla_days INTEGER NOT NULL DEFAULT 7 CHECK (sla_days BETWEEN 1 AND 180),
  color_hex TEXT NOT NULL DEFAULT '#4f46e5',
  is_terminal INTEGER NOT NULL DEFAULT 0,
  exit_criteria_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, stage_key)
);

CREATE INDEX IF NOT EXISTS idx_psc_user_order ON pipeline_stage_configs(user_id, sort_order ASC);

CREATE TABLE IF NOT EXISTS pipeline_stage_transitions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_stage TEXT NOT NULL,
  to_stage TEXT NOT NULL,
  dwell_hours REAL NOT NULL DEFAULT 0,
  sla_breached INTEGER NOT NULL DEFAULT 0,
  transition_reason TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT 'candidate',
  transitioned_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pst_user_app ON pipeline_stage_transitions(user_id, application_id, transitioned_at DESC);
CREATE INDEX IF NOT EXISTS idx_pst_user_stage ON pipeline_stage_transitions(user_id, to_stage);

CREATE TABLE IF NOT EXISTS pipeline_action_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  title TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('follow_up', 'resume_tailor', 'referral_ping', 'take_home', 'thank_you', 'offer_review')),
  due_at TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'snoozed', 'cancelled')),
  completed_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pai_user_due ON pipeline_action_items(user_id, status, due_at ASC);

CREATE TABLE IF NOT EXISTS pipeline_automation_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_event TEXT NOT NULL CHECK (trigger_event IN ('on_stage_enter', 'on_sla_warning', 'on_sla_breach', 'on_offer_received')),
  source_stage_key TEXT,
  action_type TEXT NOT NULL CHECK (action_type IN ('create_action_item', 'flag_priority_urgent', 'send_reminder_digest', 'archive_stale')),
  action_config_json TEXT NOT NULL DEFAULT '{}',
  is_enabled INTEGER NOT NULL DEFAULT 1,
  execution_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_par_user_enabled ON pipeline_automation_rules(user_id, is_enabled);

CREATE TABLE IF NOT EXISTS pipeline_offer_scenarios (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  base_salary_usd REAL NOT NULL,
  annual_bonus_usd REAL NOT NULL DEFAULT 0,
  equity_annual_usd REAL NOT NULL DEFAULT 0,
  sign_on_bonus_usd REAL NOT NULL DEFAULT 0,
  cola_index REAL NOT NULL DEFAULT 1.0,
  growth_probability REAL NOT NULL DEFAULT 0.85 CHECK (growth_probability BETWEEN 0.1 AND 1.0),
  effective_total_comp_usd REAL NOT NULL,
  cola_adjusted_comp_usd REAL NOT NULL,
  decision_status TEXT NOT NULL DEFAULT 'evaluating' CHECK (decision_status IN ('evaluating', 'countered', 'accepted', 'declined')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pos_user_app ON pipeline_offer_scenarios(user_id, application_id);

CREATE VIEW IF NOT EXISTS v_pipeline_stage_bottlenecks AS
SELECT
  a.user_id,
  a.stage_key,
  COUNT(*) AS active_cards,
  ROUND(AVG((julianday('now') - julianday(a.stage_entered_at)) * 24.0), 1) AS avg_dwell_hours,
  MAX((julianday('now') - julianday(a.stage_entered_at)) * 24.0) AS max_dwell_hours
FROM applications a
WHERE a.archived_at IS NULL
GROUP BY a.user_id, a.stage_key;

CREATE VIEW IF NOT EXISTS v_pipeline_conversion_metrics AS
SELECT
  user_id,
  to_stage,
  COUNT(*) AS transition_count,
  ROUND(AVG(dwell_hours), 1) AS avg_prior_dwell_hours,
  SUM(sla_breached) AS sla_breach_count
FROM pipeline_stage_transitions
GROUP BY user_id, to_stage;

CREATE TRIGGER IF NOT EXISTS trg_psc_touch_updated
AFTER UPDATE ON pipeline_stage_configs
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE pipeline_stage_configs
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;
