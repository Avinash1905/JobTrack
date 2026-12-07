-- Search Filters v2: Faceted filter presets, dynamic facet definitions, query history, alert rules, and search telemetry

CREATE TABLE IF NOT EXISTS search_filter_presets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  raw_query TEXT NOT NULL DEFAULT '',
  facets_json TEXT NOT NULL DEFAULT '{}',
  sort_field TEXT NOT NULL DEFAULT 'relevance' CHECK (sort_field IN ('relevance', 'published_at', 'salary_max', 'match_score', 'company_name')),
  sort_direction TEXT NOT NULL DEFAULT 'desc' CHECK (sort_direction IN ('asc', 'desc')),
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_shared INTEGER NOT NULL DEFAULT 0,
  alert_enabled INTEGER NOT NULL DEFAULT 0,
  alert_cadence TEXT NOT NULL DEFAULT 'daily' CHECK (alert_cadence IN ('instant', 'daily', 'weekly', 'off')),
  alert_threshold_score REAL NOT NULL DEFAULT 70.0,
  execution_count INTEGER NOT NULL DEFAULT 0,
  last_result_count INTEGER NOT NULL DEFAULT 0,
  last_executed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sf_presets_user_pinned ON search_filter_presets(user_id, is_pinned DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sf_presets_org_shared ON search_filter_presets(organization_id, is_shared);

CREATE TABLE IF NOT EXISTS search_facet_definitions (
  id TEXT PRIMARY KEY,
  facet_key TEXT NOT NULL UNIQUE,
  display_label TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('compensation', 'work_style', 'role_scope', 'company', 'skills', 'timing')),
  value_type TEXT NOT NULL CHECK (value_type IN ('enum', 'multi_enum', 'range', 'boolean', 'tag_list')),
  operator_default TEXT NOT NULL CHECK (operator_default IN ('eq', 'in', 'gte', 'lte', 'between', 'contains_any', 'contains_all')),
  options_json TEXT NOT NULL DEFAULT '[]',
  min_bound REAL,
  max_bound REAL,
  step_size REAL,
  weight_factor REAL NOT NULL DEFAULT 1.0,
  is_searchable INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sf_facet_defs_cat ON search_facet_definitions(category, sort_order ASC);

CREATE TABLE IF NOT EXISTS search_execution_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  preset_id TEXT REFERENCES search_filter_presets(id) ON DELETE SET NULL,
  raw_query TEXT NOT NULL DEFAULT '',
  normalized_ast_json TEXT NOT NULL DEFAULT '{}',
  active_facets_json TEXT NOT NULL DEFAULT '{}',
  result_count INTEGER NOT NULL DEFAULT 0,
  top_score REAL NOT NULL DEFAULT 0,
  avg_score REAL NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  zero_result_flag INTEGER NOT NULL DEFAULT 0,
  source_surface TEXT NOT NULL DEFAULT 'workbench' CHECK (source_surface IN ('workbench', 'quick_bar', 'alert_cron', 'api_client')),
  executed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sf_exec_user_time ON search_execution_logs(user_id, executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_sf_exec_zero ON search_execution_logs(zero_result_flag, executed_at DESC);

CREATE TABLE IF NOT EXISTS search_synonym_rules (
  id TEXT PRIMARY KEY,
  canonical_term TEXT NOT NULL,
  synonym_term TEXT NOT NULL,
  domain_group TEXT NOT NULL CHECK (domain_group IN ('role_title', 'skill', 'location', 'seniority', 'industry')),
  boost_weight REAL NOT NULL DEFAULT 1.0 CHECK (boost_weight >= 0.1 AND boost_weight <= 3.0),
  is_bidirectional INTEGER NOT NULL DEFAULT 1,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  UNIQUE (canonical_term, synonym_term, domain_group)
);

CREATE INDEX IF NOT EXISTS idx_sf_synonyms_canonical ON search_synonym_rules(canonical_term);
CREATE INDEX IF NOT EXISTS idx_sf_synonyms_term ON search_synonym_rules(synonym_term);

CREATE TABLE IF NOT EXISTS search_filter_shares (
  id TEXT PRIMARY KEY,
  preset_id TEXT NOT NULL REFERENCES search_filter_presets(id) ON DELETE CASCADE,
  shared_with_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_level TEXT NOT NULL DEFAULT 'view' CHECK (permission_level IN ('view', 'clone', 'edit')),
  granted_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (preset_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS idx_sf_shares_recipient ON search_filter_shares(shared_with_user_id);

CREATE VIEW IF NOT EXISTS v_search_preset_effectiveness AS
SELECT
  p.id AS preset_id,
  p.user_id,
  p.name,
  p.is_pinned,
  p.alert_enabled,
  p.alert_cadence,
  p.execution_count,
  p.last_result_count,
  COALESCE(COUNT(l.id), 0) AS logged_runs,
  COALESCE(ROUND(AVG(l.result_count), 2), 0) AS avg_results_per_run,
  COALESCE(ROUND(AVG(l.latency_ms), 2), 0) AS avg_latency_ms,
  COALESCE(SUM(l.zero_result_flag), 0) AS zero_result_runs,
  MAX(l.executed_at) AS latest_run_at
FROM search_filter_presets p
LEFT JOIN search_execution_logs l ON l.preset_id = p.id
GROUP BY p.id;

CREATE VIEW IF NOT EXISTS v_search_zero_result_diagnostics AS
SELECT
  user_id,
  raw_query,
  active_facets_json,
  COUNT(*) AS failure_count,
  MAX(executed_at) AS last_failed_at
FROM search_execution_logs
WHERE zero_result_flag = 1
GROUP BY user_id, raw_query, active_facets_json;

CREATE TRIGGER IF NOT EXISTS trg_sf_preset_touch_after_log
AFTER INSERT ON search_execution_logs
WHEN new.preset_id IS NOT NULL
BEGIN
  UPDATE search_filter_presets
  SET
    execution_count = execution_count + 1,
    last_result_count = new.result_count,
    last_executed_at = new.executed_at,
    updated_at = new.executed_at
  WHERE id = new.preset_id;
END;
