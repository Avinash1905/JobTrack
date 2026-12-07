-- Skills Tracking v2: Proficiency Inventory, Decay Telemetry, Practice Sessions, Evidence Logs, and Role Benchmarks

CREATE TABLE IF NOT EXISTS skills_inventory_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('language', 'framework', 'database', 'cloud', 'architecture', 'ai_ml', 'tooling', 'leadership')
  ),
  current_level INTEGER NOT NULL DEFAULT 3 CHECK (current_level BETWEEN 1 AND 5),
  target_level INTEGER NOT NULL DEFAULT 4 CHECK (target_level BETWEEN 1 AND 5),
  confidence_score INTEGER NOT NULL DEFAULT 70 CHECK (confidence_score BETWEEN 0 AND 100),
  years_experience REAL NOT NULL DEFAULT 1.0 CHECK (years_experience >= 0),
  half_life_days INTEGER NOT NULL DEFAULT 45 CHECK (half_life_days BETWEEN 7 AND 365),
  market_demand_index INTEGER NOT NULL DEFAULT 75 CHECK (market_demand_index BETWEEN 1 AND 100),
  retention_pct REAL NOT NULL DEFAULT 95 CHECK (retention_pct BETWEEN 0 AND 100),
  is_core_focus INTEGER NOT NULL DEFAULT 1,
  last_practiced_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_skills_inv_v2_user_cat ON skills_inventory_v2(user_id, category, retention_pct);

CREATE TABLE IF NOT EXISTS skill_evidence_logs_v2 (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills_inventory_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL CHECK (
    evidence_type IN ('production_project', 'oss_contribution', 'benchmark', 'certification', 'tech_talk', 'code_review')
  ),
  title TEXT NOT NULL,
  reference_url TEXT,
  impact_metric TEXT NOT NULL DEFAULT '',
  verification_level TEXT NOT NULL DEFAULT 'self' CHECK (verification_level IN ('self', 'peer', 'mentor', 'certified')),
  points_awarded INTEGER NOT NULL DEFAULT 10 CHECK (points_awarded BETWEEN 1 AND 50),
  logged_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_skills_evid_v2_skill ON skill_evidence_logs_v2(skill_id, logged_at DESC);

CREATE TABLE IF NOT EXISTS skill_practice_sessions_v2 (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills_inventory_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 600),
  session_mode TEXT NOT NULL CHECK (
    session_mode IN ('deep_build', 'kata_drill', 'system_design', 'debugging', 'reading_notes', 'mock_interview')
  ),
  difficulty INTEGER NOT NULL DEFAULT 3 CHECK (difficulty BETWEEN 1 AND 5),
  retention_boost REAL NOT NULL DEFAULT 8,
  notes TEXT NOT NULL DEFAULT '',
  practiced_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_skills_prac_v2_user ON skill_practice_sessions_v2(user_id, practiced_at DESC);

CREATE TABLE IF NOT EXISTS skill_assessments_v2 (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills_inventory_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assessor_type TEXT NOT NULL DEFAULT 'self' CHECK (assessor_type IN ('self', 'mentor', 'automated_rubric')),
  score_pct INTEGER NOT NULL CHECK (score_pct BETWEEN 0 AND 100),
  strengths_json TEXT NOT NULL DEFAULT '[]',
  gaps_json TEXT NOT NULL DEFAULT '[]',
  assessed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skill_role_benchmarks_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_name TEXT NOT NULL,
  required_skills_json TEXT NOT NULL DEFAULT '[]',
  readiness_pct REAL NOT NULL DEFAULT 0,
  computed_at TEXT NOT NULL,
  UNIQUE (user_id, role_name)
);

CREATE VIEW IF NOT EXISTS v_skills_category_mastery_v2 AS
SELECT
  user_id,
  category,
  COUNT(*) AS skill_count,
  ROUND(AVG(current_level), 2) AS avg_level,
  ROUND(AVG(target_level), 2) AS avg_target_level,
  ROUND(AVG(retention_pct), 1) AS avg_retention_pct,
  ROUND(AVG(market_demand_index), 1) AS avg_market_demand
FROM skills_inventory_v2
GROUP BY user_id, category;

CREATE VIEW IF NOT EXISTS v_skills_decay_watchlist_v2 AS
SELECT
  s.id AS skill_id,
  s.user_id,
  s.skill_name,
  s.category,
  s.current_level,
  s.retention_pct,
  s.half_life_days,
  s.last_practiced_at,
  COUNT(e.id) AS evidence_count
FROM skills_inventory_v2 s
LEFT JOIN skill_evidence_logs_v2 e ON e.skill_id = s.id
WHERE s.retention_pct < 75
GROUP BY s.id
ORDER BY s.retention_pct ASC;

CREATE TABLE IF NOT EXISTS skill_learning_goals_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL REFERENCES skills_inventory_v2(id) ON DELETE CASCADE,
  target_level INTEGER NOT NULL CHECK (target_level BETWEEN 1 AND 5),
  weekly_minutes_budget INTEGER NOT NULL DEFAULT 180 CHECK (weekly_minutes_budget BETWEEN 15 AND 2400),
  target_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'achieved', 'paused')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_skills_goals_v2_user ON skill_learning_goals_v2(user_id, status);

CREATE VIEW IF NOT EXISTS v_skills_practice_velocity_v2 AS
SELECT
  p.user_id,
  p.skill_id,
  COUNT(*) AS session_count,
  SUM(p.duration_minutes) AS total_minutes,
  ROUND(AVG(p.difficulty), 2) AS avg_difficulty,
  MAX(p.practiced_at) AS latest_practice_at
FROM skill_practice_sessions_v2 p
GROUP BY p.user_id, p.skill_id;
