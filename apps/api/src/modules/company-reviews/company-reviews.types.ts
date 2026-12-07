import { z } from 'zod';

export const REVIEW_TYPES = [
  'employee',
  'former_employee',
  'intern',
  'contractor',
  'interview_candidate',
] as const;
export const EMPLOYMENT_STATUSES = [
  'verified_current',
  'verified_former',
  'unverified',
  'candidate',
] as const;
export const COMPANY_SIZE_BANDS = ['1-50', '51-200', '201-1000', '1001-5000', '5000+'] as const;
export const FUNDING_STAGES = ['seed', 'series_a', 'series_b', 'growth', 'public', 'bootstrapped'] as const;
export const REMOTE_POLICIES = ['remote_first', 'hybrid', 'onsite', 'flexible'] as const;
export const MODERATION_STATUSES = ['pending', 'published', 'flagged', 'removed'] as const;
export const FLAG_REASONS = [
  'spam',
  'pii_exposure',
  'profanity',
  'defamation',
  'conflict_of_interest',
  'brigading',
] as const;

export const createCompanyProfileSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(120).optional(),
  industry: z.string().min(2).max(80),
  headquarters: z.string().min(2).max(120),
  sizeBand: z.enum(COMPANY_SIZE_BANDS),
  fundingStage: z.enum(FUNDING_STAGES).default('public'),
  remotePolicy: z.enum(REMOTE_POLICIES).default('hybrid'),
  websiteUrl: z.string().url().optional(),
});
export type CreateCompanyProfileBody = z.infer<typeof createCompanyProfileSchema>;

export const createReviewSchema = z.object({
  companyId: z.string().min(4).max(64),
  reviewType: z.enum(REVIEW_TYPES).default('employee'),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).default('verified_current'),
  roleTitle: z.string().min(2).max(120),
  department: z.string().min(2).max(80).default('Engineering'),
  location: z.string().min(2).max(100).default('Remote'),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).default('hybrid'),
  tenureMonths: z.number().int().min(0).max(600).default(12),
  cultureRating: z.number().min(1).max(5),
  compensationRating: z.number().min(1).max(5),
  workLifeRating: z.number().min(1).max(5),
  managementRating: z.number().min(1).max(5),
  careerGrowthRating: z.number().min(1).max(5),
  deiRating: z.number().min(1).max(5).default(4),
  recommendToFriend: z.boolean().default(true),
  ceoApproval: z.union([z.literal(-1), z.literal(0), z.literal(1)]).default(1),
  businessOutlook: z.enum(['positive', 'neutral', 'negative']).default('positive'),
  headline: z.string().min(6).max(160),
  prosText: z.string().min(20).max(4000),
  consText: z.string().min(20).max(4000),
  adviceToManagement: z.string().max(2000).default(''),
  baseSalaryUsd: z.number().int().min(0).max(2_000_000).nullable().optional(),
  totalCompUsd: z.number().int().min(0).max(5_000_000).nullable().optional(),
});
export type CreateReviewBody = z.infer<typeof createReviewSchema>;

export const updateReviewSchema = z.object({
  headline: z.string().min(6).max(160).optional(),
  prosText: z.string().min(20).max(4000).optional(),
  consText: z.string().min(20).max(4000).optional(),
  adviceToManagement: z.string().max(2000).optional(),
  cultureRating: z.number().min(1).max(5).optional(),
  compensationRating: z.number().min(1).max(5).optional(),
  workLifeRating: z.number().min(1).max(5).optional(),
  managementRating: z.number().min(1).max(5).optional(),
  careerGrowthRating: z.number().min(1).max(5).optional(),
  deiRating: z.number().min(1).max(5).optional(),
});
export type UpdateReviewBody = z.infer<typeof updateReviewSchema>;

export const createInterviewReviewSchema = z.object({
  companyId: z.string().min(4).max(64),
  roleTitle: z.string().min(2).max(120),
  levelBand: z.enum(['intern', 'entry', 'mid', 'senior', 'staff', 'principal', 'executive']).default('mid'),
  applicationSource: z
    .enum(['company_site', 'referral', 'recruiter', 'linkedin', 'job_board', 'campus'])
    .default('company_site'),
  interviewOutcome: z.enum(['offer_accepted', 'offer_declined', 'rejected', 'withdrew', 'pending']),
  experienceSentiment: z.enum(['positive', 'neutral', 'negative']),
  difficultyScore: z.number().min(1).max(5),
  roundsCount: z.number().int().min(1).max(15).default(4),
  processDays: z.number().int().min(1).max(365).default(21),
  stages: z.array(z.string().min(2).max(80)).max(12).default([]),
  sampleQuestions: z.array(z.string().min(4).max(300)).max(10).default([]),
  prepNotes: z.string().max(2000).default(''),
});
export type CreateInterviewReviewBody = z.infer<typeof createInterviewReviewSchema>;

