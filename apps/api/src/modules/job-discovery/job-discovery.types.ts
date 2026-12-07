import { z } from 'zod';

export const WorkModeSchema = z.enum(['remote', 'hybrid', 'onsite']);
export type WorkMode = z.infer<typeof WorkModeSchema>;

export const ExperienceLevelSchema = z.enum([
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
]);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const FeedSourceTypeSchema = z.enum([
  'greenhouse',
  'lever',
  'ashby',
  'workday',
  'rss',
  'custom_json',
  'curated_board',
]);
export type FeedSourceType = z.infer<typeof FeedSourceTypeSchema>;

export const FeedStatusSchema = z.enum(['active', 'paused', 'error', 'archived']);
export type FeedStatus = z.infer<typeof FeedStatusSchema>;

export const AlertCadenceSchema = z.enum(['realtime', 'daily', 'weekly', 'muted']);
export type AlertCadence = z.infer<typeof AlertCadenceSchema>;

export const RecommendationTierSchema = z.enum([
  'top_pick',
  'strong_fit',
  'stretch',
  'monitor',
  'skip',
]);
export type RecommendationTier = z.infer<typeof RecommendationTierSchema>;

export const TriageDecisionTypeSchema = z.enum([
  'shortlisted',
  'deep_dive',
  'applied',
  'snoozed',
  'dismissed',
]);
export type TriageDecisionType = z.infer<typeof TriageDecisionTypeSchema>;

export const DismissReasonSchema = z.enum([
  'low_comp',
  'location_mismatch',
  'stack_mismatch',
  'overqualified',
  'underqualified',
  'company_culture',
  'duplicate',
  'expired',
  'other',
]);
export type DismissReason = z.infer<typeof DismissReasonSchema>;

export const DiscoverySearchBodySchema = z.object({
  booleanQuery: z.string().trim().max(600).default(''),
  candidateSkills: z.array(z.string().trim().min(1).max(60)).max(50).default([]),
  targetExperienceLevel: ExperienceLevelSchema.optional(),
  preferredWorkModes: z.array(WorkModeSchema).max(3).default([]),
  preferredLocations: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
  targetMinAnnualUsd: z.number().min(0).max(2_000_000).optional(),
  excludedCompanies: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  maxAgeDays: z.number().int().min(1).max(365).optional(),
  includeDismissed: z.boolean().default(false),
  persistEvaluations: z.boolean().default(true),
  queryId: z.string().trim().max(80).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(25),
});
export type DiscoverySearchBody = z.infer<typeof DiscoverySearchBodySchema>;

export const CreateQueryBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  rawQuery: z.string().trim().min(1).max(600),
  targetLocations: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  workModes: z.array(WorkModeSchema).max(3).default([]),
  experienceLevels: z.array(ExperienceLevelSchema).max(8).default([]),
  minAnnualUsd: z.number().min(0).max(2_000_000).nullable().optional(),
  maxAnnualUsd: z.number().min(0).max(3_000_000).nullable().optional(),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  excludedCompanies: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  alertCadence: AlertCadenceSchema.default('daily'),
  isPinned: z.boolean().default(false),
});
export type CreateQueryBody = z.infer<typeof CreateQueryBodySchema>;

export const UpdateQueryBodySchema = CreateQueryBodySchema.partial();
export type UpdateQueryBody = z.infer<typeof UpdateQueryBodySchema>;

export const CreateFeedBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  sourceType: FeedSourceTypeSchema,
  feedUrl: z.string().trim().url().max(500),
  booleanQuery: z.string().trim().max(500).default(''),
  filters: z.record(z.unknown()).default({}),
  syncIntervalMinutes: z.number().int().min(15).max(10080).default(180),
});
export type CreateFeedBody = z.infer<typeof CreateFeedBodySchema>;

export const UpdateFeedBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  booleanQuery: z.string().trim().max(500).optional(),
  syncIntervalMinutes: z.number().int().min(15).max(10080).optional(),
  status: FeedStatusSchema.optional(),
});
export type UpdateFeedBody = z.infer<typeof UpdateFeedBodySchema>;

