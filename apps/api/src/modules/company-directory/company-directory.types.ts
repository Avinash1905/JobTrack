import { z } from 'zod';

export const FUNDING_STAGES = [
  'bootstrapped',
  'seed',
  'series_a',
  'series_b',
  'series_c',
  'late_growth',
  'public',
  'nonprofit',
] as const;

export const HEADCOUNT_BANDS = ['1-50', '51-200', '201-1000', '1001-5000', '5000+'] as const;
export const REMOTE_POLICIES = ['remote_first', 'hybrid', 'onsite'] as const;
export const PRIORITY_TIERS = ['tier_1', 'tier_2', 'tier_3', 'archived'] as const;
export const RELATIONSHIP_TYPES = [
  'recruiter',
  'hiring_manager',
  'engineer_peer',
  'alumni',
  'executive',
  'referral_champion',
] as const;
export const OUTREACH_STATUSES = [
  'identified',
  'contacted',
  'replied',
  'coffee_chat_done',
  'referral_submitted',
  'dormant',
] as const;
export const INTERVIEW_ROUND_FORMATS = [
  'recruiter_screen',
  'take_home',
  'live_coding',
  'system_design',
  'architecture_deep_dive',
  'behavioral',
  'executive_chat',
] as const;

export const CreateCompanyProfileInputSchema = z.object({
  name: z.string().min(2).max(140),
  domain: z.string().max(140).default(''),
  industry: z.string().min(2).max(100).default('Software & Cloud'),
  fundingStage: z.enum(FUNDING_STAGES).default('series_c'),
  headcountBand: z.enum(HEADCOUNT_BANDS).default('201-1000'),
  headquarters: z.string().max(120).default('San Francisco, CA'),
  remotePolicy: z.enum(REMOTE_POLICIES).default('hybrid'),
  priorityTier: z.enum(PRIORITY_TIERS).default('tier_2'),
  isWatchlisted: z.boolean().default(true),
  techStack: z.array(z.string().max(50)).max(30).default([]),
  engineeringBlogUrl: z.string().url().optional(),
  careersUrl: z.string().url().optional(),
  glassdoorScore: z.number().min(1).max(5).default(4.1),
  compensationPercentile: z.number().int().min(1).max(99).default(70),
  stabilityScore: z.number().int().min(1).max(100).default(82),
});

export const UpdateCompanyProfileInputSchema = z.object({
  industry: z.string().min(2).max(100).optional(),
  fundingStage: z.enum(FUNDING_STAGES).optional(),
  remotePolicy: z.enum(REMOTE_POLICIES).optional(),
  priorityTier: z.enum(PRIORITY_TIERS).optional(),
  isWatchlisted: z.boolean().optional(),
  techStack: z.array(z.string().max(50)).max(30).optional(),
  glassdoorScore: z.number().min(1).max(5).optional(),
  compensationPercentile: z.number().int().min(1).max(99).optional(),
  stabilityScore: z.number().int().min(1).max(100).optional(),
});

export const UpsertDossierInputSchema = z.object({
  missionSummary: z.string().max(4000).default(''),
  businessModel: z.string().max(4000).default(''),
  competitiveMoat: z.string().max(4000).default(''),
  fundingRunwayMonths: z.number().int().min(1).max(240).optional(),
  keyProducts: z.array(z.string().max(120)).max(20).default([]),
  competitors: z.array(z.string().max(120)).max(20).default([]),
  targetTeams: z.array(z.string().max(120)).max(20).default([]),
  recentSignals: z.array(z.string().max(240)).max(20).default([]),
  whyThisCompanyPitch: z.string().max(4000).default(''),
});

export const AddCultureReviewInputSchema = z.object({
  roleContext: z.string().min(2).max(100).default('Software Engineer'),
  engineeringAutonomy: z.number().int().min(1).max(5),
  workLifeBalance: z.number().int().min(1).max(5),
  compFairness: z.number().int().min(1).max(5),
  mentorshipQuality: z.number().int().min(1).max(5),
  promotionClarity: z.number().int().min(1).max(5),
  interviewDifficulty: z.enum(['easy', 'medium', 'hard', 'very_hard']).default('medium'),
  interviewExperienceScore: z.number().int().min(1).max(5).default(4),
  pros: z.string().max(2000).default(''),
  cons: z.string().max(2000).default(''),
});

