-- Interview Feedback v2: Rubric Templates, Scorecard Packets, Competency Ratings, Calibration Sessions, Consensus Decisions, and Bias Audits

CREATE TABLE IF NOT EXISTS interview_rubric_templates_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role_family TEXT NOT NULL,
  seniority TEXT NOT NULL,
  interview_round TEXT NOT NULL,
  competencies_json TEXT NOT NULL DEFAULT '[]',
  passing_threshold REAL NOT NULL DEFAULT 3.5,
  require_evidence_quotes INTEGER NOT NULL DEFAULT 1,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rubric_tpl_v2_owner ON interview_rubric_templates_v2(owner_user_id, role_family);

CREATE TABLE IF NOT EXISTS interview_scorecard_packets_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  interview_id TEXT REFERENCES interviews(id) ON DELETE SET NULL,
  rubric_template_id TEXT REFERENCES interview_rubric_templates_v2(id) ON DELETE SET NULL,
  candidate_name TEXT NOT NULL,
  candidate_email TEXT,
  role_title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  interview_round TEXT NOT NULL,
  interviewer_name TEXT NOT NULL,
  interviewer_role TEXT NOT NULL DEFAULT 'Staff Engineer',
  recommendation TEXT NOT NULL CHECK (recommendation IN ('strong_hire', 'hire', 'lean_hire', 'lean_no', 'no_hire')),
  confidence_level INTEGER NOT NULL DEFAULT 3 CHECK (confidence_level BETWEEN 1 AND 5),
  overall_score REAL NOT NULL DEFAULT 3.0,
  blind_locked INTEGER NOT NULL DEFAULT 1,
  strengths_summary TEXT NOT NULL DEFAULT '',
  concerns_summary TEXT NOT NULL DEFAULT '',
  follow_up_probes_json TEXT NOT NULL DEFAULT '[]',
  evidence_quotes_json TEXT NOT NULL DEFAULT '[]',
  linter_score INTEGER NOT NULL DEFAULT 100,
  linter_flags_json TEXT NOT NULL DEFAULT '[]',
  submitted_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scorecard_pkt_v2_cand ON interview_scorecard_packets_v2(owner_user_id, candidate_name, role_title);
CREATE INDEX IF NOT EXISTS idx_scorecard_pkt_v2_app ON interview_scorecard_packets_v2(application_id);

CREATE TABLE IF NOT EXISTS interview_competency_ratings_v2 (
  id TEXT PRIMARY KEY,
  packet_id TEXT NOT NULL REFERENCES interview_scorecard_packets_v2(id) ON DELETE CASCADE,
  competency_key TEXT NOT NULL,
  competency_label TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 1.0,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  signal_type TEXT NOT NULL DEFAULT 'positive' CHECK (signal_type IN ('strong_positive', 'positive', 'mixed', 'negative', 'red_flag')),
  evidence_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (packet_id, competency_key)
);

CREATE INDEX IF NOT EXISTS idx_comp_rating_v2_pkt ON interview_competency_ratings_v2(packet_id);

CREATE TABLE IF NOT EXISTS interview_calibration_sessions_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  role_family TEXT NOT NULL,
  facilitator_name TEXT NOT NULL,
  participant_count INTEGER NOT NULL DEFAULT 4,
  baseline_mean_score REAL NOT NULL DEFAULT 3.4,
  variance_threshold REAL NOT NULL DEFAULT 0.85,
  findings_json TEXT NOT NULL DEFAULT '[]',
  action_items_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_review', 'calibrated', 'archived')),
  scheduled_at TEXT NOT NULL,
  completed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS interview_consensus_decisions_v2 (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  candidate_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  final_decision TEXT NOT NULL CHECK (final_decision IN ('offer_approved', 'hold_additional_round', 'reject', 'pending_debrief')),
  weighted_panel_score REAL NOT NULL,
  agreement_index REAL NOT NULL,
  split_panel_detected INTEGER NOT NULL DEFAULT 0,
  decided_by TEXT NOT NULL,
  rationale_markdown TEXT NOT NULL,
  packet_ids_json TEXT NOT NULL DEFAULT '[]',
  decided_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consensus_v2_owner ON interview_consensus_decisions_v2(owner_user_id, decided_at DESC);

CREATE TABLE IF NOT EXISTS interview_bias_audit_logs_v2 (
  id TEXT PRIMARY KEY,
  packet_id TEXT NOT NULL REFERENCES interview_scorecard_packets_v2(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule_code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  matched_phrase TEXT NOT NULL DEFAULT '',
  suggestion TEXT NOT NULL,
  acknowledged INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_packet_consensus_summary_v2 AS
SELECT
  p.owner_user_id,
  p.candidate_name,
  p.role_title,
  p.company_name,
  COUNT(p.id) AS panel_count,
  ROUND(AVG(p.overall_score), 2) AS avg_overall_score,
  MIN(p.overall_score) AS min_score,
  MAX(p.overall_score) AS max_score,
  ROUND(AVG(p.linter_score), 1) AS avg_evidence_quality,
  SUM(CASE WHEN p.recommendation IN ('strong_hire', 'hire') THEN 1 ELSE 0 END) AS hire_votes,
  SUM(CASE WHEN p.recommendation IN ('lean_no', 'no_hire') THEN 1 ELSE 0 END) AS no_hire_votes
FROM interview_scorecard_packets_v2 p
GROUP BY p.owner_user_id, p.candidate_name, p.role_title, p.company_name;

CREATE VIEW IF NOT EXISTS v_interviewer_calibration_stats_v2 AS
SELECT
  owner_user_id,
  interviewer_name,
  COUNT(*) AS total_evaluations,
  ROUND(AVG(overall_score), 2) AS mean_score,
  ROUND(AVG(confidence_level), 2) AS avg_confidence,
  ROUND(AVG(linter_score), 1) AS avg_linter_score,
  SUM(CASE WHEN recommendation = 'strong_hire' THEN 1 ELSE 0 END) AS strong_hire_count,
  SUM(CASE WHEN recommendation IN ('lean_no', 'no_hire') THEN 1 ELSE 0 END) AS reject_vote_count
FROM interview_scorecard_packets_v2
GROUP BY owner_user_id, interviewer_name;
