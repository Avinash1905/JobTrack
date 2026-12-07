import { z } from 'zod';

export const CANDIDATE_REPORT_TYPES = [
  'executive_funnel',
  'interview_conversion',
  'compensation_benchmark',
  'skill_gap_readiness',
  'weekly_digest',
  'mentor_review',
] as const;
export type CandidateReportType = (typeof CANDIDATE_REPORT_TYPES)[number];

export const REPORT_SECTION_KEYS = [
  'kpi_summary',
  'funnel_conversion',
  'source_attribution',
  'interview_outcomes',
  'compensation_positioning',
  'skill_readiness',
  'action_plan',
] as const;
export type ReportSectionKey = (typeof REPORT_SECTION_KEYS)[number];

export const GenerateCandidateReportSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  reportType: z.enum(CANDIDATE_REPORT_TYPES).default('executive_funnel'),
  periodDays: z.number().int().min(7).max(365).default(30),
  templateId: z.string().min(4).max(64).optional(),
  sections: z.array(z.enum(REPORT_SECTION_KEYS)).min(1).max(7).optional(),
  enableShareLink: z.boolean().default(false),
});
export type GenerateCandidateReportInput = z.infer<typeof GenerateCandidateReportSchema>;

export const CreateReportScheduleSchema = z.object({
  reportType: z.enum(CANDIDATE_REPORT_TYPES),
  cadence: z.enum(['weekly', 'biweekly', 'monthly']).default('weekly'),
  deliveryChannel: z.enum(['in_app', 'email', 'json_webhook']).default('in_app'),
  recipientEmail: z.string().email().max(180).nullable().optional(),
  templateId: z.string().min(4).max(64).optional(),
});
export type CreateReportScheduleInput = z.infer<typeof CreateReportScheduleSchema>;

export interface ReportPresetDefinition {
  key: CandidateReportType;
  name: string;
  description: string;
  defaultPeriodDays: number;
  sections: readonly ReportSectionKey[];
  audience: string;
}

export const CANDIDATE_REPORT_CATALOG: readonly ReportPresetDefinition[] = [
  {
    key: 'executive_funnel',
    name: 'Executive Career Funnel Report',
    description: 'End-to-end conversion from saved roles through applications, interviews, and offers.',
    defaultPeriodDays: 30,
    sections: ['kpi_summary', 'funnel_conversion', 'source_attribution', 'action_plan'],
    audience: 'Candidate & Career Coach',
  },
  {
    key: 'interview_conversion',
    name: 'Interview Loop Conversion Diagnostic',
    description: 'Stage-by-stage pass rates across phone screens, technical rounds, and final loops.',
    defaultPeriodDays: 60,
    sections: ['kpi_summary', 'interview_outcomes', 'funnel_conversion', 'action_plan'],
    audience: 'Candidate',
  },
  {
    key: 'compensation_benchmark',
    name: 'Compensation Positioning & Offer Benchmark',
    description: 'Compares target salary expectations against active pipeline and received offers.',
    defaultPeriodDays: 90,
    sections: ['kpi_summary', 'compensation_positioning', 'action_plan'],
    audience: 'Candidate',
  },
  {
    key: 'skill_gap_readiness',
    name: 'Skill Readiness & Preparation Audit',
    description: 'Correlates technical skill coverage, mock interviews, and application callback yield.',
    defaultPeriodDays: 45,
    sections: ['kpi_summary', 'skill_readiness', 'action_plan'],
    audience: 'Candidate & Mentor',
  },
  {
    key: 'weekly_digest',
    name: 'Weekly Progress & Velocity Digest',
    description: '7-day snapshot of outreach momentum, response velocity, and upcoming deadlines.',
    defaultPeriodDays: 7,
    sections: ['kpi_summary', 'funnel_conversion', 'action_plan'],
    audience: 'Candidate',
  },
  {
    key: 'mentor_review',
    name: 'Mentor & Placement Advisor Packet',
    description: 'Comprehensive shareable briefing highlighting bottlenecks and priority target loops.',
    defaultPeriodDays: 30,
    sections: ['kpi_summary', 'funnel_conversion', 'interview_outcomes', 'skill_readiness', 'action_plan'],
    audience: 'Mentor / Placement Officer',
  },
];