export const TriageUpsertBodySchema = z.object({
  jobId: z.string().trim().min(4).max(80),
  decision: TriageDecisionTypeSchema,
  dismissReason: DismissReasonSchema.nullable().optional(),
  priorityRank: z.number().int().min(1).max(5).default(3),
  snoozeUntil: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  notes: z.string().trim().max(2000).default(''),
});
export type TriageUpsertBody = z.infer<typeof TriageUpsertBodySchema>;

export const IdParamSchema = z.object({
  id: z.string().trim().min(4).max(80),
});

export const ListPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  decision: TriageDecisionTypeSchema.optional(),
  tier: RecommendationTierSchema.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

export interface JobRecordRow {
  id: string;
  company_name: string;
  title: string;
  department: string | null;
  location: string;
  work_mode: WorkMode;
  employment_type: string;
  experience_level: ExperienceLevel;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  normalized_annual_min: number | null;
  normalized_annual_max: number | null;
  description: string;
  requirements_json: string;
  skills_json: string;
  benefits_json: string;
  apply_url: string | null;
  source: string;
  status: string;
  published_at: string | null;
  created_at: string;
}

export interface DiscoveryFeedRow {
  id: string;
  user_id: string;
  name: string;
  source_type: FeedSourceType;
  feed_url: string;
  boolean_query: string;
  filters_json: string;
  sync_interval_minutes: number;
  status: FeedStatus;
  last_synced_at: string | null;
  last_error_message: string | null;
  total_ingested: number;
  created_at: string;
  updated_at: string;
}

export interface DiscoveryQueryRow {
  id: string;
  user_id: string;
  name: string;
  raw_query: string;
  parsed_ast_json: string;
  target_locations_json: string;
  work_modes_json: string;
  experience_levels_json: string;
  min_annual_usd: number | null;
  max_annual_usd: number | null;
  required_skills_json: string;
  excluded_companies_json: string;
  alert_cadence: AlertCadence;
  is_pinned: number;
  execution_count: number;
  last_executed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchEvaluationRow {
  id: string;
  user_id: string;
  job_id: string;
  query_id: string | null;
  overall_score: number;
  skill_score: number;
  compensation_score: number;
  location_score: number;
  seniority_score: number;
  freshness_score: number;
  matched_skills_json: string;
  missing_skills_json: string;
  cola_adjusted_min: number | null;
  cola_adjusted_max: number | null;
  recommendation_tier: RecommendationTier;
  explanation_summary: string;
  evaluated_at: string;
}

export interface TriageDecisionRow {
  id: string;
  user_id: string;
  job_id: string;
  decision: TriageDecisionType;
  dismiss_reason: DismissReason | null;
  priority_rank: number;
  snooze_until: string | null;
  tags_json: string;
  notes: string;
  decided_at: string;
  updated_at: string;
}

export interface BooleanAstNode {
  op: 'AND' | 'OR' | 'NOT' | 'TERM' | 'PHRASE' | 'FIELD';
  value?: string;
  field?: string;
  children?: BooleanAstNode[];
}

export interface EvaluatedJobMatch {
  job: {
    id: string;
    companyName: string;
    title: string;
    department: string | null;
    location: string;
    workMode: WorkMode;
    employmentType: string;
    experienceLevel: ExperienceLevel;
    normalizedAnnualMin: number | null;
    normalizedAnnualMax: number | null;
    salaryCurrency: string;
    skills: string[];
    applyUrl: string | null;
    source: string;
    publishedAt: string | null;
  };
  scores: {
    overall: number;
    skill: number;
    compensation: number;
    location: number;
    seniority: number;
    freshness: number;
  };
  matchedSkills: string[];
  missingSkills: string[];
  colaHubLabel: string;
  colaAdjustedMin: number | null;
  colaAdjustedMax: number | null;
  recommendationTier: RecommendationTier;
  triageDecision: TriageDecisionType | null;
  explanationSummary: string;
}

export interface DiscoveryAnalyticsSummary {
  totalEvaluatedJobs: number;
  avgOverallScore: number;
  tierDistribution: Record<RecommendationTier, number>;
  triageFunnel: {
    shortlisted: number;
    deep_dive: number;
    applied: number;
    snoozed: number;
    dismissed: number;
  };
  topMissingSkills: Array<{ skill: string; count: number }>;
  workModeBreakdown: Record<WorkMode, number>;
  compensationBands: {
    minObserved: number | null;
    medianObserved: number | null;
    maxObserved: number | null;
  };
}
