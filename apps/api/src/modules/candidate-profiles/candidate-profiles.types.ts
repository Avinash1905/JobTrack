import { z } from 'zod';

export const SeniorityTierSchema = z.enum([
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
]);
export type SeniorityTier = z.infer<typeof SeniorityTierSchema>;

export const SkillCategorySchema = z.enum([
  'language',
  'framework',
  'database',
  'cloud',
  'architecture',
  'tooling',
  'ml_ai',
  'leadership',
  'domain',
]);
export type SkillCategory = z.infer<typeof SkillCategorySchema>;

export const SkillVerificationStatusSchema = z.enum([
  'self_attested',
  'project_backed',
  'assessment_verified',
  'peer_endorsed',
]);
export type SkillVerificationStatus = z.infer<typeof SkillVerificationStatusSchema>;

export const ImpactCategorySchema = z.enum([
  'latency_scale',
  'revenue_growth',
  'cost_reduction',
  'reliability',
  'delivery_velocity',
  'team_leadership',
  'security_compliance',
]);
export type ImpactCategory = z.infer<typeof ImpactCategorySchema>;

export const WorkSampleTypeSchema = z.enum([
  'architecture_doc',
  'open_source_pr',
  'live_demo',
  'design_case_study',
  'benchmark_report',
  'publication',
]);
export type WorkSampleType = z.infer<typeof WorkSampleTypeSchema>;

export const ComplexityTierSchema = z.enum(['prototype', 'production', 'distributed_scale']);
export type ComplexityTier = z.infer<typeof ComplexityTierSchema>;

export const ProfileVisibilitySchema = z.enum(['private', 'recruiters_only', 'public_link']);
export type ProfileVisibility = z.infer<typeof ProfileVisibilitySchema>;

export const CreateVariantBodySchema = z.object({
  variantName: z.string().trim().min(2).max(100),
  targetRoleFamily: z.string().trim().min(2).max(80),
  targetSeniority: SeniorityTierSchema,
  headline: z.string().trim().min(5).max(200),
  elevatorPitch: z.string().trim().min(10).max(2000),
  highlightedSkills: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  featuredProjectIds: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  isDefault: z.boolean().default(false),
  visibility: ProfileVisibilitySchema.default('private'),
});
export type CreateVariantBody = z.infer<typeof CreateVariantBodySchema>;

export const UpdateVariantBodySchema = CreateVariantBodySchema.partial();
export type UpdateVariantBody = z.infer<typeof UpdateVariantBodySchema>;

export const UpsertSkillBodySchema = z.object({
  skillName: z.string().trim().min(1).max(60),
  category: SkillCategorySchema,
  proficiencyLevel: z.number().int().min(1).max(5),
  yearsUsed: z.number().min(0).max(50),
  lastUsedYear: z.number().int().min(1995).max(2030).default(2026),
  isPrimary: z.boolean().default(false),
  evidenceUrls: z.array(z.string().trim().url().max(400)).max(10).default([]),
  verificationStatus: SkillVerificationStatusSchema.default('self_attested'),
  notes: z.string().trim().max(1000).default(''),
});
export type UpsertSkillBody = z.infer<typeof UpsertSkillBodySchema>;

export const CreateImpactBodySchema = z.object({
  variantId: z.string().trim().max(80).nullable().optional(),
  companyOrOrg: z.string().trim().min(1).max(120),
  roleTitle: z.string().trim().min(1).max(120),
  timeframeLabel: z.string().trim().min(2).max(60),
  category: ImpactCategorySchema,
  headline: z.string().trim().min(5).max(220),
  situation: z.string().trim().max(1000).default(''),
  actionTaken: z.string().trim().max(1500).default(''),
  quantifiedOutcome: z.string().trim().min(3).max(300),
  metricValue: z.number().nullable().optional(),
  metricUnit: z.string().trim().max(30).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  isPinned: z.boolean().default(false),
});
export type CreateImpactBody = z.infer<typeof CreateImpactBodySchema>;

