-- Cold outreach, referral ask, and follow-up template snippets

CREATE TABLE IF NOT EXISTS outreach_snippets (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('referral_ask', 'recruiter_ping', 'post_interview_thanks', 'offer_negotiation', 'networking')),
  title TEXT NOT NULL,
  subject_template TEXT NOT NULL,
  body_template TEXT NOT NULL,
  usage_count INTEGER NOT NULL DEFAULT 0,
  is_system_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_outreach_snippets_user ON outreach_snippets(user_id, category);
