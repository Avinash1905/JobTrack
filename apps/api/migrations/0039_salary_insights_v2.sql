-- Salary Insights v2: Market Benchmarks, Tracked Offers, Equity Scenarios, Negotiation Playbooks, Location Indices, and Skill Premiums

CREATE TABLE IF NOT EXISTS salary_benchmark_datasets_v2 (
  id TEXT PRIMARY KEY,
  submitted_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  role_family TEXT NOT NULL,
  role_title TEXT NOT NULL,
  seniority TEXT NOT NULL CHECK (seniority IN ('intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive')),
  company_tier TEXT NOT NULL DEFAULT 'tier_1' CHECK (company_tier IN ('startup_seed', 'growth_series_b', 'public_tech', 'tier_1', 'enterprise', 'nonprofit')),
  location_city TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'US',
  currency TEXT NOT NULL DEFAULT 'USD',
  base_p25 REAL NOT NULL,
  base_p50 REAL NOT NULL,
  base_p75 REAL NOT NULL,
  base_p90 REAL NOT NULL,
  total_comp_p25 REAL NOT NULL,
  total_comp_p50 REAL NOT NULL,
  total_comp_p75 REAL NOT NULL,
  total_comp_p90 REAL NOT NULL,
  equity_pct_median REAL NOT NULL DEFAULT 18.0,
  sample_size INTEGER NOT NULL DEFAULT 25,
  effective_year INTEGER NOT NULL DEFAULT 2026,
  verified INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sal_bench_v2_lookup ON salary_benchmark_datasets_v2(role_family, seniority, location_city);

CREATE TABLE IF NOT EXISTS salary_user_offers_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  seniority TEXT NOT NULL DEFAULT 'senior',
  location_city TEXT NOT NULL DEFAULT 'Remote',
  work_mode TEXT NOT NULL DEFAULT 'remote' CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  currency TEXT NOT NULL DEFAULT 'USD',
  base_salary REAL NOT NULL,
  annual_bonus_target REAL NOT NULL DEFAULT 0,
  sign_on_bonus REAL NOT NULL DEFAULT 0,
  equity_grant_total REAL NOT NULL DEFAULT 0,
  equity_type TEXT NOT NULL DEFAULT 'rsu' CHECK (equity_type IN ('rsu', 'iso', 'nso', 'cash_ltip', 'none')),
  vesting_years INTEGER NOT NULL DEFAULT 4,
  vesting_schedule_json TEXT NOT NULL DEFAULT '[25,25,25,25]',
  cliff_months INTEGER NOT NULL DEFAULT 12,
  annual_refresher_est REAL NOT NULL DEFAULT 0,
  relocation_stipend REAL NOT NULL DEFAULT 0,
  pto_days INTEGER NOT NULL DEFAULT 20,
  offer_status TEXT NOT NULL DEFAULT 'evaluating' CHECK (offer_status IN ('evaluating', 'negotiating', 'accepted', 'declined', 'expired')),
  expiration_date TEXT,
  year1_total_comp REAL NOT NULL DEFAULT 0,
  recurring_total_comp REAL NOT NULL DEFAULT 0,
  four_year_total_value REAL NOT NULL DEFAULT 0,
  cola_adjusted_usd REAL NOT NULL DEFAULT 0,
  market_percentile REAL NOT NULL DEFAULT 50,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sal_offers_v2_user ON salary_user_offers_v2(user_id, offer_status);

CREATE TABLE IF NOT EXISTS salary_equity_scenarios_v2 (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL REFERENCES salary_user_offers_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scenario_name TEXT NOT NULL,
  exit_multiple REAL NOT NULL DEFAULT 1.5,
  annual_dilution_pct REAL NOT NULL DEFAULT 4.0,
  strike_price REAL NOT NULL DEFAULT 0,
  fmv_price REAL NOT NULL DEFAULT 10,
  effective_tax_rate_pct REAL NOT NULL DEFAULT 32.0,
  discount_rate_pct REAL NOT NULL DEFAULT 7.0,
  projected_gross_equity_usd REAL NOT NULL,
  projected_net_equity_usd REAL NOT NULL,
  npv_total_comp_4yr_usd REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS salary_negotiation_playbooks_v2 (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL REFERENCES salary_user_offers_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leverage_score REAL NOT NULL,
  competing_offers_count INTEGER NOT NULL DEFAULT 0,
  target_base_ask REAL NOT NULL,
  target_equity_ask REAL NOT NULL,
  target_sign_on_ask REAL NOT NULL,
  walk_away_floor REAL NOT NULL,
  talking_points_json TEXT NOT NULL DEFAULT '[]',
  email_draft_markdown TEXT NOT NULL,
  outcome_status TEXT NOT NULL DEFAULT 'draft' CHECK (outcome_status IN ('draft', 'sent', 'counter_received', 'closed_won', 'closed_flat')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS salary_location_indices_v2 (
  id TEXT PRIMARY KEY,
  city TEXT NOT NULL UNIQUE,
  country_code TEXT NOT NULL,
  currency TEXT NOT NULL,
  cola_index REAL NOT NULL,
  housing_index REAL NOT NULL,
  effective_tax_pct REAL NOT NULL,
  fx_to_usd REAL NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS salary_skill_premiums_v2 (
  id TEXT PRIMARY KEY,
  skill_code TEXT NOT NULL UNIQUE,
  skill_label TEXT NOT NULL,
  category TEXT NOT NULL,
  premium_pct REAL NOT NULL,
  demand_trend TEXT NOT NULL DEFAULT 'rising' CHECK (demand_trend IN ('surging', 'rising', 'stable', 'cooling')),
  updated_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS v_offer_total_comp_summary_v2 AS
SELECT
  o.id,
  o.user_id,
  o.company_name,
  o.role_title,
  o.seniority,
  o.location_city,
  o.currency,
  o.base_salary,
  o.annual_bonus_target,
  o.sign_on_bonus,
  o.equity_grant_total,
  o.year1_total_comp,
  o.recurring_total_comp,
  o.four_year_total_value,
  o.cola_adjusted_usd,
  o.market_percentile,
  o.offer_status,
  COUNT(p.id) AS negotiation_playbooks_count
FROM salary_user_offers_v2 o
LEFT JOIN salary_negotiation_playbooks_v2 p ON p.offer_id = o.id
GROUP BY o.id;

CREATE VIEW IF NOT EXISTS v_market_band_spread_v2 AS
SELECT
  role_family,
  seniority,
  COUNT(*) AS market_count,
  ROUND(AVG(total_comp_p25), 0) AS avg_p25,
  ROUND(AVG(total_comp_p50), 0) AS avg_p50,
  ROUND(AVG(total_comp_p75), 0) AS avg_p75,
  ROUND(AVG(total_comp_p90), 0) AS avg_p90
FROM salary_benchmark_datasets_v2
GROUP BY role_family, seniority;
