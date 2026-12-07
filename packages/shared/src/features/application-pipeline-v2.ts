import { z } from 'zod';

export const PipelineStageKeySchema = z.enum([
  'saved',
  'applied',
  'recruiter_screen',
  'technical_screen',
  'onsite_loop',
  'offer_received',
  'offer_accepted',
  'rejected',
  'withdrawn',
]);
export type PipelineStageKey = z.infer<typeof PipelineStageKeySchema>;

export const ActionItemTypeSchema = z.enum([
  'follow_up',
  'resume_tailor',
  'referral_ping',
  'take_home',
  'thank_you',
  'offer_review',
]);
export type ActionItemType = z.infer<typeof ActionItemTypeSchema>;

export const PriorityLevelSchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type PriorityLevel = z.infer<typeof PriorityLevelSchema>;

export interface DefaultPipelineStageSpec {
  stageKey: PipelineStageKey;
  label: string;
  sortOrder: number;
  wipLimit: number | null;
  slaDays: number;
  colorHex: string;
  isTerminal: boolean;
  exitCriteria: readonly string[];
}

export const DEFAULT_PIPELINE_STAGES: readonly DefaultPipelineStageSpec[] = [
  {
    stageKey: 'saved',
    label: 'Saved & Researching',
    sortOrder: 1,
    wipLimit: 40,
    slaDays: 5,
    colorHex: '#64748b',
    isTerminal: false,
    exitCriteria: ['Confirm skill fit >= 65%', 'Tailor resume variant'],
  },
  {
    stageKey: 'applied',
    label: 'Applied',
    sortOrder: 2,
    wipLimit: 25,
    slaDays: 10,
    colorHex: '#2563eb',
    isTerminal: false,
    exitCriteria: ['Log referral or recruiter outreach', 'Track application portal URL'],
  },
  {
    stageKey: 'recruiter_screen',
    label: 'Recruiter Screen',
    sortOrder: 3,
    wipLimit: 12,
    slaDays: 7,
    colorHex: '#7c3aed',
    isTerminal: false,
    exitCriteria: ['Confirm comp band alignment', 'Prepare 90s career narrative'],
  },
  {
    stageKey: 'technical_screen',
    label: 'Technical Screen',
    sortOrder: 4,
    wipLimit: 8,
    slaDays: 7,
    colorHex: '#0891b2',
    isTerminal: false,
    exitCriteria: ['Review role tech stack', 'Complete 2 timed practice problems'],
  },
  {
    stageKey: 'onsite_loop',
    label: 'Onsite / Final Loop',
    sortOrder: 5,
    wipLimit: 5,
    slaDays: 10,
    colorHex: '#d97706',
    isTerminal: false,
    exitCriteria: ['Map STAR stories to competencies', 'Draft system design rubric checklist'],
  },
  {
    stageKey: 'offer_received',
    label: 'Offer & Negotiation',
    sortOrder: 6,
    wipLimit: 4,
    slaDays: 7,
    colorHex: '#059669',
    isTerminal: false,
    exitCriteria: ['Compare COLA-adjusted total comp', 'Verify equity vesting schedule'],
  },
  {
    stageKey: 'offer_accepted',
    label: 'Offer Accepted',
    sortOrder: 7,
    wipLimit: null,
    slaDays: 30,
    colorHex: '#10b981',
    isTerminal: true,
    exitCriteria: ['Signed offer & start date confirmed'],
  },
  {
    stageKey: 'rejected',
    label: 'Closed / Rejected',
    sortOrder: 8,
    wipLimit: null,
    slaDays: 30,
    colorHex: '#dc2626',
    isTerminal: true,
    exitCriteria: ['Capture post-mortem feedback'],
  },
  {
    stageKey: 'withdrawn',
    label: 'Withdrawn',
    sortOrder: 9,
    wipLimit: null,
    slaDays: 30,
    colorHex: '#9ca3af',
    isTerminal: true,
    exitCriteria: ['Document withdrawal reason'],
  },
];

export const VALID_STAGE_TRANSITIONS: Record<PipelineStageKey, readonly PipelineStageKey[]> = {
  saved: ['applied', 'recruiter_screen', 'withdrawn', 'rejected'],
  applied: ['recruiter_screen', 'technical_screen', 'rejected', 'withdrawn'],
  recruiter_screen: ['technical_screen', 'onsite_loop', 'rejected', 'withdrawn'],
  technical_screen: ['onsite_loop', 'offer_received', 'rejected', 'withdrawn'],
  onsite_loop: ['offer_received', 'rejected', 'withdrawn'],
  offer_received: ['offer_accepted', 'rejected', 'withdrawn'],
  offer_accepted: [],
  rejected: ['saved', 'applied'],
  withdrawn: ['saved'],
};

export const StageTransitionInputSchema = z.object({
  applicationId: z.string().trim().min(4).max(80),
  toStage: PipelineStageKeySchema,
  transitionReason: z.string().trim().max(500).default(''),
  enforceWipLimit: z.boolean().default(true),
});
export type StageTransitionInput = z.infer<typeof StageTransitionInputSchema>;

export const CreateActionItemInputSchema = z.object({
  applicationId: z.string().trim().min(4).max(80),
  stageKey: PipelineStageKeySchema,
  title: z.string().trim().min(3).max(160),
  itemType: ActionItemTypeSchema,
  dueAt: z.string().trim().min(10).max(40),
  priority: PriorityLevelSchema.default('medium'),
  notes: z.string().trim().max(1000).default(''),
});
export type CreateActionItemInput = z.infer<typeof CreateActionItemInputSchema>;

