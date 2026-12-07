import { z } from 'zod';

export const FUNNEL_STAGE_ORDER = [
  'saved',
  'applied',
  'screening',
  'technical_assessment',
  'onsite_interview',
  'final_round',
  'offer_received',
  'offer_accepted',
] as const;

export type FunnelStageKey = (typeof FUNNEL_STAGE_ORDER)[number];

export const ATTRIBUTION_MODELS = [
  'first_touch',
  'last_touch',
  'linear',
  'time_decay',
  'u_shaped',
] as const;

export type AttributionModel = (typeof ATTRIBUTION_MODELS)[number];

export const EXPERIMENT_DIMENSIONS = [
  'resume_variant',
  'cover_letter',
  'outreach_channel',
  'apply_timing',
  'referral_strategy',
  'portfolio_link',
] as const;

export type ExperimentDimension = (typeof EXPERIMENT_DIMENSIONS)[number];

export const GOAL_METRIC_KEYS = [
  'weekly_applications',
  'response_rate_pct',
  'interview_conversion_pct',
  'referral_share_pct',
  'offer_count',
  'max_ghosted_pct',
  'median_prep_hours',
] as const;

export type GoalMetricKey = (typeof GOAL_METRIC_KEYS)[number];

export interface FunnelStageBenchmark {
  stageKey: FunnelStageKey;
  label: string;
  targetDaysInStage: number;
  warningDaysInStage: number;
  criticalDaysInStage: number;
  industryConversionPct: Record<'entry' | 'mid' | 'senior' | 'staff', number>;
}

export const FUNNEL_STAGE_BENCHMARKS: readonly FunnelStageBenchmark[] = [
  {
    stageKey: 'saved',
    label: 'Saved / Triaging',
    targetDaysInStage: 2,
    warningDaysInStage: 5,
    criticalDaysInStage: 10,
    industryConversionPct: { entry: 72, mid: 68, senior: 65, staff: 60 },
  },
  {
    stageKey: 'applied',
    label: 'Applied',
    targetDaysInStage: 7,
    warningDaysInStage: 14,
    criticalDaysInStage: 24,
    industryConversionPct: { entry: 14, mid: 22, senior: 28, staff: 34 },
  },
  {
    stageKey: 'screening',
    label: 'Recruiter Screen',
    targetDaysInStage: 5,
    warningDaysInStage: 9,
    criticalDaysInStage: 16,
    industryConversionPct: { entry: 52, mid: 58, senior: 64, staff: 68 },
  },
  {
    stageKey: 'technical_assessment',
    label: 'Technical / Take-Home',
    targetDaysInStage: 6,
    warningDaysInStage: 11,
    criticalDaysInStage: 18,
    industryConversionPct: { entry: 44, mid: 50, senior: 55, staff: 61 },
  },
  {
    stageKey: 'onsite_interview',
    label: 'Loop / Onsite',
    targetDaysInStage: 6,
    warningDaysInStage: 12,
    criticalDaysInStage: 20,
    industryConversionPct: { entry: 34, mid: 39, senior: 43, staff: 46 },
  },
  {
    stageKey: 'final_round',
    label: 'Executive / HM Final',
    targetDaysInStage: 4,
    warningDaysInStage: 8,
    criticalDaysInStage: 14,
    industryConversionPct: { entry: 56, mid: 60, senior: 62, staff: 65 },
  },
  {
    stageKey: 'offer_received',
    label: 'Offer Extended',
    targetDaysInStage: 5,
    warningDaysInStage: 9,
    criticalDaysInStage: 14,
    industryConversionPct: { entry: 78, mid: 74, senior: 71, staff: 69 },
  },
  {
    stageKey: 'offer_accepted',
    label: 'Offer Accepted',
    targetDaysInStage: 0,
    warningDaysInStage: 0,
    criticalDaysInStage: 0,
    industryConversionPct: { entry: 100, mid: 100, senior: 100, staff: 100 },
  },
];

export interface RoleMarketBenchmark {
  roleFamily: string;
  avgResponseRatePct: number;
  avgInterviewRatePct: number;
  avgOfferRatePct: number;
  medianDaysToOffer: number;
  referralLiftMultiplier: number;
}

