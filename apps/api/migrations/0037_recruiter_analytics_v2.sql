-- Recruiter Analytics v2: Requisitions, Funnel Snapshots, Source Attribution, SLA Breaches, Capacity Plans, and Market Benchmarks

CREATE TABLE IF NOT EXISTS recruiter_requisitions_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  req_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  role_family TEXT NOT NULL CHECK (role_family IN ('engineering', 'product', 'design', 'data_ml', 'gtm_sales', 'operations', 'executive')),
  seniority TEXT NOT NULL CHECK (seniority IN ('intern', 'entry', 'mid', 'senior', 'staff', 'principal', 'director', 'vp')),
  location TEXT NOT NULL DEFAULT 'Remote',
  work_mode TEXT NOT NULL DEFAULT 'hybrid' CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'on_hold', 'filled', 'cancelled')),
  priority TEXT NOT NULL DEFAULT 'p2' CHECK (priority IN ('p0_critical', 'p1_high', 'p2', 'p3_low')),
  headcount_target INTEGER NOT NULL DEFAULT 1,
  headcount_filled INTEGER NOT NULL DEFAULT 0,
  target_sla_days INTEGER NOT NULL DEFAULT 45,
  complexity_weight REAL NOT NULL DEFAULT 1.0,
  budget_annual_min REAL,
  budget_annual_max REAL,
  currency TEXT NOT NULL DEFAULT 'USD',
  hiring_manager_name TEXT NOT NULL DEFAULT '',
  opened_at TEXT NOT NULL,
  target_fill_at TEXT,
  filled_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_req_v2_owner_status ON recruiter_requisitions_v2(owner_user_id, status);
CREATE INDEX IF NOT EXISTS idx_rec_req_v2_dept_priority ON recruiter_requisitions_v2(department, priority);

CREATE TABLE IF NOT EXISTS recruiter_pipeline_snapshots_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  snapshot_date TEXT NOT NULL,
  sourced_count INTEGER NOT NULL DEFAULT 0,
  applied_count INTEGER NOT NULL DEFAULT 0,
  screened_count INTEGER NOT NULL DEFAULT 0,
  assessment_count INTEGER NOT NULL DEFAULT 0,
  onsite_count INTEGER NOT NULL DEFAULT 0,
  offer_extended_count INTEGER NOT NULL DEFAULT 0,
  offer_accepted_count INTEGER NOT NULL DEFAULT 0,
  offer_declined_count INTEGER NOT NULL DEFAULT 0,
  rejected_count INTEGER NOT NULL DEFAULT 0,
  withdrawn_count INTEGER NOT NULL DEFAULT 0,
  median_stage_days_json TEXT NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (requisition_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_rec_snap_v2_req_date ON recruiter_pipeline_snapshots_v2(requisition_id, snapshot_date DESC);

CREATE TABLE IF NOT EXISTS recruiter_source_attribution_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_channel TEXT NOT NULL CHECK (source_channel IN ('linkedin_outbound', 'inbound_career_site', 'employee_referral', 'github_sourcing', 'agency_partner', 'university_drive', 'job_board', 'talent_community')),
  attribution_model TEXT NOT NULL DEFAULT 'linear' CHECK (attribution_model IN ('first_touch', 'last_touch', 'linear', 'time_decay', 'u_shaped')),
  candidates_sourced INTEGER NOT NULL DEFAULT 0,
  qualified_screens INTEGER NOT NULL DEFAULT 0,
  onsites_reached INTEGER NOT NULL DEFAULT 0,
  offers_extended INTEGER NOT NULL DEFAULT 0,
  hires_accepted INTEGER NOT NULL DEFAULT 0,
  spend_usd REAL NOT NULL DEFAULT 0,
  quality_score_avg REAL NOT NULL DEFAULT 0,
  retention_90d_rate REAL NOT NULL DEFAULT 100,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_attr_v2_req_chan ON recruiter_source_attribution_v2(requisition_id, source_channel);

CREATE TABLE IF NOT EXISTS recruiter_sla_breaches_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage_name TEXT NOT NULL,
  expected_days REAL NOT NULL,
  actual_days REAL NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('warning', 'breach', 'critical')),
  impacted_candidates INTEGER NOT NULL DEFAULT 1,
  remediation_action TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  detected_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_rec_sla_v2_req_status ON recruiter_sla_breaches_v2(requisition_id, status);