export function isPipelineTransitionAllowed(
  fromStage: PipelineStageKey,
  toStage: PipelineStageKey
): boolean {
  if (fromStage === toStage) return false;
  return VALID_STAGE_TRANSITIONS[fromStage].includes(toStage);
}

export function computeOfferScenarioMetrics(input: {
  baseSalaryUsd: number;
  annualBonusUsd: number;
  equityAnnualUsd: number;
  signOnBonusUsd: number;
  colaIndex: number;
  growthProbability: number;
}): {
  effectiveTotalCompUsd: number;
  colaAdjustedCompUsd: number;
  yearOneCashUsd: number;
} {
  const weightedEquity = input.equityAnnualUsd * input.growthProbability;
  const effectiveTotalCompUsd = Math.round(
    input.baseSalaryUsd + input.annualBonusUsd + weightedEquity + input.signOnBonusUsd / 4
  );
  const divisor = input.colaIndex > 0 ? input.colaIndex : 1.0;
  const colaAdjustedCompUsd = Math.round(effectiveTotalCompUsd / divisor);
  const yearOneCashUsd = Math.round(
    input.baseSalaryUsd + input.annualBonusUsd + input.signOnBonusUsd
  );

  return {
    effectiveTotalCompUsd,
    colaAdjustedCompUsd,
    yearOneCashUsd,
  };
}

export const STAGE_BASE_CONVERSION_RATES: Record<PipelineStageKey, number> = {
  saved: 0.55,
  applied: 0.24,
  recruiter_screen: 0.52,
  technical_screen: 0.45,
  onsite_loop: 0.38,
  offer_received: 0.85,
  offer_accepted: 1.0,
  rejected: 0,
  withdrawn: 0,
};

export const STAGE_AVG_DURATION_DAYS: Record<PipelineStageKey, number> = {
  saved: 3,
  applied: 9,
  recruiter_screen: 5,
  technical_screen: 7,
  onsite_loop: 10,
  offer_received: 5,
  offer_accepted: 0,
  rejected: 0,
  withdrawn: 0,
};

export interface PipelineForecastItem {
  applicationId: string;
  companyName: string;
  stageKey: PipelineStageKey;
  probabilityToOffer: number;
  estimatedDaysToOffer: number;
  expectedCompValueUsd: number;
}

export function forecastPipelineYield(
  applications: readonly {
    id: string;
    companyName: string;
    stageKey: PipelineStageKey;
    expectedSalaryUsd: number;
  }[]
): {
  expectedTotalOffers: number;
  expectedWeightedCompUsd: number;
  items: PipelineForecastItem[];
} {
  const orderedStages: readonly PipelineStageKey[] = [
    'saved',
    'applied',
    'recruiter_screen',
    'technical_screen',
    'onsite_loop',
    'offer_received',
  ];

  const items: PipelineForecastItem[] = [];
  let expectedTotalOffers = 0;
  let expectedWeightedCompUsd = 0;

  for (const app of applications) {
    const startIdx = orderedStages.indexOf(app.stageKey);
    if (startIdx === -1) {
      const isAccepted = app.stageKey === 'offer_accepted';
      const prob = isAccepted ? 1 : 0;
      expectedTotalOffers += prob;
      expectedWeightedCompUsd += Math.round(app.expectedSalaryUsd * prob);
      items.push({
        applicationId: app.id,
        companyName: app.companyName,
        stageKey: app.stageKey,
        probabilityToOffer: prob,
        estimatedDaysToOffer: 0,
        expectedCompValueUsd: Math.round(app.expectedSalaryUsd * prob),
      });
      continue;
    }

    let prob = 1;
    let remainingDays = 0;
    for (let idx = startIdx; idx < orderedStages.length; idx += 1) {
      const stage = orderedStages[idx];
      if (!stage) continue;
      if (stage !== 'offer_received') {
        prob *= STAGE_BASE_CONVERSION_RATES[stage];
      }
      remainingDays += STAGE_AVG_DURATION_DAYS[stage];
    }

    const roundedProb = Math.round(prob * 1000) / 1000;
    const ev = Math.round(app.expectedSalaryUsd * roundedProb);
    expectedTotalOffers += roundedProb;
    expectedWeightedCompUsd += ev;

    items.push({
      applicationId: app.id,
      companyName: app.companyName,
      stageKey: app.stageKey,
      probabilityToOffer: roundedProb,
      estimatedDaysToOffer: remainingDays,
      expectedCompValueUsd: ev,
    });
  }

  return {
    expectedTotalOffers: Math.round(expectedTotalOffers * 100) / 100,
    expectedWeightedCompUsd,
    items: items.sort((a, b) => b.probabilityToOffer - a.probabilityToOffer),
  };
}

export function rankOfferScenarios<
  T extends { id: string; companyName: string; colaAdjustedCompUsd: number; effectiveTotalCompUsd: number }
>(scenarios: readonly T[]): Array<T & { rank: number; deltaVsBestUsd: number }> {
  const sorted = [...scenarios].sort((a, b) => b.colaAdjustedCompUsd - a.colaAdjustedCompUsd);
  const topComp = sorted[0]?.colaAdjustedCompUsd ?? 0;
  return sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    deltaVsBestUsd: item.colaAdjustedCompUsd - topComp,
  }));
}
