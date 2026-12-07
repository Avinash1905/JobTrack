-- Recruiter Dashboard v2: Requisitions, Candidate Pipeline, Hiring Committee Panels, SLA Alerts, Calibration, and Offer Approvals

CREATE TABLE IF NOT EXISTS recruiter_requisitions_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  req_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  hiring_manager_name TEXT NOT NULL,
  location TEXT NOT NULL,
  work_mode TEXT NOT NULL CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  level_band TEXT NOT NULL CHECK (level_band IN ('L3', 'L4', 'L5', 'L6', 'L7', 'M1', 'M2', 'EXEC')),
  headcount_target INTEGER NOT NULL DEFAULT 1 CHECK (headcount_target >= 1),
  headcount_filled INTEGER NOT NULL DEFAULT 0 CHECK (headcount_filled >= 0),
  comp_band_min REAL NOT NULL CHECK (comp_band_min >= 0),
  comp_band_max REAL NOT NULL CHECK (comp_band_max >= comp_band_min),
  currency TEXT NOT NULL DEFAULT 'USD',
  sla_days_target INTEGER NOT NULL DEFAULT 35 CHECK (sla_days_target BETWEEN 7 AND 180),
  priority TEXT NOT NULL DEFAULT 'high' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'on_hold', 'filled', 'cancelled')),
  target_start_date TEXT,
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_req_v2_owner_status ON recruiter_requisitions_v2(owner_user_id, status, priority);
CREATE INDEX IF NOT EXISTS idx_rec_req_v2_org ON recruiter_requisitions_v2(organization_id, status);

CREATE TABLE IF NOT EXISTS recruiter_pipeline_candidates_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  candidate_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  candidate_name TEXT NOT NULL,
  candidate_email TEXT NOT NULL,
  current_title TEXT NOT NULL DEFAULT '',
  current_company TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'applied' CHECK (
    stage IN ('sourced', 'applied', 'recruiter_screen', 'hiring_manager', 'technical_loop', 'final_panel', 'offer', 'hired', 'rejected', 'withdrawn')
  ),
  source_channel TEXT NOT NULL DEFAULT 'direct' CHECK (
    source_channel IN ('direct', 'referral', 'linkedin_outbound', 'github_sourcing', 'agency', 'campus', 'internal_transfer', 'talent_pool')
  ),
  match_score REAL NOT NULL DEFAULT 0 CHECK (match_score BETWEEN 0 AND 100),
  expected_comp REAL,
  notice_period_days INTEGER NOT NULL DEFAULT 14,
  priority_flag INTEGER NOT NULL DEFAULT 0,
  sla_deadline_at TEXT NOT NULL,
  stage_entered_at TEXT NOT NULL,
  last_activity_at TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  recruiter_notes TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (requisition_id, candidate_email)
);

CREATE INDEX IF NOT EXISTS idx_rec_cand_v2_req_stage ON recruiter_pipeline_candidates_v2(requisition_id, stage);
CREATE INDEX IF NOT EXISTS idx_rec_cand_v2_sla ON recruiter_pipeline_candidates_v2(sla_deadline_at, stage);
CREATE INDEX IF NOT EXISTS idx_rec_cand_v2_owner ON recruiter_pipeline_candidates_v2(owner_user_id, last_activity_at DESC);

CREATE TABLE IF NOT EXISTS recruiter_stage_transitions_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES recruiter_pipeline_candidates_v2(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_stage TEXT NOT NULL,
  to_stage TEXT NOT NULL,
  hours_in_previous_stage REAL NOT NULL DEFAULT 0,
  rationale TEXT NOT NULL DEFAULT '',
  transitioned_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_trans_v2_cand ON recruiter_stage_transitions_v2(candidate_id, transitioned_at DESC);

CREATE TABLE IF NOT EXISTS recruiter_interview_panels_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES recruiter_pipeline_candidates_v2(id) ON DELETE CASCADE,
  reviewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  panelist_name TEXT NOT NULL,
  panelist_role TEXT NOT NULL,
  round_type TEXT NOT NULL CHECK (
    round_type IN ('recruiter_screen', 'coding', 'system_design', 'architecture', 'behavioral', 'hiring_manager', 'bar_raiser')
  ),
  technical_score INTEGER NOT NULL CHECK (technical_score BETWEEN 1 AND 5),
  communication_score INTEGER NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  ownership_score INTEGER NOT NULL CHECK (ownership_score BETWEEN 1 AND 5),
  problem_solving_score INTEGER NOT NULL CHECK (problem_solving_score BETWEEN 1 AND 5),
  recommendation TEXT NOT NULL CHECK (
    recommendation IN ('strong_hire', 'hire', 'lean_hire', 'lean_no', 'no_hire')
  ),
  calibration_weight REAL NOT NULL DEFAULT 1.0 CHECK (calibration_weight BETWEEN 0.5 AND 2.0),
  strengths_json TEXT NOT NULL DEFAULT '[]',
  concerns_json TEXT NOT NULL DEFAULT '[]',
  feedback_summary TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_panel_v2_cand ON recruiter_interview_panels_v2(candidate_id, submitted_at DESC);

CREATE TABLE IF NOT EXISTS recruiter_sla_alerts_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES recruiter_pipeline_candidates_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('stage_sla_warning', 'stage_sla_breach', 'feedback_overdue', 'offer_expiring')),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  stage_name TEXT NOT NULL,
  hours_overdue REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  escalation_note TEXT NOT NULL DEFAULT '',
  resolved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_sla_v2_status ON recruiter_sla_alerts_v2(owner_user_id, status, severity);

