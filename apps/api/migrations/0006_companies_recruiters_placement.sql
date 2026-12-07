-- Companies, Company Reviews, Recruiter CRM, Outreach, and Campus Placement Cell Management

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  industry TEXT NOT NULL DEFAULT 'Technology',
  size_band TEXT NOT NULL DEFAULT 'mid' CHECK (size_band IN ('startup', 'small', 'mid', 'enterprise')),
  headquarters TEXT,
  website_url TEXT,
  careers_url TEXT,
  tech_stack_json TEXT NOT NULL DEFAULT '[]',
  culture_notes TEXT NOT NULL DEFAULT '',
  is_watchlisted INTEGER NOT NULL DEFAULT 0,
  priority_tier TEXT NOT NULL DEFAULT 'tier_2' CHECK (priority_tier IN ('tier_1', 'tier_2', 'tier_3')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_companies_name ON companies(name);

CREATE TABLE IF NOT EXISTS company_reviews (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  culture_rating INTEGER NOT NULL CHECK (culture_rating BETWEEN 1 AND 5),
  compensation_rating INTEGER NOT NULL CHECK (compensation_rating BETWEEN 1 AND 5),
  work_life_rating INTEGER NOT NULL CHECK (work_life_rating BETWEEN 1 AND 5),
  growth_rating INTEGER NOT NULL CHECK (growth_rating BETWEEN 1 AND 5),
  pros TEXT NOT NULL DEFAULT '',
  cons TEXT NOT NULL DEFAULT '',
  interview_difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (interview_difficulty IN ('easy', 'medium', 'hard')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recruiter_contacts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  linkedin_url TEXT,
  title TEXT,
  relationship_strength TEXT NOT NULL DEFAULT 'warm' CHECK (relationship_strength IN ('cold', 'warm', 'strong')),
  next_follow_up_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recruiters_user ON recruiter_contacts(user_id);

CREATE TABLE IF NOT EXISTS outreach_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recruiter_id TEXT NOT NULL REFERENCES recruiter_contacts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'linkedin', 'phone', 'referral', 'campus_event')),
  subject TEXT NOT NULL,
  message_body TEXT NOT NULL,
  response_received INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT NOT NULL,
  replied_at TEXT
);

CREATE TABLE IF NOT EXISTS recruiter_candidate_reviews (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'shortlisted', 'technical_review', 'interview_invited', 'offer_extended', 'rejected')),
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  feedback TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (job_id, candidate_user_id)
);

CREATE TABLE IF NOT EXISTS placement_cohorts (
  id TEXT PRIMARY KEY,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  department TEXT NOT NULL,
  coordinator_name TEXT NOT NULL,
  target_placement_rate REAL NOT NULL DEFAULT 85,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planning', 'active', 'completed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_academic_records (
  id TEXT PRIMARY KEY,
  cohort_id TEXT NOT NULL REFERENCES placement_cohorts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roll_number TEXT NOT NULL,
  branch TEXT NOT NULL,
  cgpa REAL NOT NULL CHECK (cgpa >= 0 AND cgpa <= 10),
  active_backlogs INTEGER NOT NULL DEFAULT 0,
  graduation_year INTEGER NOT NULL,
  readiness_score INTEGER NOT NULL DEFAULT 0,
  placement_status TEXT NOT NULL DEFAULT 'unplaced' CHECK (placement_status IN ('unplaced', 'shortlisted', 'placed', 'opted_out')),
  placed_company TEXT,
  placed_package_annual REAL,
  mentor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (cohort_id, user_id)
);

CREATE TABLE IF NOT EXISTS placement_drives (
  id TEXT PRIMARY KEY,
  cohort_id TEXT NOT NULL REFERENCES placement_cohorts(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  package_annual REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  min_cgpa REAL NOT NULL DEFAULT 6.0,
  max_backlogs INTEGER NOT NULL DEFAULT 0,
  allowed_branches_json TEXT NOT NULL DEFAULT '[]',
  drive_date TEXT NOT NULL,
  registration_deadline TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT 'Campus / Hybrid',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('scheduled', 'open', 'ongoing', 'completed', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drive_registrations (
  id TEXT PRIMARY KEY,
  drive_id TEXT NOT NULL REFERENCES placement_drives(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resume_id TEXT,
  eligibility_passed INTEGER NOT NULL DEFAULT 1,
  eligibility_reasons_json TEXT NOT NULL DEFAULT '[]',
  stage TEXT NOT NULL DEFAULT 'registered' CHECK (stage IN ('registered', 'aptitude_cleared', 'gd_cleared', 'interview_shortlisted', 'selected', 'rejected')),
  slot_time TEXT,
  registered_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (drive_id, student_user_id)
);

CREATE TABLE IF NOT EXISTS placement_mock_tests (
  id TEXT PRIMARY KEY,
  cohort_id TEXT NOT NULL REFERENCES placement_cohorts(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('aptitude', 'coding', 'cs_fundamentals', 'system_design')),
  score REAL NOT NULL,
  max_score REAL NOT NULL,
  percentile REAL,
  taken_at TEXT NOT NULL
);
