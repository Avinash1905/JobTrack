import { z } from 'zod';

export const REVIEW_TYPES_V2 = [
  'employee',
  'former_employee',
  'intern',
  'contractor',
  'interview_candidate',
] as const;
export type ReviewTypeV2 = (typeof REVIEW_TYPES_V2)[number];

export const EMPLOYMENT_STATUSES_V2 = [
  'verified_current',
  'verified_former',
  'unverified',
  'candidate',
] as const;
export type EmploymentStatusV2 = (typeof EMPLOYMENT_STATUSES_V2)[number];

export const COMPANY_SIZE_BANDS_V2 = ['1-50', '51-200', '201-1000', '1001-5000', '5000+'] as const;
export type CompanySizeBandV2 = (typeof COMPANY_SIZE_BANDS_V2)[number];

export const REMOTE_POLICIES_V2 = ['remote_first', 'hybrid', 'onsite', 'flexible'] as const;
export type RemotePolicyV2 = (typeof REMOTE_POLICIES_V2)[number];

export const MODERATION_STATUSES_V2 = ['pending', 'published', 'flagged', 'removed'] as const;
export type ModerationStatusV2 = (typeof MODERATION_STATUSES_V2)[number];

export const FLAG_REASONS_V2 = [
  'spam',
  'pii_exposure',
  'profanity',
  'defamation',
  'conflict_of_interest',
  'brigading',
] as const;
export type FlagReasonV2 = (typeof FLAG_REASONS_V2)[number];

export const REVIEW_DIMENSIONS_V2 = [
  'culture',
  'compensation',
  'workLife',
  'management',
  'careerGrowth',
  'dei',
] as const;
export type ReviewDimensionV2 = (typeof REVIEW_DIMENSIONS_V2)[number];

export interface ReviewDimensionSpecV2 {
  key: ReviewDimensionV2;
  label: string;
  description: string;
  defaultWeight: number;
  rubricAnchors: Record<1 | 3 | 5, string>;
}

export const REVIEW_RUBRIC_CATALOG_V2: Record<ReviewDimensionV2, ReviewDimensionSpecV2> = {
  culture: {
    key: 'culture',
    label: 'Engineering & Team Culture',
    description: 'Psychological safety, peer collaboration, blameless postmortems, and values alignment.',
    defaultWeight: 0.2,
    rubricAnchors: {
      1: 'Siloed, political, blame-oriented decision making.',
      3: 'Collaborative teams with occasional cross-org friction.',
      5: 'High-trust, transparent, autonomous ownership culture.',
    },
  },
  compensation: {
    key: 'compensation',
    label: 'Compensation & Equity',
    description: 'Base pay competitiveness, bonus predictability, equity liquidity, and benefits quality.',
    defaultWeight: 0.2,
    rubricAnchors: {
      1: 'Below 25th percentile market pay with stagnant refreshes.',
      3: 'Market median base salary with standard annual adjustments.',
      5: 'Top-quartile total comp, meaningful equity refreshers, strong benefits.',
    },
  },
  workLife: {
    key: 'workLife',
    label: 'Work-Life Balance',
    description: 'Sustainable pacing, on-call load, PTO respect, and async meeting hygiene.',
    defaultWeight: 0.2,
    rubricAnchors: {
      1: 'Chronic crunch, weekend paging, and discouragement of PTO.',
      3: 'Predictable 40-45h weeks outside of occasional release crunches.',
      5: 'Protected deep-work blocks, healthy on-call rotation, true flexibility.',
    },
  },
  management: {
    key: 'management',
    label: 'Leadership & Management',
    description: 'Clarity of strategy, 1:1 coaching quality, and executive transparency.',
    defaultWeight: 0.15,
    rubricAnchors: {
      1: 'Frequent whiplash pivots with opaque leadership communication.',
      3: 'Supportive frontline managers navigating mixed executive clarity.',
      5: 'Consistent strategy, empowering managers, and honest town halls.',
    },
  },
  careerGrowth: {
    key: 'careerGrowth',
    label: 'Career Growth & Mobility',
    description: 'Promotion fairness, internal transfers, mentorship, and learning budgets.',
    defaultWeight: 0.15,
    rubricAnchors: {
      1: 'Opaque promotion criteria and blocked internal mobility.',
      3: 'Defined career ladder with annual review cycles.',
      5: 'Clear IC/manager tracks, active sponsorship, generous L&D stipend.',
    },
  },
  dei: {
    key: 'dei',
    label: 'Inclusion & Belonging',
    description: 'Equitable hiring & promotion practices, ERG support, and inclusive norms.',
    defaultWeight: 0.1,
    rubricAnchors: {
      1: 'Unaddressed bias and lack of inclusive accommodations.',
      3: 'Standard compliance training and supportive peer ERGs.',
      5: 'Measurable equity audits, diverse leadership, accessible workflows.',
    },
  },
};

export interface TopicSignalRuleV2 {
  topic: string;
  polarity: 'positive' | 'negative' | 'mixed';
  keywords: readonly string[];
  weight: number;
}