export const CreateWorkSampleBodySchema = z.object({
  title: z.string().trim().min(3).max(140),
  sampleType: WorkSampleTypeSchema,
  summary: z.string().trim().min(10).max(1500),
  artifactUrl: z.string().trim().url().max(500),
  repoUrl: z.string().trim().url().max(500).nullable().optional(),
  techStack: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  complexityTier: ComplexityTierSchema.default('production'),
  featured: z.boolean().default(false),
});
export type CreateWorkSampleBody = z.infer<typeof CreateWorkSampleBodySchema>;

export const UpsertPreferencesBodySchema = z.object({
  workAuthorization: z.string().trim().min(2).max(100),
  requiresSponsorship: z.boolean(),
  noticePeriodDays: z.number().int().min(0).max(365),
  earliestStartDate: z.string().trim().max(30).nullable().optional(),
  preferredWorkModes: z.array(z.enum(['remote', 'hybrid', 'onsite'])).min(1).max(3),
  preferredHubs: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
  relocationWillingness: z.enum(['none', 'selective', 'open']).default('selective'),
  targetBaseMinUsd: z.number().min(0).max(2_000_000).nullable().optional(),
  targetTotalCompUsd: z.number().min(0).max(4_000_000).nullable().optional(),
  equityPreference: z.enum(['cash_heavy', 'balanced', 'equity_upside']).default('balanced'),
  companyStagePrefs: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
});
export type UpsertPreferencesBody = z.infer<typeof UpsertPreferencesBodySchema>;

export const IdParamSchema = z.object({
  id: z.string().trim().min(4).max(80),
});

export interface ProfileVariantRow {
  id: string;
  user_id: string;
  profile_id: string | null;
  variant_name: string;
  target_role_family: string;
  target_seniority: SeniorityTier;
  headline: string;
  elevator_pitch: string;
  highlighted_skills_json: string;
  featured_project_ids_json: string;
  is_default: number;
  visibility: ProfileVisibility;
  share_token: string | null;
  completeness_score: number;
  created_at: string;
  updated_at: string;
}

export interface SkillMatrixRow {
  id: string;
  user_id: string;
  skill_name: string;
  normalized_key: string;
  category: SkillCategory;
  proficiency_level: number;
  years_used: number;
  last_used_year: number;
  is_primary: number;
  evidence_count: number;
  evidence_urls_json: string;
  verification_status: SkillVerificationStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ImpactHighlightRow {
  id: string;
  user_id: string;
  variant_id: string | null;
  company_or_org: string;
  role_title: string;
  timeframe_label: string;
  category: ImpactCategory;
  headline: string;
  situation: string;
  action_taken: string;
  quantified_outcome: string;
  metric_value: number | null;
  metric_unit: string | null;
  skills_json: string;
  impact_score: number;
  is_pinned: number;
  created_at: string;
  updated_at: string;
}

export interface WorkSampleRow {
  id: string;
  user_id: string;
  title: string;
  sample_type: WorkSampleType;
  summary: string;
  artifact_url: string;
  repo_url: string | null;
  tech_stack_json: string;
  complexity_tier: ComplexityTier;
  featured: number;
  created_at: string;
  updated_at: string;
}

export interface CareerPreferencesRow {
  user_id: string;
  work_authorization: string;
  requires_sponsorship: number;
  notice_period_days: number;
  earliest_start_date: string | null;
  preferred_work_modes_json: string;
  preferred_hubs_json: string;
  relocation_willingness: 'none' | 'selective' | 'open';
  target_base_min_usd: number | null;
  target_total_comp_usd: number | null;
  equity_preference: 'cash_heavy' | 'balanced' | 'equity_upside';
  company_stage_prefs_json: string;
  updated_at: string;
}

export interface ProfileAuditReport {
  completenessScore: number;
  calibratedLevel: SeniorityTier;
  nextLevel: SeniorityTier | null;
  evidenceCoveragePct: number;
  quantificationRatePct: number;
  dimensionScores: {
    identityPitch: number;
    skillDepth: number;
    verifiedEvidence: number;
    impactMetrics: number;
    workSamples: number;
    preferences: number;
  };
  recommendations: string[];
  skillCategoryBreakdown: Record<SkillCategory, number>;
}
