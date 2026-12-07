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

export const ProfileVisibilitySchema = z.enum(['private', 'recruiters_only', 'public_link']);
export type ProfileVisibility = z.infer<typeof ProfileVisibilitySchema>;

export interface SeniorityCalibrationRule {
  level: SeniorityTier;
  minYears: number;
  minPrimarySkills: number;
  minVerifiedSkills: number;
  minQuantifiedImpacts: number;
  minWorkSamples: number;
  scopeDescription: string;
}

export const SENIORITY_CALIBRATION_MATRIX: readonly SeniorityCalibrationRule[] = [
  {
    level: 'entry',
    minYears: 0,
    minPrimarySkills: 3,
    minVerifiedSkills: 1,
    minQuantifiedImpacts: 1,
    minWorkSamples: 1,
    scopeDescription: 'Executes well-defined features with mentorship and clear specs.',
  },
  {
    level: 'associate',
    minYears: 1.5,
    minPrimarySkills: 4,
    minVerifiedSkills: 2,
    minQuantifiedImpacts: 2,
    minWorkSamples: 1,
    scopeDescription: 'Owns small services or UI flows end-to-end with reliable testing.',
  },
  {
    level: 'mid',
    minYears: 3,
    minPrimarySkills: 5,
    minVerifiedSkills: 3,
    minQuantifiedImpacts: 3,
    minWorkSamples: 2,
    scopeDescription: 'Designs multi-component features independently and raises team velocity.',
  },
  {
    level: 'senior',
    minYears: 5,
    minPrimarySkills: 6,
    minVerifiedSkills: 4,
    minQuantifiedImpacts: 5,
    minWorkSamples: 3,
    scopeDescription: 'Leads complex cross-service architecture, reliability, and mentoring.',
  },
  {
    level: 'staff',
    minYears: 8,
    minPrimarySkills: 8,
    minVerifiedSkills: 6,
    minQuantifiedImpacts: 7,
    minWorkSamples: 4,
    scopeDescription: 'Sets multi-team technical direction, RFC standards, and measurable org ROI.',
  },
  {
    level: 'principal',
    minYears: 11,
    minPrimarySkills: 10,
    minVerifiedSkills: 8,
    minQuantifiedImpacts: 9,
    minWorkSamples: 5,
    scopeDescription: 'Defines company-wide platform strategy and industry-level engineering bets.',
  },
];

export interface CompletenessDimensionWeight {
  key: 'identity_pitch' | 'skill_depth' | 'verified_evidence' | 'impact_metrics' | 'work_samples' | 'preferences';
  label: string;
  weight: number;
  maxPoints: number;
}

export const PROFILE_COMPLETENESS_WEIGHTS: readonly CompletenessDimensionWeight[] = [
  { key: 'identity_pitch', label: 'Headline & Elevator Pitch', weight: 0.15, maxPoints: 15 },
  { key: 'skill_depth', label: 'Skill Matrix Depth', weight: 0.2, maxPoints: 20 },
  { key: 'verified_evidence', label: 'Verified Skill Evidence', weight: 0.2, maxPoints: 20 },
  { key: 'impact_metrics', label: 'Quantified Impact Ledger', weight: 0.25, maxPoints: 25 },
  { key: 'work_samples', label: 'Portfolio Work Samples', weight: 0.1, maxPoints: 10 },
  { key: 'preferences', label: 'Work Auth & Comp Preferences', weight: 0.1, maxPoints: 10 },
];

export const CreateProfileVariantSchema = z.object({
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
export type CreateProfileVariantInput = z.infer<typeof CreateProfileVariantSchema>;

export const UpsertSkillMatrixSchema = z.object({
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
export type UpsertSkillMatrixInput = z.infer<typeof UpsertSkillMatrixSchema>;

export const CreateImpactHighlightSchema = z.object({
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
export type CreateImpactHighlightInput = z.infer<typeof CreateImpactHighlightSchema>;

export function normalizeProfileSkillKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9.+# -]/g, '');
}

export function scoreImpactHighlight(input: {
  headline: string;
  situation: string;
  actionTaken: string;
  quantifiedOutcome: string;
  metricValue?: number | null;
  skills: readonly string[];
}): number {
  let score = 20;
  if (input.headline.trim().length >= 25) score += 15;
  if (input.situation.trim().length >= 30) score += 12;
  if (input.actionTaken.trim().length >= 40) score += 18;
  if (input.metricValue !== undefined && input.metricValue !== null) {
    score += 20;
  } else if (/\d+(?:\.\d+)?%|\$\d+|\d+x|\d+\s*(?:ms|s|hrs|users|rps)/i.test(input.quantifiedOutcome)) {
    score += 16;
  }
  score += Math.min(15, input.skills.length * 3);
  return Math.min(100, score);
}

export function calibrateSeniorityFromProfileStats(stats: {
  maxYearsUsed: number;
  primarySkillsCount: number;
  verifiedSkillsCount: number;
  quantifiedImpactsCount: number;
  workSamplesCount: number;
}): {
  calibratedLevel: SeniorityTier;
  nextLevel: SeniorityTier | null;
  gapsToNextLevel: string[];
} {
  let calibrated: SeniorityTier = 'entry';
  let calibratedIndex = 0;

  for (let i = 0; i < SENIORITY_CALIBRATION_MATRIX.length; i += 1) {
    const rule = SENIORITY_CALIBRATION_MATRIX[i];
    if (!rule) continue;
    const meets =
      stats.maxYearsUsed >= rule.minYears &&
      stats.primarySkillsCount >= rule.minPrimarySkills &&
      stats.verifiedSkillsCount >= rule.minVerifiedSkills &&
      stats.quantifiedImpactsCount >= rule.minQuantifiedImpacts &&
      stats.workSamplesCount >= rule.minWorkSamples;
    if (meets) {
      calibrated = rule.level;
      calibratedIndex = i;
    }
  }

  const nextRule = SENIORITY_CALIBRATION_MATRIX[calibratedIndex + 1];
  if (!nextRule) {
    return { calibratedLevel: calibrated, nextLevel: null, gapsToNextLevel: [] };
  }

  const gaps: string[] = [];
  if (stats.maxYearsUsed < nextRule.minYears) {
    gaps.push(`Need ${nextRule.minYears - stats.maxYearsUsed} more years of experience for ${nextRule.level}`);
  }
  if (stats.primarySkillsCount < nextRule.minPrimarySkills) {
    gaps.push(`Add ${nextRule.minPrimarySkills - stats.primarySkillsCount} primary skills`);
  }
  if (stats.verifiedSkillsCount < nextRule.minVerifiedSkills) {
    gaps.push(`Verify ${nextRule.minVerifiedSkills - stats.verifiedSkillsCount} more skills with project/assessment evidence`);
  }
  if (stats.quantifiedImpactsCount < nextRule.minQuantifiedImpacts) {
    gaps.push(`Document ${nextRule.minQuantifiedImpacts - stats.quantifiedImpactsCount} more quantified impact highlights`);
  }
  if (stats.workSamplesCount < nextRule.minWorkSamples) {
    gaps.push(`Publish ${nextRule.minWorkSamples - stats.workSamplesCount} more portfolio work samples`);
  }

  return {
    calibratedLevel: calibrated,
    nextLevel: nextRule.level,
    gapsToNextLevel: gaps,
  };
}