CREATE TABLE IF NOT EXISTS recruiter_calibration_sessions_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES recruiter_pipeline_candidates_v2(id) ON DELETE CASCADE,
  moderator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weighted_score REAL NOT NULL,
  variance_index REAL NOT NULL,
  split_vote_detected INTEGER NOT NULL DEFAULT 0,
  consensus_decision TEXT NOT NULL CHECK (
    consensus_decision IN ('pending', 'strong_hire', 'hire', 'hold_for_debrief', 'no_hire')
  ),
  dissent_notes TEXT NOT NULL DEFAULT '',
  action_items_json TEXT NOT NULL DEFAULT '[]',
  finalized_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (requisition_id, candidate_id)
);

CREATE TABLE IF NOT EXISTS recruiter_offer_approvals_v2 (
  id TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES recruiter_requisitions_v2(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES recruiter_pipeline_candidates_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  base_salary REAL NOT NULL CHECK (base_salary > 0),
  equity_annual_value REAL NOT NULL DEFAULT 0 CHECK (equity_annual_value >= 0),
  sign_on_bonus REAL NOT NULL DEFAULT 0 CHECK (sign_on_bonus >= 0),
  total_first_year_comp REAL NOT NULL CHECK (total_first_year_comp > 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  compa_ratio REAL NOT NULL DEFAULT 1.0,
  required_approval_tier TEXT NOT NULL CHECK (required_approval_tier IN ('recruiter', 'hiring_manager', 'vp_finance')),
  approval_status TEXT NOT NULL DEFAULT 'draft' CHECK (
    approval_status IN ('draft', 'pending_approval', 'approved', 'extended', 'accepted', 'declined', 'revoked')
  ),
  approver_notes TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  decided_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rec_offer_v2_req ON recruiter_offer_approvals_v2(requisition_id, approval_status);

CREATE VIEW IF NOT EXISTS v_recruiter_requisition_funnel_v2 AS
SELECT
  r.id AS requisition_id,
  r.req_code,
  r.title,
  r.department,
  r.status,
  r.headcount_target,
  r.headcount_filled,
  COUNT(c.id) AS total_candidates,
  SUM(CASE WHEN c.stage IN ('sourced', 'applied') THEN 1 ELSE 0 END) AS top_of_funnel_count,
  SUM(CASE WHEN c.stage IN ('recruiter_screen', 'hiring_manager') THEN 1 ELSE 0 END) AS screen_stage_count,
  SUM(CASE WHEN c.stage IN ('technical_loop', 'final_panel') THEN 1 ELSE 0 END) AS loop_stage_count,
  SUM(CASE WHEN c.stage = 'offer' THEN 1 ELSE 0 END) AS offer_stage_count,
  SUM(CASE WHEN c.stage = 'hired' THEN 1 ELSE 0 END) AS hired_count,
  SUM(CASE WHEN c.stage IN ('rejected', 'withdrawn') THEN 1 ELSE 0 END) AS closed_out_count,
  ROUND(AVG(c.match_score), 2) AS avg_match_score
FROM recruiter_requisitions_v2 r
LEFT JOIN recruiter_pipeline_candidates_v2 c ON c.requisition_id = r.id
GROUP BY r.id;

CREATE VIEW IF NOT EXISTS v_recruiter_source_yield_v2 AS
SELECT
  c.requisition_id,
  c.source_channel,
  COUNT(*) AS applicant_count,
  SUM(CASE WHEN c.stage IN ('technical_loop', 'final_panel', 'offer', 'hired') THEN 1 ELSE 0 END) AS onsite_reached_count,
  SUM(CASE WHEN c.stage IN ('offer', 'hired') THEN 1 ELSE 0 END) AS offer_reached_count,
  SUM(CASE WHEN c.stage = 'hired' THEN 1 ELSE 0 END) AS hired_count,
  ROUND(AVG(c.match_score), 2) AS avg_match_score
FROM recruiter_pipeline_candidates_v2 c
GROUP BY c.requisition_id, c.source_channel;
