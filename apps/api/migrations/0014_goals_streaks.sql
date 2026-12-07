-- Career preparation XP events, streaks, and weekly preparation targets

CREATE TABLE IF NOT EXISTS career_xp_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('application_sent', 'mock_interview', 'skill_module', 'resume_tailored', 'star_story_added', 'outreach_sent')),
  xp_points INTEGER NOT NULL CHECK (xp_points > 0),
  activity_date TEXT NOT NULL,
  reference_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_career_xp_user_date ON career_xp_events(user_id, activity_date DESC);

CREATE TABLE IF NOT EXISTS user_career_goals (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  weekly_applications_goal INTEGER NOT NULL DEFAULT 8,
  weekly_mocks_goal INTEGER NOT NULL DEFAULT 2,
  weekly_skill_xp_goal INTEGER NOT NULL DEFAULT 250,
  updated_at TEXT NOT NULL
);
