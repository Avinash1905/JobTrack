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

export type FundingStage = (typeof FUNDING_STAGES)[number];

export const HEADCOUNT_BANDS = ['1-50', '51-200', '201-1000', '1001-5000', '5000+'] as const;
export type HeadcountBand = (typeof HEADCOUNT_BANDS)[number];

export const REMOTE_POLICIES = ['remote_first', 'hybrid', 'onsite'] as const;
export type RemotePolicy = (typeof REMOTE_POLICIES)[number];

export const PRIORITY_TIERS = ['tier_1', 'tier_2', 'tier_3', 'archived'] as const;
export type PriorityTier = (typeof PRIORITY_TIERS)[number];

export const RELATIONSHIP_TYPES = [
  'recruiter',
  'hiring_manager',
  'engineer_peer',
  'alumni',
  'executive',
  'referral_champion',
] as const;

export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export interface FundingStageBenchmark {
  stage: FundingStage;
  label: string;
  typicalEquityUpside: 'high' | 'medium' | 'liquid';
  baselineStability: number;
  processSpeedDays: number;
  typicalInterviewFocus: string;
}

export const FUNDING_STAGE_PROFILES: Record<FundingStage, FundingStageBenchmark> = {
  bootstrapped: {
    stage: 'bootstrapped',
    label: 'Bootstrapped / Profitable',
    typicalEquityUpside: 'medium',
    baselineStability: 84,
    processSpeedDays: 14,
    typicalInterviewFocus: 'Pragmatic shipping & end-to-end product ownership',
  },
  seed: {
    stage: 'seed',
    label: 'Seed Stage',
    typicalEquityUpside: 'high',
    baselineStability: 52,
    processSpeedDays: 10,
    typicalInterviewFocus: '0-to-1 builder velocity & ambiguity tolerance',
  },
  series_a: {
    stage: 'series_a',
    label: 'Series A',
    typicalEquityUpside: 'high',
    baselineStability: 64,
    processSpeedDays: 14,
    typicalInterviewFocus: 'Product iteration speed & foundational architecture',
  },
  series_b: {
    stage: 'series_b',
    label: 'Series B',
    typicalEquityUpside: 'high',
    baselineStability: 74,
    processSpeedDays: 18,
    typicalInterviewFocus: 'Scaling reliability & cross-team technical ownership',
  },
  series_c: {
    stage: 'series_c',
    label: 'Series C',
    typicalEquityUpside: 'medium',
    baselineStability: 81,
    processSpeedDays: 21,
    typicalInterviewFocus: 'System design depth & structured execution',
  },
  late_growth: {
    stage: 'late_growth',
    label: 'Late Growth / Pre-IPO',
    typicalEquityUpside: 'medium',
    baselineStability: 85,
    processSpeedDays: 24,
    typicalInterviewFocus: 'High-scale distributed systems & bar-raiser calibration',
  },
  public: {
    stage: 'public',
    label: 'Public Enterprise',
    typicalEquityUpside: 'liquid',
    baselineStability: 90,
    processSpeedDays: 28,
    typicalInterviewFocus: 'Standardized coding loops, architecture, & leveling rubrics',
  },
  nonprofit: {
    stage: 'nonprofit',
    label: 'Nonprofit / Research Lab',
    typicalEquityUpside: 'medium',
    baselineStability: 78,
    processSpeedDays: 25,
    typicalInterviewFocus: 'Mission alignment & sustainable engineering practices',
  },
};

export const CULTURE_DIMENSIONS = [
  { key: 'engineeringAutonomy', label: 'Engineering Autonomy', weight: 0.24 },
  { key: 'workLifeBalance', label: 'Work-Life Balance', weight: 0.22 },
  { key: 'compFairness', label: 'Comp Fairness', weight: 0.20 },
  { key: 'mentorshipQuality', label: 'Mentorship & Coaching', weight: 0.16 },
  { key: 'promotionClarity', label: 'Promotion Clarity', weight: 0.18 },
] as const;

export const INDUSTRY_COMP_MULTIPLIERS: Record<string, number> = {
  'AI & ML Infrastructure': 1.18,
  'Fintech & Payments': 1.12,
  'Cloud & Developer Tools': 1.10,
  'Cybersecurity': 1.09,
  'Enterprise SaaS': 1.04,
  'E-Commerce & Marketplaces': 1.02,
  'HealthTech': 0.96,
  'EdTech': 0.91,
};

