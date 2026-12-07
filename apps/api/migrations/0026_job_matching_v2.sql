-- Job Matching v2: Candidate Matching Profiles, Hybrid Evaluation Runs, Feedback Signals, and Weight Presets

CREATE TABLE IF NOT EXISTS matching_candidate_profiles_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_label TEXT NOT NULL,
  target_titles_json TEXT NOT NULL DEFAULT '[]',
  must_have_skills_json TEXT NOT NULL DEFAULT '[]',
  nice_to_have_skills_json TEXT NOT NULL DEFAULT '[]',
  preferred_work_modes_json TEXT NOT NULL DEFAULT '["remote","hybrid"]',
  target_locations_json TEXT NOT NULL DEFAULT '[]',
  min_base_salary REAL NOT NULL DEFAULT 140000 CHECK (min_base_salary >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  experience_years REAL NOT NULL DEFAULT 4 CHECK (experience_years >= 0),
  target_level TEXT NOT NULL DEFAULT 'senior' CHECK (
    target_level IN ('intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive')
  ),
  resume_summary_text TEXT NOT NULL DEFAULT '',
  weight_skills REAL NOT NULL DEFAULT 0.40,
  weight_text REAL NOT NULL DEFAULT 0.25,
  weight_salary REAL NOT NULL DEFAULT 0.15,
  weight_location REAL NOT NULL DEFAULT 0.10,
  weight_level REAL NOT NULL DEFAULT 0.10,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_match_prof_v2_user ON matching_candidate_profiles_v2(user_id, is_active);

CREATE TABLE IF NOT EXISTS matching_evaluation_runs_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES matching_candidate_profiles_v2(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  overall_score REAL NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  skill_score REAL NOT NULL CHECK (skill_score BETWEEN 0 AND 100),
  lexical_bm25_score REAL NOT NULL CHECK (lexical_bm25_score BETWEEN 0 AND 100),
  salary_fit_score REAL NOT NULL CHECK (salary_fit_score BETWEEN 0 AND 100),
  location_fit_score REAL NOT NULL CHECK (location_fit_score BETWEEN 0 AND 100),
  seniority_fit_score REAL NOT NULL CHECK (seniority_fit_score BETWEEN 0 AND 100),
  matched_skills_json TEXT NOT NULL DEFAULT '[]',
  missing_must_have_json TEXT NOT NULL DEFAULT '[]',
  missing_nice_to_have_json TEXT NOT NULL DEFAULT '[]',
  explanation_json TEXT NOT NULL DEFAULT '[]',
  recommendation_band TEXT NOT NULL CHECK (
    recommendation_band IN ('strong_apply', 'tailor_and_apply', 'stretch_role', 'low_fit')
  ),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_match_eval_v2_user_score ON matching_evaluation_runs_v2(user_id, overall_score DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_match_eval_v2_prof ON matching_evaluation_runs_v2(profile_id, recommendation_band);

CREATE TABLE IF NOT EXISTS matching_feedback_signals_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  evaluation_id TEXT REFERENCES matching_evaluation_runs_v2(id) ON DELETE SET NULL,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  signal_type TEXT NOT NULL CHECK (signal_type IN ('saved', 'applied', 'interview_invited', 'dismissed')),
  reason_code TEXT NOT NULL DEFAULT 'general',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_match_fb_v2_user ON matching_feedback_signals_v2(user_id, signal_type, created_at DESC);

CREATE TABLE IF NOT EXISTS matching_weight_presets_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  preset_name TEXT NOT NULL,
  weight_skills REAL NOT NULL,
  weight_text REAL NOT NULL,
  weight_salary REAL NOT NULL,
  weight_location REAL NOT NULL,
  weight_level REAL NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, preset_name)
);

CREATE VIEW IF NOT EXISTS v_matching_score_distribution_v2 AS
SELECT
  user_id,
  recommendation_band,
  COUNT(*) AS evaluation_count,
  ROUND(AVG(overall_score), 1) AS avg_overall_score,
  ROUND(AVG(skill_score), 1) AS avg_skill_score,
  ROUND(AVG(salary_fit_score), 1) AS avg_salary_score
FROM matching_evaluation_runs_v2
GROUP BY user_id, recommendation_band;

CREATE VIEW IF NOT EXISTS v_matching_feedback_conversion_v2 AS
SELECT
  f.user_id,
  f.signal_type,
  COUNT(*) AS signal_count,
  ROUND(AVG(e.overall_score), 1) AS avg_match_score_at_signal
FROM matching_feedback_signals_v2 f
LEFT JOIN matching_evaluation_runs_v2 e ON e.id = f.evaluation_id
GROUP BY f.user_id, f.signal_type;

CREATE TABLE IF NOT EXISTS matching_alert_rules_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES matching_candidate_profiles_v2(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  min_overall_score REAL NOT NULL DEFAULT 75 CHECK (min_overall_score BETWEEN 30 AND 99),
  required_band TEXT NOT NULL DEFAULT 'strong_apply' CHECK (
    required_band IN ('strong_apply', 'tailor_and_apply', 'stretch_role', 'low_fit')
  ),
  work_modes_json TEXT NOT NULL DEFAULT '["remote","hybrid"]',
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('instant', 'daily', 'weekly')),
  is_enabled INTEGER NOT NULL DEFAULT 1,
  last_triggered_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_match_alerts_v2_user ON matching_alert_rules_v2(user_id, is_enabled);

CREATE VIEW IF NOT EXISTS v_matching_profile_performance_v2 AS
SELECT
  p.id AS profile_id,
  p.user_id,
  p.profile_label,
  COUNT(e.id) AS total_evaluations,
  SUM(CASE WHEN e.recommendation_band = 'strong_apply' THEN 1 ELSE 0 END) AS strong_apply_count,
  ROUND(AVG(e.overall_score), 1) AS avg_overall_score,
  ROUND(MAX(e.overall_score), 1) AS peak_overall_score
FROM matching_candidate_profiles_v2 p
LEFT JOIN matching_evaluation_runs_v2 e ON e.profile_id = p.id
GROUP BY p.id;
