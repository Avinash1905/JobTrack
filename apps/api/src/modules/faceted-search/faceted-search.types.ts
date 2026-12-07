import { z } from 'zod';

export const WorkModeEnum = z.enum(['remote', 'hybrid', 'onsite']);
export const EmploymentTypeEnum = z.enum([
  'full_time',
  'part_time',
  'internship',
  'contract',
  'freelance',
  'apprenticeship',
]);
export const ExperienceLevelEnum = z.enum([
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
]);
export const SearchSortFieldEnum = z.enum([
  'relevance',
  'published_at',
  'salary_max',
  'match_score',
  'company_name',
]);
export const AlertCadenceEnum = z.enum(['instant', 'daily', 'weekly', 'off']);
export const SearchSurfaceEnum = z.enum(['workbench', 'quick_bar', 'alert_cron', 'api_client']);

export const FacetFilterInputSchema = z.object({
  workModes: z.array(WorkModeEnum).max(3).default([]),
  employmentTypes: z.array(EmploymentTypeEnum).max(6).default([]),
  experienceLevels: z.array(ExperienceLevelEnum).max(8).default([]),
  locations: z.array(z.string().trim().min(1).max(80)).max(25).default([]),
  requiredSkills: z.array(z.string().trim().min(1).max(64)).max(30).default([]),
  excludedSkills: z.array(z.string().trim().min(1).max(64)).max(20).default([]),
  companies: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
  excludedCompanies: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
  salaryMinAnnual: z.number().min(0).max(2_000_000).nullable().default(null),
  salaryMaxAnnual: z.number().min(0).max(5_000_000).nullable().default(null),
  salaryCurrency: z.string().length(3).default('USD'),
  postedWithinDays: z.number().int().min(1).max(365).nullable().default(null),
  visaSponsorshipOnly: z.boolean().default(false),
  excludeStaffingAgencies: z.boolean().default(false),
  minMatchScore: z.number().min(0).max(100).nullable().default(null),
  companyStages: z
    .array(z.enum(['seed', 'series_a', 'series_b', 'growth', 'public', 'enterprise']))
    .max(6)
    .default([]),
});
export type FacetFilterInput = z.infer<typeof FacetFilterInputSchema>;

export const ExecuteSearchRequestSchema = z.object({
  presetId: z.string().min(4).max(64).optional(),
  rawQuery: z.string().max(500).default(''),
  facets: FacetFilterInputSchema.default({}),
  sortField: SearchSortFieldEnum.default('relevance'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  includeFacetCounts: z.boolean().default(true),
  applySynonyms: z.boolean().default(true),
  surface: SearchSurfaceEnum.default('workbench'),
});
export type ExecuteSearchRequest = z.infer<typeof ExecuteSearchRequestSchema>;

export const CreatePresetRequestSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(''),
  rawQuery: z.string().trim().max(500).default(''),
  facets: FacetFilterInputSchema.default({}),
  sortField: SearchSortFieldEnum.default('relevance'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
  isPinned: z.boolean().default(false),
  isShared: z.boolean().default(false),
  alertEnabled: z.boolean().default(false),
  alertCadence: AlertCadenceEnum.default('daily'),
  alertThresholdScore: z.number().min(0).max(100).default(70),
});
export type CreatePresetRequest = z.infer<typeof CreatePresetRequestSchema>;

export const UpdatePresetRequestSchema = CreatePresetRequestSchema.partial();
export type UpdatePresetRequest = z.infer<typeof UpdatePresetRequestSchema>;

export const CreateSynonymRuleSchema = z.object({
  canonicalTerm: z.string().trim().min(1).max(80),
  synonymTerm: z.string().trim().min(1).max(80),
  domainGroup: z.enum(['role_title', 'skill', 'location', 'seniority', 'industry']),
  boostWeight: z.number().min(0.1).max(3.0).default(1.0),
  isBidirectional: z.boolean().default(true),
});
export type CreateSynonymRuleInput = z.infer<typeof CreateSynonymRuleSchema>;

export const ListPresetsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  pinnedOnly: z.coerce.boolean().optional(),
  alertEnabledOnly: z.coerce.boolean().optional(),
  search: z.string().max(100).optional(),
});

