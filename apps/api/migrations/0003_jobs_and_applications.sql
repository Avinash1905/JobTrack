-- Jobs, Saved Searches, Bookmarks, Applications, Kanban Pipeline, Notes, Events, and Referrals

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  external_id TEXT,
  fingerprint TEXT NOT NULL UNIQUE,
  posted_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  department TEXT,
  location TEXT NOT NULL,
  work_mode TEXT NOT NULL CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  employment_type TEXT NOT NULL CHECK (employment_type IN ('full_time', 'part_time', 'internship', 'contract', 'freelance', 'apprenticeship')),
  experience_level TEXT NOT NULL CHECK (experience_level IN ('intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive')),
  salary_min REAL,
  salary_max REAL,
  salary_currency TEXT NOT NULL DEFAULT 'USD',
  salary_period TEXT NOT NULL DEFAULT 'annual' CHECK (salary_period IN ('annual', 'monthly', 'hourly')),
  normalized_annual_min REAL,
  normalized_annual_max REAL,
  description TEXT NOT NULL,
  requirements_json TEXT NOT NULL DEFAULT '[]',
  skills_json TEXT NOT NULL DEFAULT '[]',
  benefits_json TEXT NOT NULL DEFAULT '[]',
  apply_url TEXT,
  source TEXT NOT NULL DEFAULT 'internal',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'paused', 'closed', 'expired')),
  application_deadline TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_status_published ON jobs(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_work_mode ON jobs(work_mode, employment_type, experience_level);
CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company_name);
CREATE INDEX IF NOT EXISTS idx_jobs_salary ON jobs(normalized_annual_max DESC);

CREATE TABLE IF NOT EXISTS saved_searches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  query_text TEXT NOT NULL,
  filters_json TEXT NOT NULL DEFAULT '{}',
  alert_frequency TEXT NOT NULL DEFAULT 'daily' CHECK (alert_frequency IN ('instant', 'daily', 'weekly', 'off')),
  last_run_at TEXT,
  last_match_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_saved_searches_user ON saved_searches(user_id);

CREATE TABLE IF NOT EXISTS job_bookmarks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  folder TEXT NOT NULL DEFAULT 'default',
  notes TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS pipeline_stages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  wip_limit INTEGER,
  sla_days INTEGER,
  color TEXT NOT NULL DEFAULT '#4f46e5',
  is_terminal INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, key)
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  resume_id TEXT,
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  job_url TEXT,
  location TEXT,
  work_mode TEXT NOT NULL DEFAULT 'remote' CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  employment_type TEXT NOT NULL DEFAULT 'full_time',
  status TEXT NOT NULL DEFAULT 'saved',
  stage_key TEXT NOT NULL DEFAULT 'saved',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  source TEXT NOT NULL DEFAULT 'direct',
  expected_salary REAL,
  offered_salary REAL,
  currency TEXT NOT NULL DEFAULT 'USD',
  match_score REAL,
  applied_at TEXT,
  deadline_at TEXT,
  follow_up_at TEXT,
  stage_entered_at TEXT NOT NULL,
  archived_at TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  custom_fields_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_applications_user_status ON applications(user_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_user_stage ON applications(user_id, stage_key);
CREATE INDEX IF NOT EXISTS idx_applications_deadline ON applications(deadline_at);
CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);

CREATE TABLE IF NOT EXISTS application_notes (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'research', 'interview_prep', 'follow_up', 'offer')),
  content TEXT NOT NULL,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_app_notes_app ON application_notes(application_id, created_at DESC);

CREATE TABLE IF NOT EXISTS application_events (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  from_stage TEXT,
  to_stage TEXT,
  summary TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_app_events_app ON application_events(application_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS application_referrals (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referrer_name TEXT NOT NULL,
  referrer_email TEXT,
  referrer_role TEXT,
  relationship TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('identified', 'requested', 'submitted', 'confirmed', 'declined')),
  requested_at TEXT,
  submitted_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
