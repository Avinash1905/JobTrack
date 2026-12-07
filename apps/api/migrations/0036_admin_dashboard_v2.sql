-- Admin Dashboard v2: Platform governance policies, tenant quotas, operational incidents, SLA health snapshots, and flag rollout rules

CREATE TABLE IF NOT EXISTS admin_governance_policies (
  id TEXT PRIMARY KEY,
  policy_key TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('security', 'retention', 'rate_limit', 'compliance', 'ai_safety')),
  display_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  config_json TEXT NOT NULL DEFAULT '{}',
  enforcement_mode TEXT NOT NULL DEFAULT 'enforce' CHECK (enforcement_mode IN ('audit_only', 'warn', 'enforce', 'disabled')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agp_cat_mode ON admin_governance_policies(category, enforcement_mode);

CREATE TABLE IF NOT EXISTS admin_tenant_quotas (
  organization_id TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL DEFAULT 'standard' CHECK (plan_tier IN ('free', 'standard', 'growth', 'enterprise')),
  max_seats INTEGER NOT NULL DEFAULT 25,
  max_active_jobs INTEGER NOT NULL DEFAULT 100,
  max_monthly_reports INTEGER NOT NULL DEFAULT 500,
  max_api_rpm INTEGER NOT NULL DEFAULT 600,
  storage_quota_mb INTEGER NOT NULL DEFAULT 5120,
  current_seats INTEGER NOT NULL DEFAULT 0,
  current_active_jobs INTEGER NOT NULL DEFAULT 0,
  current_storage_mb REAL NOT NULL DEFAULT 0,
  is_suspended INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_operational_incidents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  component TEXT NOT NULL CHECK (component IN ('api_gateway', 'sqlite_wal', 'matching_engine', 'auth_idp', 'webhook_worker', 'search_fts5')),
  severity TEXT NOT NULL CHECK (severity IN ('sev1', 'sev2', 'sev3', 'sev4')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'mitigated', 'resolved')),
  summary TEXT NOT NULL DEFAULT '',
  impacted_tenants INTEGER NOT NULL DEFAULT 0,
  assigned_to_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  detected_at TEXT NOT NULL,
  mitigated_at TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aoi_status_sev ON admin_operational_incidents(status, severity, detected_at DESC);

CREATE TABLE IF NOT EXISTS admin_flag_rollout_rules (
  id TEXT PRIMARY KEY,
  flag_key TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  rollout_percentage INTEGER NOT NULL DEFAULT 0 CHECK (rollout_percentage BETWEEN 0 AND 100),
  target_roles_json TEXT NOT NULL DEFAULT '[]',
  target_org_ids_json TEXT NOT NULL DEFAULT '[]',
  kill_switch_active INTEGER NOT NULL DEFAULT 0,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_governance_audit_events (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  before_json TEXT NOT NULL DEFAULT '{}',
  after_json TEXT NOT NULL DEFAULT '{}',
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agae_created ON admin_governance_audit_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agae_target ON admin_governance_audit_events(target_type, target_id);

CREATE VIEW IF NOT EXISTS v_admin_tenant_utilization AS
SELECT
  o.id AS organization_id,
  o.name AS organization_name,
  o.type AS organization_type,
  q.plan_tier,
  q.max_seats,
  q.current_seats,
  ROUND((CAST(q.current_seats AS REAL) / MAX(1, q.max_seats)) * 100, 1) AS seat_utilization_pct,
  q.max_active_jobs,
  q.current_active_jobs,
  ROUND((CAST(q.current_active_jobs AS REAL) / MAX(1, q.max_active_jobs)) * 100, 1) AS jobs_utilization_pct,
  q.storage_quota_mb,
  q.current_storage_mb,
  q.is_suspended
FROM organizations o
LEFT JOIN admin_tenant_quotas q ON q.organization_id = o.id;

CREATE VIEW IF NOT EXISTS v_admin_open_incident_load AS
SELECT
  severity,
  COUNT(*) AS incident_count,
  COALESCE(SUM(impacted_tenants), 0) AS total_impacted_tenants
FROM admin_operational_incidents
WHERE status IN ('open', 'investigating')
GROUP BY severity;
