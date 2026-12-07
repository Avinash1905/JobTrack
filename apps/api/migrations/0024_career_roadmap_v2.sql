-- Career Roadmap v2: Tracks, Prerequisite Milestone DAG, Weekly Velocity Check-ins, Proof Artifacts, and Role Transitions

CREATE TABLE IF NOT EXISTS career_roadmap_tracks_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  current_role TEXT NOT NULL,
  target_role TEXT NOT NULL,
  target_level TEXT NOT NULL DEFAULT 'L5',
  weekly_hours_budget REAL NOT NULL DEFAULT 10 CHECK (weekly_hours_budget BETWEEN 1 AND 60),
  target_weeks INTEGER NOT NULL DEFAULT 12 CHECK (target_weeks BETWEEN 2 AND 104),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed', 'archived')),
  readiness_score REAL NOT NULL DEFAULT 0 CHECK (readiness_score BETWEEN 0 AND 100),
  pace_status TEXT NOT NULL DEFAULT 'on_track' CHECK (pace_status IN ('ahead', 'on_track', 'at_risk', 'behind')),
  started_at TEXT NOT NULL,
  target_completion_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crmp_tracks_v2_user ON career_roadmap_tracks_v2(user_id, status);

CREATE TABLE IF NOT EXISTS career_roadmap_nodes_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_roadmap_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_code TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('foundations', 'system_design', 'coding_practice', 'capstone_project', 'domain_deep_dive', 'leadership', 'interview_prep')
  ),
  week_number INTEGER NOT NULL CHECK (week_number >= 1),
  estimated_hours REAL NOT NULL DEFAULT 6 CHECK (estimated_hours > 0),
  logged_hours REAL NOT NULL DEFAULT 0 CHECK (logged_hours >= 0),
  prerequisite_codes_json TEXT NOT NULL DEFAULT '[]',
  skill_tags_json TEXT NOT NULL DEFAULT '[]',
  deliverables_json TEXT NOT NULL DEFAULT '[]',
  priority_score INTEGER NOT NULL DEFAULT 50 CHECK (priority_score BETWEEN 1 AND 100),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'blocked', 'completed', 'skipped')),
  notes TEXT NOT NULL DEFAULT '',
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (track_id, node_code)
);

CREATE INDEX IF NOT EXISTS idx_crmp_nodes_v2_track ON career_roadmap_nodes_v2(track_id, week_number, status);

CREATE TABLE IF NOT EXISTS career_roadmap_checkins_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_roadmap_tracks_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number >= 1),
  planned_hours REAL NOT NULL DEFAULT 10,
  actual_hours REAL NOT NULL DEFAULT 0 CHECK (actual_hours >= 0),
  confidence_rating INTEGER NOT NULL DEFAULT 3 CHECK (confidence_rating BETWEEN 1 AND 5),
  momentum_score REAL NOT NULL DEFAULT 0,
  wins_summary TEXT NOT NULL DEFAULT '',
  blockers_summary TEXT NOT NULL DEFAULT '',
  next_week_focus TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crmp_checkins_v2_track ON career_roadmap_checkins_v2(track_id, week_number DESC);

CREATE TABLE IF NOT EXISTS career_roadmap_artifacts_v2 (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES career_roadmap_tracks_v2(id) ON DELETE CASCADE,
  node_id TEXT REFERENCES career_roadmap_nodes_v2(id) ON DELETE SET NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artifact_type TEXT NOT NULL CHECK (
    artifact_type IN ('github_repo', 'architecture_doc', 'blog_post', 'benchmark_report', 'certification', 'live_demo')
  ),
  title TEXT NOT NULL,
  url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (verification_status IN ('draft', 'self_verified', 'mentor_reviewed', 'published')),
  impact_summary TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crmp_artifacts_v2_track ON career_roadmap_artifacts_v2(track_id, verification_status);

CREATE TABLE IF NOT EXISTS career_role_transitions_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_role TEXT NOT NULL,
  to_role TEXT NOT NULL,
  bridge_skills_json TEXT NOT NULL DEFAULT '[]',
  estimated_months INTEGER NOT NULL DEFAULT 4 CHECK (estimated_months BETWEEN 1 AND 36),
  expected_comp_uplift_pct REAL NOT NULL DEFAULT 18,
  active_track_id TEXT REFERENCES career_roadmap_tracks_v2(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_career_roadmap_progress_v2 AS
SELECT
  t.id AS track_id,
  t.user_id,
  t.title,
  t.target_role,
  t.status,
  t.weekly_hours_budget,
  t.target_weeks,
  COUNT(n.id) AS total_nodes,
  SUM(CASE WHEN n.status = 'completed' THEN 1 ELSE 0 END) AS completed_nodes,
  SUM(CASE WHEN n.status = 'in_progress' THEN 1 ELSE 0 END) AS active_nodes,
  ROUND(COALESCE(SUM(n.estimated_hours), 0), 1) AS total_estimated_hours,
  ROUND(COALESCE(SUM(n.logged_hours), 0), 1) AS total_logged_hours,
  ROUND(
    CASE WHEN COUNT(n.id) = 0 THEN 0
         ELSE (SUM(CASE WHEN n.status = 'completed' THEN 1.0 ELSE 0.0 END) / COUNT(n.id)) * 100
    END,
    1
  ) AS completion_pct
FROM career_roadmap_tracks_v2 t
LEFT JOIN career_roadmap_nodes_v2 n ON n.track_id = t.id
GROUP BY t.id;

CREATE VIEW IF NOT EXISTS v_career_weekly_velocity_v2 AS
SELECT
  c.track_id,
  COUNT(*) AS checkin_count,
  ROUND(AVG(c.actual_hours), 1) AS avg_actual_hours_per_week,
  ROUND(AVG(c.confidence_rating), 2) AS avg_confidence,
  ROUND(SUM(c.actual_hours), 1) AS cumulative_checkin_hours
FROM career_roadmap_checkins_v2 c
GROUP BY c.track_id;
