-- Company Reviews V2: Multi-dimensional company & interview reviews, helpfulness votes,
-- employer replies, moderation queue, sentiment tags, and Bayesian aggregate views.

CREATE TABLE IF NOT EXISTS company_review_profiles_v2 (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  headquarters TEXT NOT NULL,
  size_band TEXT NOT NULL CHECK (size_band IN ('1-50', '51-200', '201-1000', '1001-5000', '5000+')),
  funding_stage TEXT NOT NULL DEFAULT 'public' CHECK (funding_stage IN ('seed', 'series_a', 'series_b', 'growth', 'public', 'bootstrapped')),
  remote_policy TEXT NOT NULL DEFAULT 'hybrid' CHECK (remote_policy IN ('remote_first', 'hybrid', 'onsite', 'flexible')),
  website_url TEXT,
  claimed_by_employer INTEGER NOT NULL DEFAULT 0 CHECK (claimed_by_employer IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_company_review_profiles_v2_industry ON company_review_profiles_v2(industry, size_band);
CREATE INDEX IF NOT EXISTS idx_company_review_profiles_v2_name ON company_review_profiles_v2(name);

CREATE TABLE IF NOT EXISTS company_reviews_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company_review_profiles_v2(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  review_type TEXT NOT NULL DEFAULT 'employee' CHECK (review_type IN ('employee', 'former_employee', 'intern', 'contractor', 'interview_candidate')),
  employment_status TEXT NOT NULL DEFAULT 'verified_current' CHECK (employment_status IN ('verified_current', 'verified_former', 'unverified', 'candidate')),
  role_title TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Engineering',
  location TEXT NOT NULL DEFAULT 'Remote',
  work_mode TEXT NOT NULL DEFAULT 'hybrid' CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  tenure_months INTEGER NOT NULL DEFAULT 12 CHECK (tenure_months >= 0 AND tenure_months <= 600),
  overall_rating REAL NOT NULL CHECK (overall_rating >= 1.0 AND overall_rating <= 5.0),
  culture_rating REAL NOT NULL CHECK (culture_rating >= 1.0 AND culture_rating <= 5.0),
  compensation_rating REAL NOT NULL CHECK (compensation_rating >= 1.0 AND compensation_rating <= 5.0),
  work_life_rating REAL NOT NULL CHECK (work_life_rating >= 1.0 AND work_life_rating <= 5.0),
  management_rating REAL NOT NULL CHECK (management_rating >= 1.0 AND management_rating <= 5.0),
  career_growth_rating REAL NOT NULL CHECK (career_growth_rating >= 1.0 AND career_growth_rating <= 5.0),
  dei_rating REAL NOT NULL CHECK (dei_rating >= 1.0 AND dei_rating <= 5.0),
  recommend_to_friend INTEGER NOT NULL DEFAULT 1 CHECK (recommend_to_friend IN (0, 1)),
  ceo_approval INTEGER NOT NULL DEFAULT 1 CHECK (ceo_approval IN (-1, 0, 1)),
  business_outlook TEXT NOT NULL DEFAULT 'positive' CHECK (business_outlook IN ('positive', 'neutral', 'negative')),
  headline TEXT NOT NULL,
  pros_text TEXT NOT NULL,
  cons_text TEXT NOT NULL,
  advice_to_management TEXT NOT NULL DEFAULT '',
  base_salary_usd INTEGER CHECK (base_salary_usd IS NULL OR base_salary_usd >= 0),
  total_comp_usd INTEGER CHECK (total_comp_usd IS NULL OR total_comp_usd >= 0),
  sentiment_score REAL NOT NULL DEFAULT 0.0,
  sentiment_topics_json TEXT NOT NULL DEFAULT '[]',
  helpful_count INTEGER NOT NULL DEFAULT 0,
  not_helpful_count INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('pending', 'published', 'flagged', 'removed')),
  authenticity_score REAL NOT NULL DEFAULT 0.85,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_company_reviews_v2_company_status ON company_reviews_v2(company_id, moderation_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_reviews_v2_author ON company_reviews_v2(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_reviews_v2_rating ON company_reviews_v2(company_id, overall_rating DESC);

CREATE TABLE IF NOT EXISTS company_interview_reviews_v2 (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company_review_profiles_v2(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL,
  level_band TEXT NOT NULL DEFAULT 'mid' CHECK (level_band IN ('intern', 'entry', 'mid', 'senior', 'staff', 'principal', 'executive')),
  application_source TEXT NOT NULL DEFAULT 'company_site' CHECK (application_source IN ('company_site', 'referral', 'recruiter', 'linkedin', 'job_board', 'campus')),
  interview_outcome TEXT NOT NULL CHECK (interview_outcome IN ('offer_accepted', 'offer_declined', 'rejected', 'withdrew', 'pending')),
  experience_sentiment TEXT NOT NULL CHECK (experience_sentiment IN ('positive', 'neutral', 'negative')),
  difficulty_score REAL NOT NULL CHECK (difficulty_score >= 1.0 AND difficulty_score <= 5.0),
  rounds_count INTEGER NOT NULL DEFAULT 4 CHECK (rounds_count BETWEEN 1 AND 15),
  process_days INTEGER NOT NULL DEFAULT 21 CHECK (process_days BETWEEN 1 AND 365),
  stages_json TEXT NOT NULL DEFAULT '[]',
  sample_questions_json TEXT NOT NULL DEFAULT '[]',
  prep_notes TEXT NOT NULL DEFAULT '',
  helpful_count INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('pending', 'published', 'flagged', 'removed')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_interview_reviews_v2_company ON company_interview_reviews_v2(company_id, moderation_status, created_at DESC);

CREATE TABLE IF NOT EXISTS company_review_votes_v2 (
  review_id TEXT NOT NULL REFERENCES company_reviews_v2(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('helpful', 'not_helpful')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS company_review_flags_v2 (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES company_reviews_v2(id) ON DELETE CASCADE,
  reporter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason_code TEXT NOT NULL CHECK (reason_code IN ('spam', 'pii_exposure', 'profanity', 'defamation', 'conflict_of_interest', 'brigading')),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed_dismissed', 'reviewed_actioned')),
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_review_flags_v2_status ON company_review_flags_v2(status, created_at DESC);

CREATE TABLE IF NOT EXISTS company_employer_responses_v2 (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL UNIQUE REFERENCES company_reviews_v2(id) ON DELETE CASCADE,
  company_id TEXT NOT NULL REFERENCES company_review_profiles_v2(id) ON DELETE CASCADE,
  responder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  responder_title TEXT NOT NULL,
  response_body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_watchlist_v2 (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id TEXT NOT NULL REFERENCES company_review_profiles_v2(id) ON DELETE CASCADE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, company_id)
);

CREATE VIEW IF NOT EXISTS v_company_review_aggregates_v2 AS
SELECT
  c.id AS company_id,
  c.slug,
  c.name,
  c.industry,
  c.size_band,
  c.remote_policy,
  COUNT(r.id) AS review_count,
  ROUND(AVG(r.overall_rating), 2) AS avg_overall,
  ROUND(AVG(r.culture_rating), 2) AS avg_culture,
  ROUND(AVG(r.compensation_rating), 2) AS avg_compensation,
  ROUND(AVG(r.work_life_rating), 2) AS avg_work_life,
  ROUND(AVG(r.management_rating), 2) AS avg_management,
  ROUND(AVG(r.career_growth_rating), 2) AS avg_career_growth,
  ROUND(AVG(r.dei_rating), 2) AS avg_dei,
  ROUND(AVG(r.recommend_to_friend) * 100.0, 1) AS recommend_pct,
  ROUND(AVG(r.sentiment_score), 3) AS avg_sentiment,
  ROUND(AVG(r.total_comp_usd), 0) AS avg_total_comp_usd,
  MAX(r.created_at) AS latest_review_at
FROM company_review_profiles_v2 c
LEFT JOIN company_reviews_v2 r
  ON r.company_id = c.id AND r.moderation_status = 'published'
GROUP BY c.id;

CREATE VIEW IF NOT EXISTS v_company_interview_benchmarks_v2 AS
SELECT
  c.id AS company_id,
  c.name AS company_name,
  COUNT(ir.id) AS interview_review_count,
  ROUND(AVG(ir.difficulty_score), 2) AS avg_difficulty,
  ROUND(AVG(ir.rounds_count), 1) AS avg_rounds,
  ROUND(AVG(ir.process_days), 1) AS avg_process_days,
  ROUND(SUM(CASE WHEN ir.experience_sentiment = 'positive' THEN 1.0 ELSE 0.0 END) * 100.0 / MAX(COUNT(ir.id), 1), 1) AS positive_experience_pct,
  ROUND(SUM(CASE WHEN ir.interview_outcome IN ('offer_accepted', 'offer_declined') THEN 1.0 ELSE 0.0 END) * 100.0 / MAX(COUNT(ir.id), 1), 1) AS offer_rate_pct
FROM company_review_profiles_v2 c
LEFT JOIN company_interview_reviews_v2 ir
  ON ir.company_id = c.id AND ir.moderation_status = 'published'
GROUP BY c.id;

CREATE TRIGGER IF NOT EXISTS trg_review_vote_insert_v2
AFTER INSERT ON company_review_votes_v2
FOR EACH ROW
BEGIN
  UPDATE company_reviews_v2
  SET
    helpful_count = helpful_count + CASE WHEN NEW.vote_type = 'helpful' THEN 1 ELSE 0 END,
    not_helpful_count = not_helpful_count + CASE WHEN NEW.vote_type = 'not_helpful' THEN 1 ELSE 0 END
  WHERE id = NEW.review_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_review_vote_delete_v2
AFTER DELETE ON company_review_votes_v2
FOR EACH ROW
BEGIN
  UPDATE company_reviews_v2
  SET
    helpful_count = MAX(0, helpful_count - CASE WHEN OLD.vote_type = 'helpful' THEN 1 ELSE 0 END),
    not_helpful_count = MAX(0, not_helpful_count - CASE WHEN OLD.vote_type = 'not_helpful' THEN 1 ELSE 0 END)
  WHERE id = OLD.review_id;
END;