export interface MarketConversionBenchmark {
  stage: string;
  p25RatePct: number;
  medianRatePct: number;
  p75RatePct: number;
}

export const INDUSTRY_FUNNEL_BENCHMARKS: readonly MarketConversionBenchmark[] = [
  { stage: 'application_to_screen', p25RatePct: 8, medianRatePct: 16, p75RatePct: 28 },
  { stage: 'screen_to_technical', p25RatePct: 35, medianRatePct: 52, p75RatePct: 68 },
  { stage: 'technical_to_onsite', p25RatePct: 25, medianRatePct: 40, p75RatePct: 58 },
  { stage: 'onsite_to_offer', p25RatePct: 20, medianRatePct: 33, p75RatePct: 50 },
];

export function evaluateBenchmarkPercentile(
  observedRatePct: number,
  benchmark: MarketConversionBenchmark
): 'top_quartile' | 'above_median' | 'below_median' | 'needs_attention' {
  if (observedRatePct >= benchmark.p75RatePct) return 'top_quartile';
  if (observedRatePct >= benchmark.medianRatePct) return 'above_median';
  if (observedRatePct >= benchmark.p25RatePct) return 'below_median';
  return 'needs_attention';
}

export function computeCandidateReadinessIndex(params: {
  screenConversionPct: number;
  onsiteConversionPct: number;
  avgMatchScore: number;
  referralSharePct: number;
  interviewPrepHours: number;
}): number {
  const screenScore = Math.min(30, (params.screenConversionPct / 28) * 30);
  const onsiteScore = Math.min(25, (params.onsiteConversionPct / 50) * 25);
  const matchPart = Math.min(25, (params.avgMatchScore / 100) * 25);
  const referralPart = Math.min(10, (params.referralSharePct / 40) * 10);
  const prepPart = Math.min(10, (params.interviewPrepHours / 15) * 10);
  return Math.round(Math.min(100, Math.max(0, screenScore + onsiteScore + matchPart + referralPart + prepPart)));
}

export interface RoleCompensationBand {
  level: 'entry' | 'mid' | 'senior' | 'staff' | 'principal';
  track: 'backend' | 'frontend' | 'fullstack' | 'ml_infra' | 'security';
  p25AnnualUsd: number;
  medianAnnualUsd: number;
  p75AnnualUsd: number;
  p90AnnualUsd: number;
}

export const ROLE_COMPENSATION_BENCHMARKS: readonly RoleCompensationBand[] = [
  { level: 'entry', track: 'fullstack', p25AnnualUsd: 105000, medianAnnualUsd: 125000, p75AnnualUsd: 145000, p90AnnualUsd: 165000 },
  { level: 'mid', track: 'backend', p25AnnualUsd: 138000, medianAnnualUsd: 162000, p75AnnualUsd: 185000, p90AnnualUsd: 210000 },
  { level: 'mid', track: 'frontend', p25AnnualUsd: 130000, medianAnnualUsd: 154000, p75AnnualUsd: 176000, p90AnnualUsd: 198000 },
  { level: 'senior', track: 'backend', p25AnnualUsd: 172000, medianAnnualUsd: 198000, p75AnnualUsd: 230000, p90AnnualUsd: 265000 },
  { level: 'senior', track: 'ml_infra', p25AnnualUsd: 185000, medianAnnualUsd: 215000, p75AnnualUsd: 255000, p90AnnualUsd: 295000 },
  { level: 'staff', track: 'backend', p25AnnualUsd: 220000, medianAnnualUsd: 258000, p75AnnualUsd: 300000, p90AnnualUsd: 350000 },
  { level: 'principal', track: 'security', p25AnnualUsd: 250000, medianAnnualUsd: 295000, p75AnnualUsd: 345000, p90AnnualUsd: 400000 },
];

