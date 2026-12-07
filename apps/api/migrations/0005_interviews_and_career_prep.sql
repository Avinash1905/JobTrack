-- Interviews, Question Bank, STAR Stories, Mock Rubrics, Skills Taxonomy, and Career Roadmaps

CREATE TABLE IF NOT EXISTS interviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  round_name TEXT NOT NULL,
  interview_type TEXT NOT NULL CHECK (interview_type IN ('recruiter_screen', 'technical_phone', 'coding_challenge', 'system_design', 'behavioral', 'hiring_manager', 'panel', 'hr_final')),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'no_show')),
  outcome TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN ('pending', 'strong_yes', 'yes', 'mixed', 'no', 'strong_no')),
  scheduled_start TEXT NOT NULL,
  scheduled_end TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  location_or_link TEXT,
  interviewer_names_json TEXT NOT NULL DEFAULT '[]',
  prep_checklist_json TEXT NOT NULL DEFAULT '[]',
  debrief_notes TEXT,
  confidence_rating INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_interviews_user_start ON interviews(user_id, scheduled_start);
CREATE INDEX IF NOT EXISTS idx_interviews_app ON interviews(application_id);

CREATE TABLE IF NOT EXISTS interview_prep_questions (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('algorithms', 'system_design', 'behavioral', 'frontend', 'backend', 'database', 'leadership', 'product')),
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  company_tag TEXT,
  role_tag TEXT,
  question_text TEXT NOT NULL,
  sample_answer_markdown TEXT NOT NULL DEFAULT '',
  key_points_json TEXT NOT NULL DEFAULT '[]',
  is_curated INTEGER NOT NULL DEFAULT 0,
  practice_count INTEGER NOT NULL DEFAULT 0,
  last_practiced_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prep_questions_cat ON interview_prep_questions(category, difficulty);

CREATE TABLE IF NOT EXISTS star_stories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  competency TEXT NOT NULL,
  situation TEXT NOT NULL,
  task TEXT NOT NULL,
  action TEXT NOT NULL,
  result TEXT NOT NULL,
  metrics_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  strength_score INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mock_rubric_evaluations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interview_id TEXT REFERENCES interviews(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  interview_type TEXT NOT NULL,
  problem_solving_score INTEGER NOT NULL CHECK (problem_solving_score BETWEEN 1 AND 5),
  communication_score INTEGER NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  technical_depth_score INTEGER NOT NULL CHECK (technical_depth_score BETWEEN 1 AND 5),
  code_or_design_quality_score INTEGER NOT NULL CHECK (code_or_design_quality_score BETWEEN 1 AND 5),
  overall_score REAL NOT NULL,
  strengths TEXT NOT NULL DEFAULT '',
  improvements TEXT NOT NULL DEFAULT '',
  evaluated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skills_catalog (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('language', 'framework', 'database', 'cloud', 'architecture', 'tooling', 'soft_skill', 'domain')),
  demand_index INTEGER NOT NULL DEFAULT 50,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_skills (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  category TEXT NOT NULL,
  proficiency TEXT NOT NULL CHECK (proficiency IN ('beginner', 'intermediate', 'advanced', 'expert')),
  years_experience REAL NOT NULL DEFAULT 0,
  target_proficiency TEXT CHECK (target_proficiency IN ('beginner', 'intermediate', 'advanced', 'expert')),
  verified_projects_count INTEGER NOT NULL DEFAULT 0,
  last_assessed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, skill_name)
);

CREATE TABLE IF NOT EXISTS career_roadmaps (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_role TEXT NOT NULL,
  target_timeline_weeks INTEGER NOT NULL DEFAULT 12,
  weekly_study_hours INTEGER NOT NULL DEFAULT 10,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'completed', 'paused')),
  progress_percent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roadmap_milestones (
  id TEXT PRIMARY KEY,
  roadmap_id TEXT NOT NULL REFERENCES career_roadmaps(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  skill_tag TEXT,
  week_number INTEGER NOT NULL DEFAULT 1,
  estimated_hours REAL NOT NULL DEFAULT 4,
  resource_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'skipped')),
  completed_at TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS study_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roadmap_id TEXT REFERENCES career_roadmaps(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  session_type TEXT NOT NULL DEFAULT 'practice' CHECK (session_type IN ('reading', 'coding', 'system_design', 'mock_interview', 'project', 'practice')),
  notes TEXT,
  logged_at TEXT NOT NULL
);