CREATE TABLE IF NOT EXISTS recruiter_capacity_plans_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recruiter_name TEXT NOT NULL,
  recruiter_email TEXT NOT NULL,
  pod_name TEXT NOT NULL DEFAULT 'Core Engineering',
  weekly_capacity_hours REAL NOT NULL DEFAULT 40,
  max_req_load_points REAL NOT NULL DEFAULT 18,
  active_req_count INTEGER NOT NULL DEFAULT 0,
  current_load_points REAL NOT NULL DEFAULT 0,
  utilization_pct REAL NOT NULL DEFAULT 0,
  avg_feedback_turnaround_hours REAL NOT NULL DEFAULT 24,
  updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (owner_user_id, recruiter_email)
);

CREATE INDEX IF NOT EXISTS idx_rec_cap_v2_owner ON recruiter_capacity_plans_v2(owner_user_id, utilization_pct DESC);

CREATE TABLE IF NOT EXISTS recruiter_funnel_benchmarks_v2 (
  id TEXT PRIMARY KEY,
  role_family TEXT NOT NULL,
  seniority TEXT NOT NULL,
  target_time_to_fill_days INTEGER NOT NULL,
  screen_pass_rate_pct REAL NOT NULL,
  onsite_pass_rate_pct REAL NOT NULL,
  offer_accept_rate_pct REAL NOT NULL,
  cost_per_hire_usd REAL NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (role_family, seniority)
);

CREATE VIEW IF NOT EXISTS v_recruiter_requisition_health_v2 AS
SELECT
  r.id,
  r.owner_user_id,
  r.req_code,
  r.title,
  r.department,
  r.role_family,
  r.seniority,
  r.status,
  r.priority,
  r.headcount_target,
  r.headcount_filled,
  r.target_sla_days,
  r.complexity_weight,
  COALESCE(MAX(s.applied_count), 0) AS latest_applied,
  COALESCE(MAX(s.screened_count), 0) AS latest_screened,
  COALESCE(MAX(s.onsite_count), 0) AS latest_onsites,
  COALESCE(MAX(s.offer_extended_count), 0) AS latest_offers,
  COALESCE(MAX(s.offer_accepted_count), 0) AS latest_hires,
  (SELECT COUNT(*) FROM recruiter_sla_breaches_v2 b WHERE b.requisition_id = r.id AND b.status = 'open') AS open_sla_breaches
FROM recruiter_requisitions_v2 r
LEFT JOIN recruiter_pipeline_snapshots_v2 s ON s.requisition_id = r.id
GROUP BY r.id;

CREATE VIEW IF NOT EXISTS v_recruiter_source_roi_v2 AS
SELECT
  owner_user_id,
  source_channel,
  SUM(candidates_sourced) AS total_sourced,
  SUM(qualified_screens) AS total_screens,
  SUM(onsites_reached) AS total_onsites,
  SUM(offers_extended) AS total_offers,
  SUM(hires_accepted) AS total_hires,
  SUM(spend_usd) AS total_spend_usd,
  ROUND(AVG(quality_score_avg), 2) AS avg_quality_score,
  CASE WHEN SUM(hires_accepted) > 0 THEN ROUND(SUM(spend_usd) / SUM(hires_accepted), 2) ELSE 0 END AS cost_per_hire_usd
FROM recruiter_source_attribution_v2
GROUP BY owner_user_id, source_channel;
