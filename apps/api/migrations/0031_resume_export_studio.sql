-- Resume Export Studio: Export Profiles, Typography & Page Layout Presets, Compiled Export Artifacts, ATS Compliance Audits, and Shareable Links

CREATE TABLE IF NOT EXISTS resume_export_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resume_id TEXT REFERENCES resumes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  theme_key TEXT NOT NULL DEFAULT 'ats_classic' CHECK (theme_key IN ('ats_classic', 'modern_tech', 'executive_clean', 'academic_cv', 'minimal_mono', 'product_editorial', 'two_column_compact', 'swiss_grid')),
  paper_size TEXT NOT NULL DEFAULT 'letter' CHECK (paper_size IN ('letter', 'a4')),
  font_family TEXT NOT NULL DEFAULT 'inter' CHECK (font_family IN ('inter', 'georgia', 'merriweather', 'jetbrains_mono', 'source_serif', 'ibm_plex')),
  font_size_pt REAL NOT NULL DEFAULT 10.5 CHECK (font_size_pt BETWEEN 8.5 AND 13.0),
  line_height REAL NOT NULL DEFAULT 1.38 CHECK (line_height BETWEEN 1.1 AND 1.8),
  margin_mm INTEGER NOT NULL DEFAULT 14 CHECK (margin_mm BETWEEN 8 AND 30),
  accent_hex TEXT NOT NULL DEFAULT '#1e293b',
  section_order_json TEXT NOT NULL DEFAULT '["summary","experience","projects","skills","education","certifications"]',
  redacted_fields_json TEXT NOT NULL DEFAULT '[]',
  include_qr_portfolio INTEGER NOT NULL DEFAULT 0,
  target_page_count INTEGER NOT NULL DEFAULT 1 CHECK (target_page_count BETWEEN 1 AND 4),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rep_user_updated ON resume_export_profiles(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS resume_export_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT REFERENCES resume_export_profiles(id) ON DELETE SET NULL,
  resume_id TEXT REFERENCES resumes(id) ON DELETE SET NULL,
  export_format TEXT NOT NULL CHECK (export_format IN ('html_print', 'markdown', 'latex', 'json_resume', 'plain_ats')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('queued', 'compiling', 'completed', 'failed')),
  estimated_pages REAL NOT NULL DEFAULT 1.0,
  word_count INTEGER NOT NULL DEFAULT 0,
  ats_score INTEGER NOT NULL DEFAULT 0 CHECK (ats_score BETWEEN 0 AND 100),
  byte_size INTEGER NOT NULL DEFAULT 0,
  checksum_sha256 TEXT NOT NULL DEFAULT '',
  error_message TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rej_user_created ON resume_export_jobs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS resume_export_artifacts (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL UNIQUE REFERENCES resume_export_jobs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  content_text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_export_ats_audits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES resume_export_jobs(id) ON DELETE SET NULL,
  resume_id TEXT REFERENCES resumes(id) ON DELETE SET NULL,
  overall_score INTEGER NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  quantified_bullet_ratio REAL NOT NULL DEFAULT 0,
  action_verb_coverage REAL NOT NULL DEFAULT 0,
  section_completeness REAL NOT NULL DEFAULT 0,
  formatting_safety_score INTEGER NOT NULL DEFAULT 100,
  findings_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reaa_user ON resume_export_ats_audits(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS resume_export_share_links (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artifact_id TEXT NOT NULL REFERENCES resume_export_artifacts(id) ON DELETE CASCADE,
  share_token TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  hide_contact_pii INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_resl_token ON resume_export_share_links(share_token);

CREATE VIEW IF NOT EXISTS v_resume_export_telemetry AS
SELECT
  user_id,
  export_format,
  COUNT(*) AS total_exports,
  ROUND(AVG(ats_score), 1) AS avg_ats_score,
  ROUND(AVG(word_count), 0) AS avg_word_count,
  ROUND(AVG(estimated_pages), 2) AS avg_estimated_pages,
  SUM(byte_size) AS total_bytes_generated,
  MAX(created_at) AS latest_export_at
FROM resume_export_jobs
GROUP BY user_id, export_format;
