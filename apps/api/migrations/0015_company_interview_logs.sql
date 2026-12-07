-- Company interview experience reports and referral connection directory

CREATE TABLE IF NOT EXISTS company_interview_experiences (
  id TEXT PRIMARY KEY,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('offer', 'rejected_final', 'rejected_screen', 'withdrew', 'pending')),
  difficulty_rating INTEGER NOT NULL CHECK (difficulty_rating BETWEEN 1 AND 5),
  experience_sentiment TEXT NOT NULL CHECK (experience_sentiment IN ('positive', 'neutral', 'negative')),
  process_days INTEGER,
  rounds_summary TEXT NOT NULL,
  topics_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_interview_exp_company ON company_interview_experiences(company_name, outcome);
