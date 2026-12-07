export type AlertFrequency = 'instant' | 'hourly' | 'daily' | 'weekly' | 'paused';

export type AlertFeedbackSignal =
  | 'thumbs_up'
  | 'thumbs_down'
  | 'applied'
  | 'wrong_level'
  | 'wrong_stack'
  | 'salary_too_low'
  | 'duplicate';

export interface JobAlertRuleRow {
  id: string;
  user_id: string;
  name: string;
  boolean_query: string;
  parsed_ast_json: string;
  required_skills_json: string;
  excluded_keywords_json: string;
  work_modes_json: string;
  experience_levels_json: string;
  min_salary_annual: number;
  salary_currency: string;
  locations_json: string;
  min_match_score: number;
  frequency: AlertFrequency;
  channels_json: string;
  max_results_per_batch: number;
  dedupe_window_hours: number;
  precision_score: number;
  total_matches_found: number;
  last_evaluated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobAlertWatchlistRow {
  id: string;
  user_id: string;
  list_type: 'company_boost' | 'company_block' | 'keyword_boost' | 'keyword_block';
  target_value: string;
  score_delta: number;
  reason: string;
  created_at: string;
}

export interface JobAlertMatchRow {
  id: string;
  rule_id: string;
  user_id: string;
  job_id: string | null;
  job_fingerprint: string;
  company_name: string;
  job_title: string;
  location: string;
  work_mode: string;
  normalized_salary_max: number | null;
  match_score: number;
  score_breakdown_json: string;
  matched_terms_json: string;
  status: 'new' | 'delivered' | 'clicked' | 'saved' | 'applied' | 'dismissed';
  batch_id: string | null;
  matched_at: string;
  interacted_at: string | null;
}

export interface JobAlertBatchRow {
  id: string;
  rule_id: string;
  user_id: string;
  frequency: string;
  matches_included: number;
  duplicates_suppressed: number;
  avg_match_score: number;
  channels_json: string;
  dispatched_at: string;
}

export interface JobCandidateRecord {
  id: string;
  fingerprint: string;
  companyName: string;
  title: string;
  location: string;
  workMode: string;
  experienceLevel: string;
  normalizedAnnualMax: number | null;
  description: string;
  skills: string[];
  publishedAt: string | null;
}

export interface ScoredAlertMatch {
  job: JobCandidateRecord;
  matchScore: number;
  matchedTerms: string[];
  breakdown: {
    booleanMatch: boolean;
    skillOverlapScore: number;
    salaryFitScore: number;
    workModeFitScore: number;
    watchlistDelta: number;
    recencyBonus: number;
  };
  suppressedReason: string | null;
}

export interface DryRunEvaluationReport {
  ruleId: string;
  ruleName: string;
  candidatesScanned: number;
  qualifiedCount: number;
  duplicatesSuppressed: number;
  matches: ScoredAlertMatch[];
}
