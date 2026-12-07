-- Placement Management v2: Cycles, Eligibility Policies, Employer Campaigns, Rounds, Interview Rooms, Student Registrations, and Offer Compliance

CREATE TABLE IF NOT EXISTS placement_v2_cycles (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  campus_name TEXT NOT NULL,
  target_placement_pct REAL NOT NULL DEFAULT 88 CHECK (target_placement_pct BETWEEN 0 AND 100),
  dream_tier_threshold REAL NOT NULL DEFAULT 1200000,
  super_dream_threshold REAL NOT NULL DEFAULT 2200000,
  max_offers_per_student INTEGER NOT NULL DEFAULT 2 CHECK (max_offers_per_student BETWEEN 1 AND 5),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planning', 'active', 'frozen', 'completed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pv2c_owner_status ON placement_v2_cycles(owner_user_id, status);

CREATE TABLE IF NOT EXISTS placement_v2_campaigns (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL REFERENCES placement_v2_cycles(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'standard' CHECK (tier IN ('standard', 'dream', 'super_dream', 'internship_ppo')),
  ctc_annual REAL NOT NULL CHECK (ctc_annual >= 0),
  base_salary_annual REAL NOT NULL DEFAULT 0,
  joining_bonus REAL NOT NULL DEFAULT 0,
  equity_annual REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  min_cgpa REAL NOT NULL DEFAULT 6.5 CHECK (min_cgpa BETWEEN 0 AND 10),
  max_active_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (max_active_backlogs >= 0),
  allowed_branches_json TEXT NOT NULL DEFAULT '["CSE","IT","ECE"]',
  min_tenth_pct REAL NOT NULL DEFAULT 60,
  min_twelfth_pct REAL NOT NULL DEFAULT 60,
  allow_already_placed_upgrade INTEGER NOT NULL DEFAULT 1,
  intake_capacity INTEGER NOT NULL DEFAULT 15 CHECK (intake_capacity >= 1),
  drive_date TEXT NOT NULL,
  registration_deadline TEXT NOT NULL,
  venue TEXT NOT NULL DEFAULT 'Placement Block / Hybrid',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'shortlisting', 'interviewing', 'completed', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pv2cam_cycle ON placement_v2_campaigns(cycle_id, status, drive_date);

CREATE TABLE IF NOT EXISTS placement_v2_rounds (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES placement_v2_campaigns(id) ON DELETE CASCADE,
  round_order INTEGER NOT NULL,
  round_name TEXT NOT NULL,
  round_type TEXT NOT NULL CHECK (round_type IN ('aptitude_test', 'coding_oa', 'group_discussion', 'technical_interview', 'system_design', 'hr_managerial')),
  duration_minutes INTEGER NOT NULL DEFAULT 45 CHECK (duration_minutes BETWEEN 10 AND 360),
  cutoff_score REAL NOT NULL DEFAULT 60,
  elimination_rate_est REAL NOT NULL DEFAULT 0.45,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pv2r_campaign ON placement_v2_rounds(campaign_id, round_order ASC);

CREATE TABLE IF NOT EXISTS placement_v2_rooms (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL REFERENCES placement_v2_cycles(id) ON DELETE CASCADE,
  room_code TEXT NOT NULL,
  building TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 1,
  panel_lead TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'in_person' CHECK (mode IN ('in_person', 'virtual', 'hybrid')),
  meeting_url TEXT,
  is_available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (cycle_id, room_code)
);

CREATE TABLE IF NOT EXISTS placement_v2_registrations (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES placement_v2_campaigns(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  roll_number TEXT NOT NULL,
  branch TEXT NOT NULL,
  cgpa REAL NOT NULL CHECK (cgpa BETWEEN 0 AND 10),
  active_backlogs INTEGER NOT NULL DEFAULT 0,
  tenth_pct REAL NOT NULL DEFAULT 75,
  twelfth_pct REAL NOT NULL DEFAULT 75,
  prior_offers_count INTEGER NOT NULL DEFAULT 0,
  prior_highest_ctc REAL NOT NULL DEFAULT 0,
  eligibility_passed INTEGER NOT NULL DEFAULT 1,
  eligibility_reasons_json TEXT NOT NULL DEFAULT '[]',
  current_round_order INTEGER NOT NULL DEFAULT 0,
  stage TEXT NOT NULL DEFAULT 'registered' CHECK (stage IN ('registered', 'shortlisted', 'interviewing', 'waitlisted', 'offered', 'rejected', 'withdrawn')),
  assigned_room_id TEXT REFERENCES placement_v2_rooms(id) ON DELETE SET NULL,
  slot_start_iso TEXT,
  slot_end_iso TEXT,
  panel_score REAL,
  registered_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (campaign_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS idx_pv2reg_campaign_stage ON placement_v2_registrations(campaign_id, stage);
CREATE INDEX IF NOT EXISTS idx_pv2reg_slot ON placement_v2_registrations(assigned_room_id, slot_start_iso);

CREATE TABLE IF NOT EXISTS placement_v2_offers (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL REFERENCES placement_v2_cycles(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL REFERENCES placement_v2_campaigns(id) ON DELETE CASCADE,
  registration_id TEXT NOT NULL REFERENCES placement_v2_registrations(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('standard', 'dream', 'super_dream', 'internship_ppo')),
  offered_ctc REAL NOT NULL,
  is_ppo INTEGER NOT NULL DEFAULT 0,
  offer_status TEXT NOT NULL DEFAULT 'extended' CHECK (offer_status IN ('extended', 'accepted', 'declined', 'revoked', 'expired')),
  decision_deadline TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  responded_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_pv2off_cycle_status ON placement_v2_offers(cycle_id, offer_status);

CREATE TABLE IF NOT EXISTS placement_v2_compliance_logs (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL REFERENCES placement_v2_cycles(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_placement_v2_campaign_funnel AS
SELECT
  c.id AS campaign_id,
  c.cycle_id,
  c.company_name,
  c.role_title,
  c.tier,
  c.ctc_annual,
  c.status,
  COUNT(r.id) AS total_registrations,
  SUM(CASE WHEN r.eligibility_passed = 1 THEN 1 ELSE 0 END) AS eligible_count,
  SUM(CASE WHEN r.stage = 'shortlisted' THEN 1 ELSE 0 END) AS shortlisted_count,
  SUM(CASE WHEN r.stage = 'interviewing' THEN 1 ELSE 0 END) AS interviewing_count,
  SUM(CASE WHEN r.stage = 'offered' THEN 1 ELSE 0 END) AS offered_count,
  ROUND(AVG(CASE WHEN r.eligibility_passed = 1 THEN r.cgpa ELSE NULL END), 2) AS avg_eligible_cgpa
FROM placement_v2_campaigns c
LEFT JOIN placement_v2_registrations r ON r.campaign_id = c.id
GROUP BY c.id, c.cycle_id, c.company_name, c.role_title, c.tier, c.ctc_annual, c.status;

CREATE VIEW IF NOT EXISTS v_placement_v2_branch_outcomes AS
SELECT
  c.cycle_id,
  r.branch,
  COUNT(DISTINCT r.student_user_id) AS participating_students,
  COUNT(o.id) AS total_offers,
  SUM(CASE WHEN o.offer_status = 'accepted' THEN 1 ELSE 0 END) AS accepted_offers,
  ROUND(AVG(o.offered_ctc), 2) AS avg_ctc,
  MAX(o.offered_ctc) AS max_ctc
FROM placement_v2_registrations r
JOIN placement_v2_campaigns c ON c.id = r.campaign_id
LEFT JOIN placement_v2_offers o ON o.registration_id = r.id
GROUP BY c.cycle_id, r.branch;