export const ROLE_MARKET_BENCHMARKS: readonly RoleMarketBenchmark[] = [
  {
    roleFamily: 'Backend Engineering',
    avgResponseRatePct: 24.5,
    avgInterviewRatePct: 14.2,
    avgOfferRatePct: 4.1,
    medianDaysToOffer: 34,
    referralLiftMultiplier: 2.6,
  },
  {
    roleFamily: 'Frontend / Full-Stack',
    avgResponseRatePct: 21.8,
    avgInterviewRatePct: 12.6,
    avgOfferRatePct: 3.6,
    medianDaysToOffer: 31,
    referralLiftMultiplier: 2.4,
  },
  {
    roleFamily: 'ML / Data Engineering',
    avgResponseRatePct: 26.2,
    avgInterviewRatePct: 15.8,
    avgOfferRatePct: 4.4,
    medianDaysToOffer: 39,
    referralLiftMultiplier: 2.8,
  },
  {
    roleFamily: 'Platform / SRE / DevOps',
    avgResponseRatePct: 29.4,
    avgInterviewRatePct: 17.5,
    avgOfferRatePct: 5.2,
    medianDaysToOffer: 29,
    referralLiftMultiplier: 2.3,
  },
  {
    roleFamily: 'Product Management',
    avgResponseRatePct: 18.4,
    avgInterviewRatePct: 10.9,
    avgOfferRatePct: 2.9,
    medianDaysToOffer: 42,
    referralLiftMultiplier: 3.1,
  },
  {
    roleFamily: 'Security Engineering',
    avgResponseRatePct: 31.0,
    avgInterviewRatePct: 18.6,
    avgOfferRatePct: 5.8,
    medianDaysToOffer: 33,
    referralLiftMultiplier: 2.5,
  },
];

export const createSnapshotSchema = z.object({
  snapshotName: z.string().trim().min(2).max(120),
  windowStart: z.string().min(8).max(40),
  windowEnd: z.string().min(8).max(40),
  roleFamily: z.string().trim().min(1).max(80).default('all'),
  workMode: z.enum(['all', 'remote', 'hybrid', 'onsite']).default('all'),
  notes: z.string().max(1000).default(''),
});

export const upsertStageSlaSchema = z.object({
  stageKey: z.string().trim().min(2).max(60),
  stageLabel: z.string().trim().min(2).max(100),
  targetDays: z.number().positive().max(120),
  warningDays: z.number().positive().max(150),
  criticalDays: z.number().positive().max(180),
  expectedConversionPct: z.number().min(0).max(100),
  autoNudgeEnabled: z.boolean().default(true),
  escalationChannel: z.enum(['in_app', 'email', 'slack', 'none']).default('in_app'),
});

export const createExperimentSchema = z.object({
  title: z.string().trim().min(3).max(140),
  hypothesis: z.string().trim().min(5).max(600),
  dimension: z.enum(EXPERIMENT_DIMENSIONS),
  controlLabel: z.string().trim().min(1).max(80),
  variantLabel: z.string().trim().min(1).max(80),
  controlTrials: z.number().int().min(0).max(100000).default(0),
  controlSuccesses: z.number().int().min(0).max(100000).default(0),
  variantTrials: z.number().int().min(0).max(100000).default(0),
  variantSuccesses: z.number().int().min(0).max(100000).default(0),
  confidenceLevel: z.number().min(0.8).max(0.999).default(0.95),
});

export const updateExperimentSchema = z.object({
  controlTrials: z.number().int().min(0).max(100000).optional(),
  controlSuccesses: z.number().int().min(0).max(100000).optional(),
  variantTrials: z.number().int().min(0).max(100000).optional(),
  variantSuccesses: z.number().int().min(0).max(100000).optional(),
  status: z.enum(['draft', 'running', 'paused', 'concluded', 'archived']).optional(),
});

export const createGoalTargetSchema = z.object({
  metricKey: z.enum(GOAL_METRIC_KEYS),
  targetValue: z.number().min(0).max(10000),
  currentValue: z.number().min(0).max(10000).default(0),
  period: z.enum(['weekly', 'monthly', 'quarterly']).default('monthly'),
  dueAt: z.string().min(8).max(40),
  notes: z.string().max(600).default(''),
});

export const updateGoalTargetSchema = z.object({
  targetValue: z.number().min(0).max(10000).optional(),
  currentValue: z.number().min(0).max(10000).optional(),
  status: z.enum(['on_track', 'at_risk', 'behind', 'achieved']).optional(),
  notes: z.string().max(600).optional(),
});

export const recordAttributionTouchpointSchema = z.object({
  applicationId: z.string().min(3).max(80).optional(),
  touchpoints: z
    .array(
      z.object({
        channel: z.string().trim().min(1).max(60),
        stage: z.string().trim().min(1).max(60),
        occurredAt: z.string().min(8).max(40),
      })
    )
    .min(1)
    .max(25),
  outcomeReached: z.boolean().default(false),
});

export interface WilsonInterval {
  ratePct: number;
  lowerPct: number;
  upperPct: number;
  sampleSize: number;
}

export function computeWilsonInterval(successes: number, trials: number, z = 1.96): WilsonInterval {
  if (trials <= 0) {
    return { ratePct: 0, lowerPct: 0, upperPct: 0, sampleSize: 0 };
  }
  const safeSuccesses = Math.max(0, Math.min(trials, successes));
  const p = safeSuccesses / trials;
  const z2 = z * z;
  const denom = 1 + z2 / trials;
  const center = (p + z2 / (2 * trials)) / denom;
  const halfWidth = (z * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials))) / denom;
  return {
    ratePct: Number((p * 100).toFixed(2)),
    lowerPct: Number((Math.max(0, center - halfWidth) * 100).toFixed(2)),
    upperPct: Number((Math.min(1, center + halfWidth) * 100).toFixed(2)),
    sampleSize: trials,
  };
}