export interface ReportKpiDefinition {
  key: string;
  label: string;
  unit: 'count' | 'percent' | 'usd' | 'score';
  formulaDescription: string;
  targetThreshold: number;
}

export const CANDIDATE_REPORT_KPI_DEFINITIONS: readonly ReportKpiDefinition[] = [
  {
    key: 'screenCallbackRatePct',
    label: 'Recruiter Screen Callback Rate',
    unit: 'percent',
    formulaDescription: 'Applications reaching screening or further divided by total applications submitted.',
    targetThreshold: 20,
  },
  {
    key: 'interviewToOfferPct',
    label: 'Interview Loop-to-Offer Conversion',
    unit: 'percent',
    formulaDescription: 'Written offers received divided by applications that entered technical/onsite rounds.',
    targetThreshold: 33,
  },
  {
    key: 'referralSharePct',
    label: 'Warm Referral Share',
    unit: 'percent',
    formulaDescription: 'Proportion of submitted applications backed by an internal referral or warm intro.',
    targetThreshold: 30,
  },
  {
    key: 'readinessIndex',
    label: 'Composite Readiness Index',
    unit: 'score',
    formulaDescription: 'Weighted index combining funnel yields, average JD match score, referral leverage, and prep hours.',
    targetThreshold: 80,
  },
];

export function computeOfferNegotiationLeverageScore(params: {
  activeLateStageLoops: number;
  competingOffersCount: number;
  offeredSalaryUsd: number;
  targetSalaryUsd: number;
  referralBacked: boolean;
}): {
  leverageScore: number;
  tier: 'strong' | 'moderate' | 'limited';
  guidance: string[];
} {
  let score = 25;
  const guidance: string[] = [];

  score += Math.min(30, params.competingOffersCount * 18);
  score += Math.min(20, params.activeLateStageLoops * 8);
  if (params.referralBacked) score += 10;

  if (params.targetSalaryUsd > 0 && params.offeredSalaryUsd > 0) {
    const gapRatio = (params.targetSalaryUsd - params.offeredSalaryUsd) / params.targetSalaryUsd;
    if (gapRatio > 0.15) {
      guidance.push('Offer is >15% below target band; counter with equity + sign-on bonus bridge.');
    } else if (gapRatio > 0) {
      guidance.push('Offer is within 15% of target; anchor counter-offer at P75 market band.');
    } else {
      score += 15;
      guidance.push('Offer already meets or exceeds target compensation; optimize equity vesting or sign-on.');
    }
  }

  if (params.competingOffersCount === 0 && params.activeLateStageLoops >= 2) {
    guidance.push('Accelerate remaining final loops to create simultaneous offer optionality.');
  } else if (params.competingOffersCount >= 2) {
    guidance.push('Multiple competing offers provide strong leverage for base and sign-on revision.');
  }

  const clamped = Math.min(100, Math.max(0, score));
  const tier = clamped >= 70 ? 'strong' : clamped >= 45 ? 'moderate' : 'limited';
  return { leverageScore: clamped, tier, guidance };
}

export function computePeriodOverPeriodDelta(
  current: { applications: number; screens: number; interviews: number; offers: number; readinessIndex: number },
  previous: { applications: number; screens: number; interviews: number; offers: number; readinessIndex: number }
): {
  applicationsDelta: number;
  screensDelta: number;
  interviewsDelta: number;
  offersDelta: number;
  readinessDelta: number;
} {
  return {
    applicationsDelta: current.applications - previous.applications,
    screensDelta: current.screens - previous.screens,
    interviewsDelta: current.interviews - previous.interviews,
    offersDelta: current.offers - previous.offers,
    readinessDelta: Math.round((current.readinessIndex - previous.readinessIndex) * 10) / 10,
  };
}
