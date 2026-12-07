CREATE TABLE IF NOT EXISTS candidate_profile_variants (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id TEXT REFERENCES candidate_profiles(id) ON DELETE SET NULL,
  variant_name TEXT NOT NULL,
  target_role_family TEXT NOT NULL,
  target_seniority TEXT NOT NULL CHECK (target_seniority IN ('intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive')),
  headline TEXT NOT NULL DEFAULT '',
  elevator_pitch TEXT NOT NULL DEFAULT '',
  highlighted_skills_json TEXT NOT NULL DEFAULT '[]',
  featured_project_ids_json TEXT NOT NULL DEFAULT '[]',
  is_default INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'recruiters_only', 'public_link')),
  share_token TEXT,
  completeness_score INTEGER NOT NULL DEFAULT 0 CHECK (completeness_score BETWEEN 0 AND 100),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cpv_user_default ON candidate_profile_variants(user_id, is_default DESC);

CREATE TABLE IF NOT EXISTS candidate_skill_matrix (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  normalized_key TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('language', 'framework', 'database', 'cloud', 'architecture', 'tooling', 'ml_ai', 'leadership', 'domain')),
  proficiency_level INTEGER NOT NULL CHECK (proficiency_level BETWEEN 1 AND 5),
  years_used REAL NOT NULL DEFAULT 0 CHECK (years_used >= 0 AND years_used <= 50),
  last_used_year INTEGER NOT NULL DEFAULT 2026,
  is_primary INTEGER NOT NULL DEFAULT 0,
  evidence_count INTEGER NOT NULL DEFAULT 0,
  evidence_urls_json TEXT NOT NULL DEFAULT '[]',
  verification_status TEXT NOT NULL DEFAULT 'self_attested' CHECK (verification_status IN ('self_attested', 'project_backed', 'assessment_verified', 'peer_endorsed')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, normalized_key)
);

CREATE INDEX IF NOT EXISTS idx_csm_user_primary ON candidate_skill_matrix(user_id, is_primary DESC, proficiency_level DESC);

CREATE TABLE IF NOT EXISTS candidate_impact_highlights (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id TEXT REFERENCES candidate_profile_variants(id) ON DELETE SET NULL,
  company_or_org TEXT NOT NULL,
  role_title TEXT NOT NULL,
  timeframe_label TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('latency_scale', 'revenue_growth', 'cost_reduction', 'reliability', 'delivery_velocity', 'team_leadership', 'security_compliance')),
  headline TEXT NOT NULL,
  situation TEXT NOT NULL DEFAULT '',
  action_taken TEXT NOT NULL DEFAULT '',
  quantified_outcome TEXT NOT NULL,
  metric_value REAL,
  metric_unit TEXT,
  skills_json TEXT NOT NULL DEFAULT '[]',
  impact_score INTEGER NOT NULL DEFAULT 0 CHECK (impact_score BETWEEN 0 AND 100),
  is_pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cih_user_pinned ON candidate_impact_highlights(user_id, is_pinned DESC, impact_score DESC);

CREATE TABLE IF NOT EXISTS candidate_work_samples (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sample_type TEXT NOT NULL CHECK (sample_type IN ('architecture_doc', 'open_source_pr', 'live_demo', 'design_case_study', 'benchmark_report', 'publication')),
  summary TEXT NOT NULL,
  artifact_url TEXT NOT NULL,
  repo_url TEXT,
  tech_stack_json TEXT NOT NULL DEFAULT '[]',
  complexity_tier TEXT NOT NULL DEFAULT 'production' CHECK (complexity_tier IN ('prototype', 'production', 'distributed_scale')),
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cws_user_featured ON candidate_work_samples(user_id, featured DESC);

CREATE TABLE IF NOT EXISTS candidate_career_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  work_authorization TEXT NOT NULL DEFAULT 'authorized_no_sponsorship',
  requires_sponsorship INTEGER NOT NULL DEFAULT 0,
  notice_period_days INTEGER NOT NULL DEFAULT 14 CHECK (notice_period_days BETWEEN 0 AND 365),
  earliest_start_date TEXT,
  preferred_work_modes_json TEXT NOT NULL DEFAULT '["remote"]',
  preferred_hubs_json TEXT NOT NULL DEFAULT '[]',
  relocation_willingness TEXT NOT NULL DEFAULT 'selective' CHECK (relocation_willingness IN ('none', 'selective', 'open')),
  target_base_min_usd REAL,
  target_total_comp_usd REAL,
  equity_preference TEXT NOT NULL DEFAULT 'balanced' CHECK (equity_preference IN ('cash_heavy', 'balanced', 'equity_upside')),
  company_stage_prefs_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidate_profile_audits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id TEXT REFERENCES candidate_profile_variants(id) ON DELETE SET NULL,
  completeness_score INTEGER NOT NULL,
  calibrated_level TEXT NOT NULL,
  evidence_coverage_pct REAL NOT NULL,
  quantification_rate_pct REAL NOT NULL,
  dimension_scores_json TEXT NOT NULL DEFAULT '{}',
  recommendations_json TEXT NOT NULL DEFAULT '[]',
  audited_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cpa_user_date ON candidate_profile_audits(user_id, audited_at DESC);

CREATE VIEW IF NOT EXISTS v_candidate_skill_readiness AS
SELECT
  user_id,
  COUNT(*) AS total_skills,
  SUM(CASE WHEN is_primary = 1 THEN 1 ELSE 0 END) AS primary_skills,
  SUM(CASE WHEN verification_status IN ('project_backed', 'assessment_verified', 'peer_endorsed') THEN 1 ELSE 0 END) AS verified_skills,
  ROUND(AVG(proficiency_level), 2) AS avg_proficiency,
  ROUND(MAX(years_used), 1) AS max_years_used
FROM candidate_skill_matrix
GROUP BY user_id;

CREATE VIEW IF NOT EXISTS v_candidate_impact_summary AS
SELECT
  user_id,
  COUNT(*) AS total_highlights,
  SUM(CASE WHEN metric_value IS NOT NULL THEN 1 ELSE 0 END) AS quantified_highlights,
  ROUND(AVG(impact_score), 1) AS avg_impact_score,
  SUM(CASE WHEN is_pinned = 1 THEN 1 ELSE 0 END) AS pinned_count
FROM candidate_impact_highlights
GROUP BY user_id;

CREATE TRIGGER IF NOT EXISTS trg_csm_touch_updated
AFTER UPDATE ON candidate_skill_matrix
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE candidate_skill_matrix
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = NEW.id;
END;