export interface TwoProportionZResult {
  controlRatePct: number;
  variantRatePct: number;
  absoluteLiftPct: number;
  relativeUpliftPct: number;
  zScore: number;
  pValue: number;
  isSignificant: boolean;
  recommendedWinner: 'control' | 'variant' | 'inconclusive';
}

function normalCdfApprox(x: number): number {
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * absX);
  const d = 0.3989422804014327 * Math.exp((-absX * absX) / 2);
  const prob =
    d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - prob : prob;
}

export function evaluateAbSignificance(
  controlTrials: number,
  controlSuccesses: number,
  variantTrials: number,
  variantSuccesses: number,
  confidenceLevel = 0.95
): TwoProportionZResult {
  const cRate = controlTrials > 0 ? controlSuccesses / controlTrials : 0;
  const vRate = variantTrials > 0 ? variantSuccesses / variantTrials : 0;
  const controlRatePct = Number((cRate * 100).toFixed(2));
  const variantRatePct = Number((vRate * 100).toFixed(2));
  const absoluteLiftPct = Number(((vRate - cRate) * 100).toFixed(2));
  const relativeUpliftPct = cRate > 0 ? Number((((vRate - cRate) / cRate) * 100).toFixed(2)) : 0;

  if (controlTrials < 5 || variantTrials < 5) {
    return {
      controlRatePct,
      variantRatePct,
      absoluteLiftPct,
      relativeUpliftPct,
      zScore: 0,
      pValue: 1,
      isSignificant: false,
      recommendedWinner: 'inconclusive',
    };
  }

  const pooled = (controlSuccesses + variantSuccesses) / (controlTrials + variantTrials);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / controlTrials + 1 / variantTrials));
  if (se <= 1e-9) {
    return {
      controlRatePct,
      variantRatePct,
      absoluteLiftPct,
      relativeUpliftPct,
      zScore: 0,
      pValue: 1,
      isSignificant: false,
      recommendedWinner: 'inconclusive',
    };
  }

  const zScore = Number(((vRate - cRate) / se).toFixed(4));
  const twoTailedP = Math.min(1, Math.max(0, 2 * (1 - normalCdfApprox(Math.abs(zScore)))));
  const pValue = Number(twoTailedP.toFixed(5));
  const alpha = 1 - confidenceLevel;
  const isSignificant = pValue <= alpha;
  const recommendedWinner = !isSignificant ? 'inconclusive' : vRate > cRate ? 'variant' : 'control';

  return {
    controlRatePct,
    variantRatePct,
    absoluteLiftPct,
    relativeUpliftPct,
    zScore,
    pValue,
    isSignificant,
    recommendedWinner,
  };
}

export interface MultiTouchWeights {
  firstTouch: number;
  lastTouch: number;
  linear: number;
  timeDecay: number;
  uShaped: number;
}

export function computeTouchpointWeights(index: number, totalCount: number): MultiTouchWeights {
  if (totalCount <= 1) {
    return { firstTouch: 1, lastTouch: 1, linear: 1, timeDecay: 1, uShaped: 1 };
  }
  const firstTouch = index === 0 ? 1 : 0;
  const lastTouch = index === totalCount - 1 ? 1 : 0;
  const linear = Number((1 / totalCount).toFixed(4));

  let decaySum = 0;
  for (let i = 0; i < totalCount; i += 1) {
    decaySum += Math.pow(2, i);
  }
  const timeDecay = Number((Math.pow(2, index) / decaySum).toFixed(4));

  let uShaped = 0;
  if (totalCount === 2) {
    uShaped = 0.5;
  } else if (index === 0 || index === totalCount - 1) {
    uShaped = 0.4;
  } else {
    uShaped = Number((0.2 / (totalCount - 2)).toFixed(4));
  }

  return { firstTouch, lastTouch, linear, timeDecay, uShaped };
}

export function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const clamped = Math.max(0, Math.min(100, percentile)) / 100;
  const idx = clamped * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  const lowVal = sorted[lower] ?? 0;
  const highVal = sorted[upper] ?? lowVal;
  if (lower === upper) return Number(lowVal.toFixed(2));
  return Number((lowVal + (highVal - lowVal) * (idx - lower)).toFixed(2));
}

export function computeGoalHealthStatus(
  metricKey: GoalMetricKey,
  currentValue: number,
  targetValue: number,
  daysRemaining: number
): 'on_track' | 'at_risk' | 'behind' | 'achieved' {
  const inverse = metricKey === 'max_ghosted_pct';
  if (inverse) {
    if (currentValue <= targetValue) return 'achieved';
    if (currentValue <= targetValue * 1.15) return 'at_risk';
    return 'behind';
  }
  if (currentValue >= targetValue) return 'achieved';
  const ratio = targetValue > 0 ? currentValue / targetValue : 0;
  if (ratio >= 0.75 || daysRemaining >= 14) return 'on_track';
  if (ratio >= 0.45) return 'at_risk';
  return 'behind';
}
