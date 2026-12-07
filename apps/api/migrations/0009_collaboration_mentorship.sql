-- Mentorship pairings, resume/application review feedback threads, and weekly accountability check-ins

CREATE TABLE IF NOT EXISTS mentorship_links (
  id TEXT PRIMARY KEY,
  mentor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mentee_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_name TEXT NOT NULL DEFAULT 'Career Coaching',
  focus_areas_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'completed', 'declined')),
  cadence_days INTEGER NOT NULL DEFAULT 7,
  next_checkin_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (mentor_user_id, mentee_user_id)
);

CREATE INDEX IF NOT EXISTS idx_mentorship_mentor ON mentorship_links(mentor_user_id, status);
CREATE INDEX IF NOT EXISTS idx_mentorship_mentee ON mentorship_links(mentee_user_id, status);

CREATE TABLE IF NOT EXISTS review_feedback_threads (
  id TEXT PRIMARY KEY,
  mentorship_id TEXT REFERENCES mentorship_links(id) ON DELETE SET NULL,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('resume', 'cover_letter', 'application', 'star_story', 'roadmap')),
  target_id TEXT NOT NULL,
  section_ref TEXT,
  severity TEXT NOT NULL DEFAULT 'suggestion' CHECK (severity IN ('praise', 'suggestion', 'action_required', 'blocker')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved', 'wont_fix')),
  comment_markdown TEXT NOT NULL,
  reply_markdown TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedback_target ON review_feedback_threads(target_type, target_id, status);
CREATE INDEX IF NOT EXISTS idx_feedback_recipient ON review_feedback_threads(recipient_user_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS weekly_checkins (
  id TEXT PRIMARY KEY,
  mentorship_id TEXT NOT NULL REFERENCES mentorship_links(id) ON DELETE CASCADE,
  mentee_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start_date TEXT NOT NULL,
  applications_target INTEGER NOT NULL DEFAULT 5,
  applications_completed INTEGER NOT NULL DEFAULT 0,
  mock_interviews_completed INTEGER NOT NULL DEFAULT 0,
  hours_practiced REAL NOT NULL DEFAULT 0,
  mood_score INTEGER NOT NULL DEFAULT 3 CHECK (mood_score BETWEEN 1 AND 5),
  wins_summary TEXT NOT NULL DEFAULT '',
  blockers_summary TEXT NOT NULL DEFAULT '',
  mentor_feedback TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (mentorship_id, week_start_date)
);

CREATE INDEX IF NOT EXISTS idx_checkins_mentorship ON weekly_checkins(mentorship_id, week_start_date DESC);
