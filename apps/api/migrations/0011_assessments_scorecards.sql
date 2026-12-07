-- Recruiter Structured Assessments, Candidate Submissions, and Hiring Committee Scorecards

CREATE TABLE IF NOT EXISTS assessment_templates (
  id TEXT PRIMARY KEY,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('coding_challenge', 'take_home', 'system_design', 'case_study', 'portfolio_review')),
  role_level TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 90,
  passing_score_pct REAL NOT NULL DEFAULT 70,
  rubric_criteria_json TEXT NOT NULL DEFAULT '[]',
  prompt_markdown TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assessment_templates_type ON assessment_templates(assessment_type, is_active);

CREATE TABLE IF NOT EXISTS candidate_assessments (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES assessment_templates(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  candidate_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'submitted', 'graded', 'expired')),
  submission_url TEXT,
  submission_notes TEXT,
  criterion_scores_json TEXT NOT NULL DEFAULT '{}',
  weighted_score_pct REAL,
  passed INTEGER,
  due_at TEXT,
  submitted_at TEXT,
  graded_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_candidate_assessments_cand ON candidate_assessments(candidate_user_id, status);

CREATE TABLE IF NOT EXISTS hiring_scorecards (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  reviewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interview_round TEXT NOT NULL,
  recommendation TEXT NOT NULL CHECK (recommendation IN ('strong_hire', 'hire', 'lean_hire', 'lean_no', 'no_hire')),
  technical_score INTEGER NOT NULL CHECK (technical_score BETWEEN 1 AND 5),
  problem_solving_score INTEGER NOT NULL CHECK (problem_solving_score BETWEEN 1 AND 5),
  communication_score INTEGER NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  ownership_score INTEGER NOT NULL CHECK (ownership_score BETWEEN 1 AND 5),
  strengths_markdown TEXT NOT NULL DEFAULT '',
  concerns_markdown TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (application_id, reviewer_user_id, interview_round)
);

CREATE INDEX IF NOT EXISTS idx_hiring_scorecards_app ON hiring_scorecards(application_id, recommendation);
