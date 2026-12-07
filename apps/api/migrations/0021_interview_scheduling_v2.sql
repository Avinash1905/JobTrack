CREATE TABLE IF NOT EXISTS interview_availability_windows (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_minute_utc INTEGER NOT NULL CHECK (start_minute_utc BETWEEN 0 AND 1439),
  end_minute_utc INTEGER NOT NULL CHECK (end_minute_utc BETWEEN 1 AND 1440),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  buffer_minutes INTEGER NOT NULL DEFAULT 15 CHECK (buffer_minutes BETWEEN 0 AND 120),
  max_daily_sessions INTEGER NOT NULL DEFAULT 3 CHECK (max_daily_sessions BETWEEN 1 AND 10),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (end_minute_utc > start_minute_utc)
);

CREATE INDEX IF NOT EXISTS idx_iaw_user_day ON interview_availability_windows(user_id, day_of_week, is_active);

CREATE TABLE IF NOT EXISTS interview_blackout_blocks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  start_iso TEXT NOT NULL,
  end_iso TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'unavailable',
  created_at TEXT NOT NULL,
  CHECK (end_iso > start_iso)
);

CREATE INDEX IF NOT EXISTS idx_ibb_user_range ON interview_blackout_blocks(user_id, start_iso, end_iso);

CREATE TABLE IF NOT EXISTS interview_loops (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  loop_stage TEXT NOT NULL CHECK (loop_stage IN ('recruiter_screen', 'technical_screen', 'onsite_loop', 'executive_final', 'team_match')),
  coordinator_name TEXT,
  coordinator_email TEXT,
  candidate_timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'scheduling' CHECK (status IN ('scheduling', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_il_user_status ON interview_loops(user_id, status);

CREATE TABLE IF NOT EXISTS interview_loop_sessions (
  id TEXT PRIMARY KEY,
  loop_id TEXT NOT NULL REFERENCES interview_loops(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  round_title TEXT NOT NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('recruiter_screen', 'coding', 'system_design', 'architecture_deep_dive', 'behavioral', 'hiring_manager', 'bar_raiser')),
  start_iso TEXT NOT NULL,
  end_iso TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 15 AND 240),
  meeting_url TEXT,
  panelists_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('proposed', 'scheduled', 'confirmed', 'rescheduled', 'completed', 'cancelled')),
  conflict_warning TEXT,
  confidence_rating INTEGER CHECK (confidence_rating IS NULL OR confidence_rating BETWEEN 1 AND 5),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (end_iso > start_iso)
);

CREATE INDEX IF NOT EXISTS idx_ils_user_start ON interview_loop_sessions(user_id, start_iso);
CREATE INDEX IF NOT EXISTS idx_ils_loop ON interview_loop_sessions(loop_id, start_iso);

CREATE TABLE IF NOT EXISTS interview_prep_tasks (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES interview_loop_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('coding_drill', 'system_design', 'star_story', 'company_research', 'tech_setup')),
  due_iso TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 30,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ipt_user_due ON interview_prep_tasks(user_id, is_completed, due_iso);

CREATE TABLE IF NOT EXISTS interview_debrief_logs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE REFERENCES interview_loop_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  self_rating INTEGER NOT NULL CHECK (self_rating BETWEEN 1 AND 5),
  perceived_signal TEXT NOT NULL CHECK (perceived_signal IN ('strong_yes', 'yes', 'mixed', 'no', 'unclear')),
  questions_asked_json TEXT NOT NULL DEFAULT '[]',
  went_well TEXT NOT NULL DEFAULT '',
  gaps_noticed TEXT NOT NULL DEFAULT '',
  follow_up_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_interview_upcoming_load AS
SELECT
  user_id,
  substr(start_iso, 1, 10) AS session_date,
  COUNT(*) AS session_count,
  SUM(duration_minutes) AS total_minutes
FROM interview_loop_sessions
WHERE status IN ('scheduled', 'confirmed')
GROUP BY user_id, substr(start_iso, 1, 10);

CREATE VIEW IF NOT EXISTS v_interview_outcome_stats AS
SELECT
  s.user_id,
  s.session_type,
  COUNT(*) AS total_sessions,
  ROUND(AVG(d.self_rating), 2) AS avg_self_rating,
  SUM(CASE WHEN d.perceived_signal IN ('strong_yes', 'yes') THEN 1 ELSE 0 END) AS positive_signal_count
FROM interview_loop_sessions s
LEFT JOIN interview_debrief_logs d ON d.session_id = s.id
GROUP BY s.user_id, s.session_type;

CREATE TRIGGER IF NOT EXISTS trg_ils_touch_updated
AFTER UPDATE ON interview_loop_sessions
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE interview_loop_sessions
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;