export const listReviewsQuerySchema = z.object({
  companyId: z.string().optional(),
  department: z.string().optional(),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  minRating: z.coerce.number().min(1).max(5).optional(),
  sortBy: z.enum(['recent', 'highest_rated', 'most_helpful', 'lowest_rated']).default('recent'),
  search: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListReviewsQuery = z.infer<typeof listReviewsQuerySchema>;

export const voteReviewSchema = z.object({
  voteType: z.enum(['helpful', 'not_helpful']),
});
export type VoteReviewBody = z.infer<typeof voteReviewSchema>;

export const flagReviewSchema = z.object({
  reasonCode: z.enum(FLAG_REASONS),
  details: z.string().max(1000).default(''),
});
export type FlagReviewBody = z.infer<typeof flagReviewSchema>;

export const employerResponseSchema = z.object({
  responderTitle: z.string().min(2).max(100),
  responseBody: z.string().min(10).max(2500),
});
export type EmployerResponseBody = z.infer<typeof employerResponseSchema>;

export const moderateReviewSchema = z.object({
  status: z.enum(MODERATION_STATUSES),
  flagId: z.string().optional(),
});
export type ModerateReviewBody = z.infer<typeof moderateReviewSchema>;

export const compareCompaniesSchema = z.object({
  companyIds: z.array(z.string().min(4).max(64)).min(2).max(6),
  weights: z
    .object({
      culture: z.number().min(0).max(10).default(2),
      compensation: z.number().min(0).max(10).default(2),
      workLife: z.number().min(0).max(10).default(2),
      management: z.number().min(0).max(10).default(1.5),
      careerGrowth: z.number().min(0).max(10).default(1.5),
      dei: z.number().min(0).max(10).default(1),
    })
    .optional(),
});
export type CompareCompaniesBody = z.infer<typeof compareCompaniesSchema>;

export const companyIdParamSchema = z.object({ companyId: z.string().min(4).max(64) });
export const reviewIdParamSchema = z.object({ reviewId: z.string().min(4).max(64) });

export interface CompanyProfileRow {
  id: string;
  slug: string;
  name: string;
  industry: string;
  headquarters: string;
  size_band: string;
  funding_stage: string;
  remote_policy: string;
  website_url: string | null;
  claimed_by_employer: number;
  created_at: string;
  updated_at: string;
}

export interface CompanyReviewRow {
  id: string;
  company_id: string;
  author_user_id: string;
  review_type: string;
  employment_status: string;
  role_title: string;
  department: string;
  location: string;
  work_mode: string;
  tenure_months: number;
  overall_rating: number;
  culture_rating: number;
  compensation_rating: number;
  work_life_rating: number;
  management_rating: number;
  career_growth_rating: number;
  dei_rating: number;
  recommend_to_friend: number;
  ceo_approval: number;
  business_outlook: string;
  headline: string;
  pros_text: string;
  cons_text: string;
  advice_to_management: string;
  base_salary_usd: number | null;
  total_comp_usd: number | null;
  sentiment_score: number;
  sentiment_topics_json: string;
  helpful_count: number;
  not_helpful_count: number;
  moderation_status: string;
  authenticity_score: number;
  created_at: string;
  updated_at: string;
}

export interface InterviewReviewRow {
  id: string;
  company_id: string;
  author_user_id: string;
  role_title: string;
  level_band: string;
  application_source: string;
  interview_outcome: string;
  experience_sentiment: string;
  difficulty_score: number;
  rounds_count: number;
  process_days: number;
  stages_json: string;
  sample_questions_json: string;
  prep_notes: string;
  helpful_count: number;
  moderation_status: string;
  created_at: string;
}

export interface EmployerResponseRow {
  id: string;
  review_id: string;
  company_id: string;
  responder_user_id: string;
  responder_title: string;
  response_body: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyReviewDto {
  id: string;
  companyId: string;
  reviewType: string;
  employmentStatus: string;
  roleTitle: string;
  department: string;
  location: string;
  workMode: string;
  tenureMonths: number;
  overallRating: number;
  dimensions: {
    culture: number;
    compensation: number;
    workLife: number;
    management: number;
    careerGrowth: number;
    dei: number;
  };
  recommendToFriend: boolean;
  ceoApproval: number;
  businessOutlook: string;
  headline: string;
  prosText: string;
  consText: string;
  adviceToManagement: string;
  baseSalaryUsd: number | null;
  totalCompUsd: number | null;
  sentimentScore: number;
  sentimentTopics: string[];
  helpfulCount: number;
  notHelpfulCount: number;
  moderationStatus: string;
  authenticityScore: number;
  createdAt: string;
  updatedAt: string;
}