export const SENTIMENT_LEXICON_CATALOG_V2: readonly TopicSignalRuleV2[] = [
  {
    topic: 'compensation_transparency',
    polarity: 'positive',
    keywords: ['competitive pay', 'great equity', 'refresher', 'generous benefits', '401k match', 'transparent bands'],
    weight: 0.28,
  },
  {
    topic: 'engineering_autonomy',
    polarity: 'positive',
    keywords: ['autonomous', 'high trust', 'blameless', 'modern stack', 'clean architecture', 'mentorship'],
    weight: 0.25,
  },
  {
    topic: 'work_life_sustainability',
    polarity: 'positive',
    keywords: ['flexible hours', 'unlimited pto', 'respects boundaries', 'no weekend', 'async culture', 'remote friendly'],
    weight: 0.26,
  },
  {
    topic: 'burnout_oncall',
    polarity: 'negative',
    keywords: ['burnout', 'crunch', 'on-call', 'overworked', 'understaffed', 'weekend work', '60 hours'],
    weight: -0.34,
  },
  {
    topic: 'org_churn_layoffs',
    polarity: 'negative',
    keywords: ['layoffs', 'reorg', 'whiplash', 'frozen', 'attrition', 'micromanagement', 'politics'],
    weight: -0.32,
  },
  {
    topic: 'compensation_compression',
    polarity: 'negative',
    keywords: ['underpaid', 'lowball', 'no raises', 'below market', 'frozen equity', 'tiny bonus'],
    weight: -0.29,
  },
];

export const CreateCompanyReviewSchemaV2 = z.object({
  companyId: z.string().min(4).max(64),
  reviewType: z.enum(REVIEW_TYPES_V2).default('employee'),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES_V2).default('verified_current'),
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
export type CreateCompanyReviewInputV2 = z.infer<typeof CreateCompanyReviewSchemaV2>;

export interface CultureFitWeightsV2 {
  culture: number;
  compensation: number;
  workLife: number;
  management: number;
  careerGrowth: number;
  dei: number;
}

export function computeBayesianWeightedRatingV2(
  reviewRatings: readonly number[],
  priorMean = 3.6,
  priorWeight = 5
): number {
  if (reviewRatings.length === 0) return Number(priorMean.toFixed(2));
  let sum = 0;
  for (const r of reviewRatings) {
    sum += r;
  }
  const n = reviewRatings.length;
  const rawMean = sum / n;
  const bayesian = (n / (n + priorWeight)) * rawMean + (priorWeight / (n + priorWeight)) * priorMean;
  return Number(bayesian.toFixed(2));
}

export function computeRecencyWeightedRatingV2(
  entries: readonly { rating: number; ageDays: number; verified: boolean }[],
  halfLifeDays = 180
): number {
  if (entries.length === 0) return 0;
  const lambda = Math.LN2 / Math.max(30, halfLifeDays);
  let weightedSum = 0;
  let totalWeight = 0;
  for (const entry of entries) {
    const recencyWeight = Math.exp(-lambda * Math.max(0, entry.ageDays));
    const verificationBoost = entry.verified ? 1.25 : 0.85;
    const w = recencyWeight * verificationBoost;
    weightedSum += entry.rating * w;
    totalWeight += w;
  }
  if (totalWeight <= 0) return 0;
  return Number((weightedSum / totalWeight).toFixed(2));
}

export function analyzeReviewSentimentV2(pros: string, cons: string): {
  sentimentScore: number;
  topics: string[];
} {
  const combined = `${pros.toLowerCase()} ${cons.toLowerCase()}`;
  let score = 0;
  const matchedTopics: string[] = [];

  for (const rule of SENTIMENT_LEXICON_CATALOG_V2) {
    const hit = rule.keywords.some((kw) => combined.includes(kw));
    if (hit) {
      score += rule.weight;
      matchedTopics.push(rule.topic);
    }
  }

  const lengthRatio = (pros.length - cons.length) / Math.max(pros.length + cons.length, 100);
  score += lengthRatio * 0.25;
  const clamped = Math.max(-1, Math.min(1, Number(score.toFixed(3))));
  return { sentimentScore: clamped, topics: matchedTopics };
}

export function computeCultureFitScoreV2(
  companyAverages: {
    culture: number;
    compensation: number;
    workLife: number;
    management: number;
    careerGrowth: number;
    dei: number;
  },
  weights: CultureFitWeightsV2
): number {
  const totalWeight =
    weights.culture +
    weights.compensation +
    weights.workLife +
    weights.management +
    weights.careerGrowth +
    weights.dei;
  if (totalWeight <= 0) return 0;

  const weighted =
    companyAverages.culture * weights.culture +
    companyAverages.compensation * weights.compensation +
    companyAverages.workLife * weights.workLife +
    companyAverages.management * weights.management +
    companyAverages.careerGrowth * weights.careerGrowth +
    companyAverages.dei * weights.dei;

  const normalizedOutOf100 = (weighted / totalWeight / 5) * 100;
  return Number(normalizedOutOf100.toFixed(1));
}
