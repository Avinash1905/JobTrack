-- Company Management v2: Profiles, Research Dossiers, Culture Reviews, Interview Intelligence, Contact CRM, and Watchlist Alerts

CREATE TABLE IF NOT EXISTS company_profiles_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT 'Software & Cloud',
  funding_stage TEXT NOT NULL DEFAULT 'series_c' CHECK (
    funding_stage IN ('bootstrapped', 'seed', 'series_a', 'series_b', 'series_c', 'late_growth', 'public', 'nonprofit')
  ),
  headcount_band TEXT NOT NULL DEFAULT '201-1000' CHECK (
    headcount_band IN ('1-50', '51-200', '201-1000', '1001-5000', '5000+')
  ),
  headquarters TEXT NOT NULL DEFAULT 'San Francisco, CA',
  remote_policy TEXT NOT NULL DEFAULT 'hybrid' CHECK (remote_policy IN ('remote_first', 'hybrid', 'onsite')),
  priority_tier TEXT NOT NULL DEFAULT 'tier_2' CHECK (priority_tier IN ('tier_1', 'tier_2', 'tier_3', 'archived')),
  is_watchlisted INTEGER NOT NULL DEFAULT 1,
  tech_stack_json TEXT NOT NULL DEFAULT '[]',
  engineering_blog_url TEXT,
  careers_url TEXT,
  glassdoor_score REAL NOT NULL DEFAULT 4.0 CHECK (glassdoor_score BETWEEN 1.0 AND 5.0),
  compensation_percentile INTEGER NOT NULL DEFAULT 65 CHECK (compensation_percentile BETWEEN 1 AND 99),
  stability_score INTEGER NOT NULL DEFAULT 80 CHECK (stability_score BETWEEN 1 AND 100),
  research_completeness_pct INTEGER NOT NULL DEFAULT 25 CHECK (research_completeness_pct BETWEEN 0 AND 100),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_cmp_profiles_v2_user_tier ON company_profiles_v2(user_id, priority_tier, is_watchlisted);
CREATE INDEX IF NOT EXISTS idx_cmp_profiles_v2_industry ON company_profiles_v2(industry, funding_stage);

CREATE TABLE IF NOT EXISTS company_research_dossiers_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL UNIQUE REFERENCES company_profiles_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_summary TEXT NOT NULL DEFAULT '',
  business_model TEXT NOT NULL DEFAULT '',
  competitive_moat TEXT NOT NULL DEFAULT '',
  funding_runway_months INTEGER,
  key_products_json TEXT NOT NULL DEFAULT '[]',
  competitors_json TEXT NOT NULL DEFAULT '[]',
  target_teams_json TEXT NOT NULL DEFAULT '[]',
  recent_signals_json TEXT NOT NULL DEFAULT '[]',
  why_this_company_pitch TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_culture_reviews_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company_profiles_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_context TEXT NOT NULL DEFAULT 'Software Engineer',
  engineering_autonomy INTEGER NOT NULL CHECK (engineering_autonomy BETWEEN 1 AND 5),
  work_life_balance INTEGER NOT NULL CHECK (work_life_balance BETWEEN 1 AND 5),
  comp_fairness INTEGER NOT NULL CHECK (comp_fairness BETWEEN 1 AND 5),
  mentorship_quality INTEGER NOT NULL CHECK (mentorship_quality BETWEEN 1 AND 5),
  promotion_clarity INTEGER NOT NULL CHECK (promotion_clarity BETWEEN 1 AND 5),
  interview_difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (interview_difficulty IN ('easy', 'medium', 'hard', 'very_hard')),
  interview_experience_score INTEGER NOT NULL DEFAULT 4 CHECK (interview_experience_score BETWEEN 1 AND 5),
  pros TEXT NOT NULL DEFAULT '',
  cons TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cmp_culture_v2_cmp ON company_culture_reviews_v2(company_id, created_at DESC);

CREATE TABLE IF NOT EXISTS company_interview_intel_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company_profiles_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_family TEXT NOT NULL,
  round_name TEXT NOT NULL,
  round_format TEXT NOT NULL CHECK (
    round_format IN ('recruiter_screen', 'take_home', 'live_coding', 'system_design', 'architecture_deep_dive', 'behavioral', 'executive_chat')
  ),
  duration_minutes INTEGER NOT NULL DEFAULT 45 CHECK (duration_minutes BETWEEN 15 AND 240),
  topics_json TEXT NOT NULL DEFAULT '[]',
  sample_questions_json TEXT NOT NULL DEFAULT '[]',
  difficulty_rating INTEGER NOT NULL DEFAULT 3 CHECK (difficulty_rating BETWEEN 1 AND 5),
  pass_rate_estimate REAL NOT NULL DEFAULT 0.45 CHECK (pass_rate_estimate BETWEEN 0.05 AND 1.0),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cmp_intel_v2_cmp_role ON company_interview_intel_v2(company_id, role_family);

CREATE TABLE IF NOT EXISTS company_contacts_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company_profiles_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  title TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Engineering',
  relationship_type TEXT NOT NULL DEFAULT 'recruiter' CHECK (
    relationship_type IN ('recruiter', 'hiring_manager', 'engineer_peer', 'alumni', 'executive', 'referral_champion')
  ),
  warmth_score INTEGER NOT NULL DEFAULT 60 CHECK (warmth_score BETWEEN 0 AND 100),
  linkedin_url TEXT,
  email TEXT,
  outreach_status TEXT NOT NULL DEFAULT 'identified' CHECK (
    outreach_status IN ('identified', 'contacted', 'replied', 'coffee_chat_done', 'referral_submitted', 'dormant')
  ),
  last_contacted_at TEXT,
  next_follow_up_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cmp_contacts_v2_followup ON company_contacts_v2(user_id, next_follow_up_at);

CREATE TABLE IF NOT EXISTS company_watchlist_alerts_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company_profiles_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('new_role_spike', 'funding_round', 'leadership_change', 'layoff_signal', 'follow_up_due')),
  headline TEXT NOT NULL,
  importance TEXT NOT NULL DEFAULT 'medium' CHECK (importance IN ('low', 'medium', 'high')),
  is_read INTEGER NOT NULL DEFAULT 0,
  detected_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_company_intelligence_rollup_v2 AS
SELECT
  p.id AS company_id,
  p.user_id,
  p.name,
  p.industry,
  p.funding_stage,
  p.priority_tier,
  p.compensation_percentile,
  p.stability_score,
  p.research_completeness_pct,
  COUNT(DISTINCT cr.id) AS culture_review_count,
  ROUND(AVG((cr.engineering_autonomy + cr.work_life_balance + cr.comp_fairness + cr.mentorship_quality + cr.promotion_clarity) / 5.0), 2) AS avg_culture_score,
  COUNT(DISTINCT ii.id) AS interview_intel_count,
  COUNT(DISTINCT cc.id) AS contact_count
FROM company_profiles_v2 p
LEFT JOIN company_culture_reviews_v2 cr ON cr.company_id = p.id
LEFT JOIN company_interview_intel_v2 ii ON ii.company_id = p.id
LEFT JOIN company_contacts_v2 cc ON cc.company_id = p.id
GROUP BY p.id;

CREATE VIEW IF NOT EXISTS v_company_tier_distribution_v2 AS
SELECT
  user_id,
  priority_tier,
  COUNT(*) AS company_count,
  ROUND(AVG(compensation_percentile), 1) AS avg_comp_percentile,
  ROUND(AVG(research_completeness_pct), 1) AS avg_research_pct
FROM company_profiles_v2
GROUP BY user_id, priority_tier;
