-- Saved Jobs Management: Collections/folders, priority triage, checklists, deadline alerts, comparison matrix, and transition history

CREATE TABLE IF NOT EXISTS saved_job_collections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color_hex TEXT NOT NULL DEFAULT '#4f46e5',
  icon_key TEXT NOT NULL DEFAULT 'bookmark',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  target_weekly_applications INTEGER NOT NULL DEFAULT 3,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_sjc_user_sort ON saved_job_collections(user_id, is_archived, sort_order ASC);

CREATE TABLE IF NOT EXISTS saved_job_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  collection_id TEXT REFERENCES saved_job_collections(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  job_url TEXT,
  location TEXT NOT NULL DEFAULT '',
  work_mode TEXT NOT NULL DEFAULT 'remote' CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  salary_min REAL,
  salary_max REAL,
  salary_currency TEXT NOT NULL DEFAULT 'USD',
  triage_status TEXT NOT NULL DEFAULT 'inbox' CHECK (triage_status IN ('inbox', 'researching', 'tailoring', 'ready_to_apply', 'applied', 'archived')),
  priority_tier TEXT NOT NULL DEFAULT 'medium' CHECK (priority_tier IN ('low', 'medium', 'high', 'urgent')),
  excitement_rating INTEGER NOT NULL DEFAULT 3 CHECK (excitement_rating BETWEEN 1 AND 5),
  fit_score REAL NOT NULL DEFAULT 0 CHECK (fit_score >= 0 AND fit_score <= 100),
  effort_estimate_mins INTEGER NOT NULL DEFAULT 45,
  application_deadline TEXT,
  follow_up_at TEXT,
  referral_contact TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  notes_markdown TEXT NOT NULL DEFAULT '',
  checklist_json TEXT NOT NULL DEFAULT '[]',
  converted_application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  snoozed_until TEXT,
  saved_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sje_user_triage ON saved_job_entries(user_id, triage_status, priority_tier);
CREATE INDEX IF NOT EXISTS idx_sje_user_deadline ON saved_job_entries(user_id, application_deadline);
CREATE INDEX IF NOT EXISTS idx_sje_collection ON saved_job_entries(collection_id);

CREATE TABLE IF NOT EXISTS saved_job_activity_log (
  id TEXT PRIMARY KEY,
  saved_job_id TEXT NOT NULL REFERENCES saved_job_entries(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('saved', 'moved_collection', 'status_changed', 'priority_updated', 'checklist_toggled', 'snoozed', 'converted_to_application', 'note_updated')),
  from_value TEXT,
  to_value TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sjal_job_time ON saved_job_activity_log(saved_job_id, created_at DESC);

CREATE TABLE IF NOT EXISTS saved_job_comparisons (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  saved_job_ids_json TEXT NOT NULL DEFAULT '[]',
  weights_json TEXT NOT NULL DEFAULT '{}',
  winner_saved_job_id TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sjcomp_user ON saved_job_comparisons(user_id, updated_at DESC);

CREATE VIEW IF NOT EXISTS v_saved_jobs_collection_summary AS
SELECT
  c.id AS collection_id,
  c.user_id,
  c.name,
  c.color_hex,
  COUNT(e.id) AS total_items,
  SUM(CASE WHEN e.triage_status = 'ready_to_apply' THEN 1 ELSE 0 END) AS ready_count,
  SUM(CASE WHEN e.triage_status = 'applied' THEN 1 ELSE 0 END) AS applied_count,
  SUM(CASE WHEN e.priority_tier IN ('high', 'urgent') THEN 1 ELSE 0 END) AS high_priority_count,
  ROUND(AVG(e.fit_score), 1) AS avg_fit_score
FROM saved_job_collections c
LEFT JOIN saved_job_entries e ON e.collection_id = c.id AND e.triage_status != 'archived'
GROUP BY c.id;

CREATE VIEW IF NOT EXISTS v_saved_jobs_urgent_deadlines AS
SELECT
  id,
  user_id,
  company_name,
  job_title,
  triage_status,
  priority_tier,
  fit_score,
  application_deadline,
  follow_up_at
FROM saved_job_entries
WHERE triage_status NOT IN ('applied', 'archived')
  AND application_deadline IS NOT NULL;
