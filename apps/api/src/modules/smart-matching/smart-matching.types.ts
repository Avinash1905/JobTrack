import { z } from 'zod';

export const SENIORITY_LEVELS = [
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
] as const;

export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number];

export const WORK_MODES = ['remote', 'hybrid', 'onsite'] as const;

export const RECOMMENDATION_BANDS = [
  'strong_apply',
  'tailor_and_apply',
  'stretch_role',
  'low_fit',
] as const;

export type RecommendationBand = (typeof RECOMMENDATION_BANDS)[number];

export const FEEDBACK_SIGNALS = [
  'saved',
  'applied',
  'interview_invited',
  'dismissed',
] as const;

export const CreateMatchProfileInputSchema = z.object({
  profileLabel: z.string().min(2).max(120),
  targetTitles: z.array(z.string().max(100)).max(15).default([]),
  mustHaveSkills: z.array(z.string().max(60)).min(1).max(40),
  niceToHaveSkills: z.array(z.string().max(60)).max(40).default([]),
  preferredWorkModes: z.array(z.enum(WORK_MODES)).min(1).default(['remote', 'hybrid']),
  targetLocations: z.array(z.string().max(80)).max(20).default([]),
  minBaseSalary: z.number().min(0).default(140000),
  currency: z.string().min(3).max(8).default('USD'),
  experienceYears: z.number().min(0).max(50).default(4),
  targetLevel: z.enum(SENIORITY_LEVELS).default('senior'),
  resumeSummaryText: z.string().min(10).max(20000),
  weightSkills: z.number().min(0.05).max(0.8).default(0.40),
  weightText: z.number().min(0.05).max(0.8).default(0.25),
  weightSalary: z.number().min(0).max(0.6).default(0.15),
  weightLocation: z.number().min(0).max(0.6).default(0.10),
  weightLevel: z.number().min(0).max(0.6).default(0.10),
});

export const JobSpecInputSchema = z.object({
  jobId: z.string().optional(),
  companyName: z.string().min(1).max(140),
  jobTitle: z.string().min(2).max(160),
  location: z.string().max(120).default('Remote'),
  workMode: z.enum(WORK_MODES).default('remote'),
  experienceLevel: z.enum(SENIORITY_LEVELS).default('senior'),
  salaryMin: z.number().min(0).nullable().default(null),
  salaryMax: z.number().min(0).nullable().default(null),
  requiredSkills: z.array(z.string().max(60)).default([]),
  niceToHaveSkills: z.array(z.string().max(60)).default([]),
  description: z.string().min(10).max(30000),
});

export const ScoreBatchJobsInputSchema = z.object({
  profileId: z.string().min(4),
  jobs: z.array(JobSpecInputSchema).min(1).max(50),
  persistRuns: z.boolean().default(true),
});

export const RecordMatchFeedbackInputSchema = z.object({
  evaluationId: z.string().optional(),
  jobId: z.string().optional(),
  signalType: z.enum(FEEDBACK_SIGNALS),
  reasonCode: z.string().max(80).default('general'),
  notes: z.string().max(2000).default(''),
});

export const CreateMatchAlertRuleInputSchema = z.object({
  profileId: z.string().min(4),
  ruleName: z.string().min(2).max(120),
  minOverallScore: z.number().min(30).max(99).default(75),
  requiredBand: z.enum(RECOMMENDATION_BANDS).default('strong_apply'),
  workModes: z.array(z.enum(WORK_MODES)).min(1).default(['remote', 'hybrid']),
  frequency: z.enum(['instant', 'daily', 'weekly']).default('daily'),
});

export const CompareProfilesForJobInputSchema = z.object({
  profileIds: z.array(z.string().min(4)).min(2).max(6),
  job: JobSpecInputSchema,
});

export const SaveWeightPresetInputSchema = z.object({
  presetName: z.string().min(2).max(80),
  weightSkills: z.number().min(0.05).max(0.8),
  weightText: z.number().min(0.05).max(0.8),
  weightSalary: z.number().min(0).max(0.6),
  weightLocation: z.number().min(0).max(0.6),
  weightLevel: z.number().min(0).max(0.6),
  isDefault: z.boolean().default(false),
});

export interface MatchingAlertRuleRow {
  id: string;
  user_id: string;
  profile_id: string;
  rule_name: string;
  min_overall_score: number;
  required_band: RecommendationBand;
  work_modes_json: string;
  frequency: 'instant' | 'daily' | 'weekly';
  is_enabled: number;
  last_triggered_at: string | null;
  created_at: string;
}

export interface MatchingProfileRow {
  id: string;
  user_id: string;
  profile_label: string;
  target_titles_json: string;
  must_have_skills_json: string;
  nice_to_have_skills_json: string;
  preferred_work_modes_json: string;
  target_locations_json: string;
  min_base_salary: number;
  currency: string;
  experience_years: number;
  target_level: SeniorityLevel;
  resume_summary_text: string;
  weight_skills: number;
  weight_text: number;
  weight_salary: number;
  weight_location: number;
  weight_level: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface MatchingEvaluationRow {
  id: string;
  user_id: string;
  profile_id: string;
  job_id: string | null;
  company_name: string;
  job_title: string;
  overall_score: number;
  skill_score: number;
  lexical_bm25_score: number;
  salary_fit_score: number;
  location_fit_score: number;
  seniority_fit_score: number;
  matched_skills_json: string;
  missing_must_have_json: string;
  missing_nice_to_have_json: string;
  explanation_json: string;
  recommendation_band: RecommendationBand;
  created_at: string;
}

export interface MatchingFeedbackRow {
  id: string;
  user_id: string;
  evaluation_id: string | null;
  job_id: string | null;
  signal_type: (typeof FEEDBACK_SIGNALS)[number];
  reason_code: string;
  notes: string;
  created_at: string;
}