export const PresetIdParamSchema = z.object({
  presetId: z.string().min(4).max(64),
});

export const SharePresetBodySchema = z.object({
  recipientUserId: z.string().min(4).max(64),
  permissionLevel: z.enum(['view', 'clone', 'edit']).default('view'),
});

export interface SearchFilterPresetRow {
  id: string;
  user_id: string;
  organization_id: string | null;
  name: string;
  description: string;
  raw_query: string;
  facets_json: string;
  sort_field: z.infer<typeof SearchSortFieldEnum>;
  sort_direction: 'asc' | 'desc';
  is_pinned: number;
  is_shared: number;
  alert_enabled: number;
  alert_cadence: z.infer<typeof AlertCadenceEnum>;
  alert_threshold_score: number;
  execution_count: number;
  last_result_count: number;
  last_executed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SearchFilterPresetDto {
  id: string;
  userId: string;
  organizationId: string | null;
  name: string;
  description: string;
  rawQuery: string;
  facets: FacetFilterInput;
  sortField: z.infer<typeof SearchSortFieldEnum>;
  sortDirection: 'asc' | 'desc';
  isPinned: boolean;
  isShared: boolean;
  alertEnabled: boolean;
  alertCadence: z.infer<typeof AlertCadenceEnum>;
  alertThresholdScore: number;
  executionCount: number;
  lastResultCount: number;
  lastExecutedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SearchSynonymRuleRow {
  id: string;
  canonical_term: string;
  synonym_term: string;
  domain_group: 'role_title' | 'skill' | 'location' | 'seniority' | 'industry';
  boost_weight: number;
  is_bidirectional: number;
  created_by_user_id: string | null;
  created_at: string;
}

export interface JobSearchCandidateRow {
  id: string;
  company_name: string;
  title: string;
  location: string;
  work_mode: 'remote' | 'hybrid' | 'onsite';
  employment_type: z.infer<typeof EmploymentTypeEnum>;
  experience_level: z.infer<typeof ExperienceLevelEnum>;
  normalized_annual_min: number | null;
  normalized_annual_max: number | null;
  salary_currency: string;
  description: string;
  skills_json: string;
  requirements_json: string;
  source: string;
  status: string;
  published_at: string | null;
  created_at: string;
}

export interface ParsedFieldDirective {
  field: string;
  operator: 'eq' | 'gte' | 'lte' | 'ne';
  value: string;
  negated: boolean;
}

export interface ParsedSearchQuery {
  rawQuery: string;
  positiveTerms: string[];
  exactPhrases: string[];
  excludedTerms: string[];
  orGroups: string[][];
  directives: ParsedFieldDirective[];
  expandedTerms: string[];
}

export interface RankedSearchHit {
  jobId: string;
  title: string;
  companyName: string;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  employmentType: string;
  experienceLevel: string;
  salaryMinAnnual: number | null;
  salaryMaxAnnual: number | null;
  salaryCurrency: string;
  skills: string[];
  publishedAt: string | null;
  relevanceScore: number;
  matchedTerms: string[];
  matchedFacets: string[];
  explanation: string[];
}

export interface FacetBucketCount {
  value: string;
  label: string;
  count: number;
  percentage: number;
}

export interface SearchFacetDistribution {
  workMode: FacetBucketCount[];
  employmentType: FacetBucketCount[];
  experienceLevel: FacetBucketCount[];
  salaryBand: FacetBucketCount[];
  topSkills: FacetBucketCount[];
  topCompanies: FacetBucketCount[];
  freshness: FacetBucketCount[];
}

export interface SearchRelaxationSuggestion {
  facetKey: string;
  actionLabel: string;
  projectedHitCount: number;
  reason: string;
}

export interface SearchAnalyticsOverview {
  totalPresets: number;
  pinnedPresets: number;
  alertEnabledPresets: number;
  totalExecutions: number;
  zeroResultExecutions: number;
  zeroResultRatePct: number;
  avgLatencyMs: number;
  avgResultsPerSearch: number;
  topZeroResultQueries: Array<{ rawQuery: string; failureCount: number; lastFailedAt: string }>;
  surfaceBreakdown: Array<{ surface: string; runs: number; avgResults: number }>;
}