export const AddInterviewIntelInputSchema = z.object({
  roleFamily: z.string().min(2).max(100),
  roundName: z.string().min(2).max(120),
  roundFormat: z.enum(INTERVIEW_ROUND_FORMATS),
  durationMinutes: z.number().int().min(15).max(240).default(45),
  topics: z.array(z.string().max(100)).max(20).default([]),
  sampleQuestions: z.array(z.string().max(400)).max(15).default([]),
  difficultyRating: z.number().int().min(1).max(5).default(3),
  passRateEstimate: z.number().min(0.05).max(1).default(0.45),
  notes: z.string().max(3000).default(''),
});

export const UpsertContactInputSchema = z.object({
  fullName: z.string().min(2).max(120),
  title: z.string().min(2).max(120),
  department: z.string().max(100).default('Engineering'),
  relationshipType: z.enum(RELATIONSHIP_TYPES).default('recruiter'),
  warmthScore: z.number().int().min(0).max(100).default(60),
  linkedinUrl: z.string().url().optional(),
  email: z.string().email().optional(),
  outreachStatus: z.enum(OUTREACH_STATUSES).default('identified'),
  nextFollowUpDays: z.number().int().min(1).max(120).optional(),
  notes: z.string().max(3000).default(''),
});

export const ListCompaniesQuerySchema = z.object({
  tier: z.enum(PRIORITY_TIERS).optional(),
  industry: z.string().optional(),
  remotePolicy: z.enum(REMOTE_POLICIES).optional(),
  watchlistedOnly: z.coerce.boolean().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const CompareCompaniesInputSchema = z.object({
  companyIds: z.array(z.string().min(4)).min(2).max(8),
  candidateSkills: z.array(z.string()).default([]),
  preferredRemotePolicy: z.enum(REMOTE_POLICIES).default('hybrid'),
});

export interface CompanyProfileRow {
  id: string;
  user_id: string;
  organization_id: string | null;
  name: string;
  slug: string;
  domain: string;
  industry: string;
  funding_stage: (typeof FUNDING_STAGES)[number];
  headcount_band: (typeof HEADCOUNT_BANDS)[number];
  headquarters: string;
  remote_policy: (typeof REMOTE_POLICIES)[number];
  priority_tier: (typeof PRIORITY_TIERS)[number];
  is_watchlisted: number;
  tech_stack_json: string;
  engineering_blog_url: string | null;
  careers_url: string | null;
  glassdoor_score: number;
  compensation_percentile: number;
  stability_score: number;
  research_completeness_pct: number;
  created_at: string;
  updated_at: string;
}

export interface CompanyDossierRow {
  id: string;
  company_id: string;
  user_id: string;
  mission_summary: string;
  business_model: string;
  competitive_moat: string;
  funding_runway_months: number | null;
  key_products_json: string;
  competitors_json: string;
  target_teams_json: string;
  recent_signals_json: string;
  why_this_company_pitch: string;
  updated_at: string;
}

export interface CompanyCultureReviewRow {
  id: string;
  company_id: string;
  user_id: string;
  role_context: string;
  engineering_autonomy: number;
  work_life_balance: number;
  comp_fairness: number;
  mentorship_quality: number;
  promotion_clarity: number;
  interview_difficulty: 'easy' | 'medium' | 'hard' | 'very_hard';
  interview_experience_score: number;
  pros: string;
  cons: string;
  created_at: string;
}

export interface CompanyInterviewIntelRow {
  id: string;
  company_id: string;
  user_id: string;
  role_family: string;
  round_name: string;
  round_format: (typeof INTERVIEW_ROUND_FORMATS)[number];
  duration_minutes: number;
  topics_json: string;
  sample_questions_json: string;
  difficulty_rating: number;
  pass_rate_estimate: number;
  notes: string;
  created_at: string;
}

export interface CompanyContactRow {
  id: string;
  company_id: string;
  user_id: string;
  full_name: string;
  title: string;
  department: string;
  relationship_type: (typeof RELATIONSHIP_TYPES)[number];
  warmth_score: number;
  linkedin_url: string | null;
  email: string | null;
  outreach_status: (typeof OUTREACH_STATUSES)[number];
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyWatchlistAlertRow {
  id: string;
  company_id: string;
  user_id: string;
  alert_type: 'new_role_spike' | 'funding_round' | 'leadership_change' | 'layoff_signal' | 'follow_up_due';
  headline: string;
  importance: 'low' | 'medium' | 'high';
  is_read: number;
  detected_at: string;
}
