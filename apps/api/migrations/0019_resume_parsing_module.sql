CREATE TABLE IF NOT EXISTS resume_parse_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resume_id TEXT REFERENCES resumes(id) ON DELETE SET NULL,
  source_filename TEXT NOT NULL DEFAULT 'resume.txt',
  source_format TEXT NOT NULL DEFAULT 'plain_text' CHECK (source_format IN ('plain_text', 'markdown', 'pdf_text', 'docx_text', 'json')),
  raw_text_hash TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  candidate_name_guess TEXT NOT NULL DEFAULT '',
  email_extracted TEXT,
  phone_extracted TEXT,
  github_url TEXT,
  linkedin_url TEXT,
  portfolio_url TEXT,
  estimated_yoe REAL NOT NULL DEFAULT 0,
  overall_ats_score INTEGER NOT NULL DEFAULT 0 CHECK (overall_ats_score BETWEEN 0 AND 100),
  quantification_ratio REAL NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  parser_version TEXT NOT NULL DEFAULT '2.0.0',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rpj_user_created ON resume_parse_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rpj_hash ON resume_parse_jobs(user_id, raw_text_hash);

CREATE TABLE IF NOT EXISTS parsed_resume_sections (
  id TEXT PRIMARY KEY,
  parse_job_id TEXT NOT NULL REFERENCES resume_parse_jobs(id) ON DELETE CASCADE,
  canonical_type TEXT NOT NULL CHECK (canonical_type IN ('header', 'summary', 'experience', 'education', 'projects', 'skills', 'certifications', 'publications', 'awards', 'other')),
  raw_heading TEXT NOT NULL,
  start_line INTEGER NOT NULL,
  end_line INTEGER NOT NULL,
  content_text TEXT NOT NULL,
  line_count INTEGER NOT NULL DEFAULT 0,
  confidence REAL NOT NULL DEFAULT 0.9 CHECK (confidence BETWEEN 0 AND 1),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_prs_job_order ON parsed_resume_sections(parse_job_id, sort_order);

CREATE TABLE IF NOT EXISTS parsed_resume_entities (
  id TEXT PRIMARY KEY,
  parse_job_id TEXT NOT NULL REFERENCES resume_parse_jobs(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('skill', 'company', 'role_title', 'degree', 'institution', 'certification', 'date_range', 'metric', 'url')),
  raw_value TEXT NOT NULL,
  normalized_value TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  confidence REAL NOT NULL DEFAULT 0.85 CHECK (confidence BETWEEN 0 AND 1),
  section_type TEXT NOT NULL DEFAULT 'other',
  is_verified INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_pre_job_type ON parsed_resume_entities(parse_job_id, entity_type);

CREATE TABLE IF NOT EXISTS parsed_resume_bullets (
  id TEXT PRIMARY KEY,
  parse_job_id TEXT NOT NULL REFERENCES resume_parse_jobs(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL,
  bullet_index INTEGER NOT NULL,
  bullet_text TEXT NOT NULL,
  lead_verb TEXT,
  verb_strength TEXT NOT NULL CHECK (verb_strength IN ('strong', 'moderate', 'weak', 'none')),
  has_metric INTEGER NOT NULL DEFAULT 0,
  extracted_metrics_json TEXT NOT NULL DEFAULT '[]',
  impact_score INTEGER NOT NULL DEFAULT 0 CHECK (impact_score BETWEEN 0 AND 100),
  rewrite_hint TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_prb_job_idx ON parsed_resume_bullets(parse_job_id, bullet_index);

CREATE TABLE IF NOT EXISTS resume_ats_diagnostics (
  id TEXT PRIMARY KEY,
  parse_job_id TEXT NOT NULL REFERENCES resume_parse_jobs(id) ON DELETE CASCADE,
  rule_code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  category TEXT NOT NULL CHECK (category IN ('contact', 'structure', 'quantification', 'length', 'keywords', 'formatting')),
  message TEXT NOT NULL,
  remediation TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rad_job_sev ON resume_ats_diagnostics(parse_job_id, severity);

CREATE TABLE IF NOT EXISTS resume_jd_keyword_diffs (
  id TEXT PRIMARY KEY,
  parse_job_id TEXT NOT NULL REFERENCES resume_parse_jobs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_job_title TEXT NOT NULL,
  jd_text_hash TEXT NOT NULL,
  coverage_pct REAL NOT NULL CHECK (coverage_pct BETWEEN 0 AND 100),
  matched_keywords_json TEXT NOT NULL DEFAULT '[]',
  missing_keywords_json TEXT NOT NULL DEFAULT '[]',
  recommended_insertions_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rjd_job_user ON resume_jd_keyword_diffs(parse_job_id, user_id);

CREATE VIEW IF NOT EXISTS v_resume_parse_summary AS
SELECT
  j.id AS parse_job_id,
  j.user_id,
  j.source_filename,
  j.candidate_name_guess,
  j.estimated_yoe,
  j.overall_ats_score,
  j.quantification_ratio,
  j.word_count,
  COUNT(DISTINCT s.id) AS section_count,
  COUNT(DISTINCT b.id) AS bullet_count,
  j.created_at
FROM resume_parse_jobs j
LEFT JOIN parsed_resume_sections s ON s.parse_job_id = j.id
LEFT JOIN parsed_resume_bullets b ON b.parse_job_id = j.id
GROUP BY j.id;

CREATE VIEW IF NOT EXISTS v_resume_bullet_quality_stats AS
SELECT
  parse_job_id,
  COUNT(*) AS total_bullets,
  SUM(CASE WHEN has_metric = 1 THEN 1 ELSE 0 END) AS quantified_bullets,
  SUM(CASE WHEN verb_strength = 'strong' THEN 1 ELSE 0 END) AS strong_verb_bullets,
  SUM(CASE WHEN verb_strength = 'weak' THEN 1 ELSE 0 END) AS weak_verb_bullets,
  ROUND(AVG(impact_score), 1) AS avg_bullet_impact
FROM parsed_resume_bullets
GROUP BY parse_job_id;

CREATE TRIGGER IF NOT EXISTS trg_rpj_touch_updated
AFTER UPDATE ON resume_parse_jobs
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE resume_parse_jobs
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;