export const CompanyProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  domain: z.string(),
  industry: z.string(),
  fundingStage: z.enum(FUNDING_STAGES),
  headcountBand: z.enum(HEADCOUNT_BANDS),
  headquarters: z.string(),
  remotePolicy: z.enum(REMOTE_POLICIES),
  priorityTier: z.enum(PRIORITY_TIERS),
  isWatchlisted: z.boolean(),
  techStack: z.array(z.string()),
  engineeringBlogUrl: z.string().nullable(),
  careersUrl: z.string().nullable(),
  glassdoorScore: z.number(),
  compensationPercentile: z.number(),
  stabilityScore: z.number(),
  researchCompletenessPct: z.number(),
});

export type CompanyProfileDto = z.infer<typeof CompanyProfileSchema>;

export interface CompanyFitPreferences {
  preferredSkills: readonly string[];
  preferredRemotePolicy: RemotePolicy;
  minCompPercentile: number;
  cultureWeight: number;
  stabilityWeight: number;
}

export function computeResearchCompleteness(input: {
  hasMission: boolean;
  hasBusinessModel: boolean;
  hasWhyPitch: boolean;
  techStackCount: number;
  targetTeamsCount: number;
  contactsCount: number;
  interviewIntelCount: number;
}): number {
  let score = 10;
  if (input.hasMission) score += 15;
  if (input.hasBusinessModel) score += 15;
  if (input.hasWhyPitch) score += 15;
  if (input.techStackCount >= 3) score += 15;
  if (input.targetTeamsCount >= 1) score += 10;
  if (input.contactsCount >= 1) score += 10;
  if (input.interviewIntelCount >= 1) score += 10;
  return Math.min(100, score);
}

export function computeCompanyDesirabilityIndex(params: {
  avgCultureScore: number;
  compensationPercentile: number;
  stabilityScore: number;
  techStack: readonly string[];
  remotePolicy: RemotePolicy;
  prefs: CompanyFitPreferences;
}): {
  desirabilityIndex: number;
  techStackOverlapPct: number;
  cultureContribution: number;
  compContribution: number;
  policyMatchBonus: number;
} {
  const candidateSkills = new Set(params.prefs.preferredSkills.map((s) => s.trim().toLowerCase()));
  const companyTech = params.techStack.map((t) => t.trim().toLowerCase()).filter(Boolean);
  const overlapCount = companyTech.filter((t) => candidateSkills.has(t)).length;
  const techStackOverlapPct =
    companyTech.length > 0 ? Math.round((overlapCount / Math.min(companyTech.length, Math.max(1, candidateSkills.size))) * 100) : 50;

  const cultureNormalized = Math.min(100, Math.max(0, (params.avgCultureScore / 5) * 100));
  const policyMatchBonus =
    params.remotePolicy === params.prefs.preferredRemotePolicy
      ? 8
      : params.remotePolicy === 'hybrid'
        ? 3
        : 0;

  const compDeltaPenalty =
    params.compensationPercentile < params.prefs.minCompPercentile
      ? Math.min(15, (params.prefs.minCompPercentile - params.compensationPercentile) * 0.4)
      : 0;

  const cultureContribution = Number((cultureNormalized * params.prefs.cultureWeight).toFixed(1));
  const compContribution = Number((params.compensationPercentile * 0.25).toFixed(1));
  const stabilityContribution = Number((params.stabilityScore * params.prefs.stabilityWeight).toFixed(1));
  const techContribution = Number((Math.min(100, techStackOverlapPct) * 0.22).toFixed(1));

  const rawScore =
    cultureContribution +
    compContribution +
    stabilityContribution +
    techContribution +
    policyMatchBonus -
    compDeltaPenalty;

  return {
    desirabilityIndex: Number(Math.max(0, Math.min(100, rawScore)).toFixed(1)),
    techStackOverlapPct: Math.min(100, techStackOverlapPct),
    cultureContribution,
    compContribution,
    policyMatchBonus,
  };
}

export function computeOutreachWarmthDecay(
  baseWarmth: number,
  lastContactedAtIso: string | null,
  nowMs = Date.now()
): {
  effectiveWarmth: number;
  daysSinceContact: number | null;
  status: 'hot' | 'warm' | 'cooling' | 'cold';
} {
  if (!lastContactedAtIso) {
    return {
      effectiveWarmth: baseWarmth,
      daysSinceContact: null,
      status: baseWarmth >= 70 ? 'warm' : 'cold',
    };
  }
  const days = Math.max(0, Math.floor((nowMs - new Date(lastContactedAtIso).getTime()) / 86_400_000));
  const decay = Math.min(45, Math.floor(days / 7) * 4);
  const effectiveWarmth = Math.max(5, baseWarmth - decay);

  let status: 'hot' | 'warm' | 'cooling' | 'cold' = 'warm';
  if (effectiveWarmth >= 75) status = 'hot';
  else if (effectiveWarmth >= 50) status = 'warm';
  else if (effectiveWarmth >= 28) status = 'cooling';
  else status = 'cold';

  return { effectiveWarmth, daysSinceContact: days, status };
}
