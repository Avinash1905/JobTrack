-- Career Progress Tracking V2: Career ladders, competency gap matrices, weighted milestones,
-- XP activity streaks, readiness snapshots, and mentor check-ins.

CREATE TABLE IF NOT EXISTS career_tracks_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  discipline TEXT NOT NULL CHECK (discipline IN ('software_engineering', 'product_management', 'data_science', 'design', 'security', 'devops_sre')),
  current_level TEXT NOT NULL CHECK (current_level IN ('intern', 'junior', 'mid', 'senior', 'staff', 'principal', 'director')),
  target_level TEXT NOT NULL CHECK (target_level IN ('junior', 'mid', 'senior', 'staff', 'principal', 'director', 'vp')),
  target_role_title TEXT NOT NULL,
  target_comp_usd INTEGER CHECK (target_comp_usd IS NULL OR target_comp_usd >= 0),
  target_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'achieved', 'archived')),
  weekly_hours_budget INTEGER NOT NULL DEFAULT 10 CHECK (weekly_hours_budget BETWEEN 1 AND 80),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_career_tracks_v2_user ON career_tracks_v2(user_id, status);

CREATE TABLE IF NOT EXISTS career_competencies_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  competency_key TEXT NOT NULL,
  label TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('technical_depth', 'system_architecture', 'execution_delivery', 'leadership_influence', 'communication', 'domain_craft')),
  current_score INTEGER NOT NULL DEFAULT 40 CHECK (current_score BETWEEN 0 AND 100),
  target_score INTEGER NOT NULL DEFAULT 85 CHECK (target_score BETWEEN 10 AND 100),
  weight REAL NOT NULL DEFAULT 1.0 CHECK (weight > 0 AND weight <= 5.0),
  last_assessed_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE(track_id, competency_key)
);

CREATE INDEX IF NOT EXISTS idx_career_competencies_v2_track ON career_competencies_v2(track_id);

CREATE TABLE IF NOT EXISTS career_milestones_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('skill_certification', 'portfolio_project', 'interview_prep', 'leadership_impact', 'networking', 'compensation_prep')),
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'blocked', 'completed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  xp_reward INTEGER NOT NULL DEFAULT 100 CHECK (xp_reward BETWEEN 10 AND 5000),
  estimated_hours REAL NOT NULL DEFAULT 8 CHECK (estimated_hours > 0),
  depends_on_milestone_id TEXT REFERENCES career_milestones_v2(id) ON DELETE SET NULL,
  evidence_url TEXT,
  due_date TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_career_milestones_v2_track_status ON career_milestones_v2(track_id, status, due_date);

CREATE TABLE IF NOT EXISTS career_activity_logs_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('mock_interview', 'system_design_drill', 'coding_practice', 'portfolio_build', 'mentorship_session', 'application_batch', 'certification_study')),
  title TEXT NOT NULL,
  minutes_spent INTEGER NOT NULL DEFAULT 45 CHECK (minutes_spent BETWEEN 5 AND 720),
  base_xp INTEGER NOT NULL DEFAULT 50 CHECK (base_xp > 0),
  multiplier REAL NOT NULL DEFAULT 1.0,
  awarded_xp INTEGER NOT NULL DEFAULT 50,
  activity_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_career_activity_v2_user_date ON career_activity_logs_v2(user_id, activity_date DESC);

CREATE TABLE IF NOT EXISTS career_readiness_snapshots_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  readiness_score REAL NOT NULL CHECK (readiness_score BETWEEN 0 AND 100),
  competency_score REAL NOT NULL CHECK (competency_score BETWEEN 0 AND 100),
  milestone_score REAL NOT NULL CHECK (milestone_score BETWEEN 0 AND 100),
  velocity_score REAL NOT NULL CHECK (velocity_score BETWEEN 0 AND 100),
  total_xp INTEGER NOT NULL DEFAULT 0,
  current_streak_days INTEGER NOT NULL DEFAULT 0,
  snapshot_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_readiness_snapshots_v2_track ON career_readiness_snapshots_v2(track_id, snapshot_date DESC);

CREATE TABLE IF NOT EXISTS career_mentor_checkins_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mentor_name TEXT NOT NULL DEFAULT 'Self-Reflection',
  confidence_rating INTEGER NOT NULL CHECK (confidence_rating BETWEEN 1 AND 5),
  wins_summary TEXT NOT NULL,
  blockers_summary TEXT NOT NULL DEFAULT '',
  next_sprint_focus TEXT NOT NULL,
  checkin_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mentor_checkins_v2_track ON career_mentor_checkins_v2(track_id, checkin_date DESC);

CREATE VIEW IF NOT EXISTS v_career_track_summary_v2 AS
SELECT
  t.id AS track_id,
  t.user_id,
  t.title,
  t.discipline,
  t.current_level,
  t.target_level,
  t.target_role_title,
  t.status,
  (SELECT COUNT(*) FROM career_milestones_v2 m WHERE m.track_id = t.id) AS total_milestones,
  (SELECT COUNT(*) FROM career_milestones_v2 m WHERE m.track_id = t.id AND m.status = 'completed') AS completed_milestones,
  (SELECT ROUND(AVG(c.current_score), 1) FROM career_competencies_v2 c WHERE c.track_id = t.id) AS avg_competency_score,
  (SELECT ROUND(AVG(c.target_score), 1) FROM career_competencies_v2 c WHERE c.track_id = t.id) AS avg_target_score,
  (SELECT COALESCE(SUM(a.awarded_xp), 0) FROM career_activity_logs_v2 a WHERE a.track_id = t.id) AS total_xp,
  (SELECT COALESCE(SUM(a.minutes_spent), 0) FROM career_activity_logs_v2 a WHERE a.track_id = t.id) AS total_minutes,
  t.updated_at
FROM career_tracks_v2 t;

CREATE VIEW IF NOT EXISTS v_career_weekly_velocity_v2 AS
SELECT
  user_id,
  track_id,
  strftime('%Y-W%W', activity_date) AS iso_week,
  COUNT(*) AS session_count,
  SUM(minutes_spent) AS total_minutes,
  SUM(awarded_xp) AS total_xp
FROM career_activity_logs_v2
GROUP BY user_id, track_id, strftime('%Y-W%W', activity_date);

CREATE TRIGGER IF NOT EXISTS trg_career_milestone_complete_v2
AFTER UPDATE OF status ON career_milestones_v2
FOR EACH ROW
WHEN NEW.status = 'completed' AND OLD.status != 'completed'
BEGIN
  UPDATE career_milestones_v2
  SET progress_pct = 100,
      completed_at = COALESCE(NEW.completed_at, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  WHERE id = NEW.id;
END;
