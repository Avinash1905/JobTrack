import { z } from 'zod';

export const RECRUITER_PIPELINE_STAGES = [
  'sourced',
  'applied',
  'recruiter_screen',
  'hiring_manager',
  'technical_loop',
  'final_panel',
  'offer',
  'hired',
  'rejected',
  'withdrawn',
] as const;

export type RecruiterPipelineStage = (typeof RECRUITER_PIPELINE_STAGES)[number];

export const RECRUITER_SOURCE_CHANNELS = [
  'direct',
  'referral',
  'linkedin_outbound',
  'github_sourcing',
  'agency',
  'campus',
  'internal_transfer',
  'talent_pool',
] as const;

export type RecruiterSourceChannel = (typeof RECRUITER_SOURCE_CHANNELS)[number];

export const PANEL_RECOMMENDATIONS = [
  'strong_hire',
  'hire',
  'lean_hire',
  'lean_no',
  'no_hire',
] as const;

export type PanelRecommendation = (typeof PANEL_RECOMMENDATIONS)[number];

export const PANEL_ROUND_TYPES = [
  'recruiter_screen',
  'coding',
  'system_design',
  'architecture',
  'behavioral',
  'hiring_manager',
  'bar_raiser',
] as const;

export type PanelRoundType = (typeof PANEL_ROUND_TYPES)[number];

export const OFFER_APPROVAL_STATUSES = [
  'draft',
  'pending_approval',
  'approved',
  'extended',
  'accepted',
  'declined',
  'revoked',
] as const;

export type OfferApprovalStatus = (typeof OFFER_APPROVAL_STATUSES)[number];

export interface StagePolicyMeta {
  stage: RecruiterPipelineStage;
  label: string;
  order: number;
  defaultSlaHours: number;
  terminal: boolean;
  expectedPassRate: number;
  checklist: readonly string[];
}

export const RECRUITER_STAGE_CATALOG: readonly StagePolicyMeta[] = [
  {
    stage: 'sourced',
    label: 'Sourced Prospect',
    order: 1,
    defaultSlaHours: 72,
    terminal: false,
    expectedPassRate: 0.42,
    checklist: ['Verify public portfolio/GitHub', 'Send personalized outreach', 'Log response window'],
  },
  {
    stage: 'applied',
    label: 'Inbound Applied',
    order: 2,
    defaultSlaHours: 48,
    terminal: false,
    expectedPassRate: 0.35,
    checklist: ['Screen core must-have skills', 'Check location/work-auth fit', 'Route to recruiter screen'],
  },
  {
    stage: 'recruiter_screen',
    label: 'Recruiter Screen',
    order: 3,
    defaultSlaHours: 72,
    terminal: false,
    expectedPassRate: 0.58,
    checklist: ['Align on comp band', 'Confirm timeline & notice period', 'Assess role motivation'],
  },
  {
    stage: 'hiring_manager',
    label: 'Hiring Manager Review',
    order: 4,
    defaultSlaHours: 72,
    terminal: false,
    expectedPassRate: 0.62,
    checklist: ['Review domain depth', 'Confirm level expectations', 'Approve loop panelists'],
  },
  {
    stage: 'technical_loop',
    label: 'Technical Loop',
    order: 5,
    defaultSlaHours: 120,
    terminal: false,
    expectedPassRate: 0.48,
    checklist: ['Schedule coding + design rounds', 'Collect scorecards within 24h', 'Verify rubric coverage'],
  },
  {
    stage: 'final_panel',
    label: 'Final Committee & Bar Raiser',
    order: 6,
    defaultSlaHours: 72,
    terminal: false,
    expectedPassRate: 0.72,
    checklist: ['Check cross-panelist variance', 'Run calibration debrief', 'Confirm level assignment'],
  },
  {
    stage: 'offer',
    label: 'Offer Extended',
    order: 7,
    defaultSlaHours: 120,
    terminal: false,
    expectedPassRate: 0.81,
    checklist: ['Approve compa-ratio tier', 'Schedule closing call', 'Track signature deadline'],
  },
  {
    stage: 'hired',
    label: 'Offer Accepted / Hired',
    order: 8,
    defaultSlaHours: 0,
    terminal: true,
    expectedPassRate: 1.0,
    checklist: ['Trigger onboarding handoff', 'Update req headcount', 'Close competing loops'],
  },
  {
    stage: 'rejected',
    label: 'Rejected',
    order: 9,
    defaultSlaHours: 0,
    terminal: true,
    expectedPassRate: 0,
    checklist: ['Record structured rejection reason', 'Send candidate feedback note', 'Tag for future silver-medalist pool'],
  },
  {
    stage: 'withdrawn',
    label: 'Candidate Withdrawn',
    order: 10,
    defaultSlaHours: 0,
    terminal: true,
    expectedPassRate: 0,
    checklist: ['Capture competing offer or reason', 'Log comp delta insight'],
  },
];

export interface SourceChannelBenchmark {
  channel: RecruiterSourceChannel;
  label: string;
  baselineCostPerHireUsd: number;
  expectedResponseRate: number;
  expectedQualityIndex: number;
  typicalTimeToLoopDays: number;
}

export const SOURCE_CHANNEL_BENCHMARKS: Record<RecruiterSourceChannel, SourceChannelBenchmark> = {
  referral: {
    channel: 'referral',
    label: 'Employee Referral',
    baselineCostPerHireUsd: 1850,
    expectedResponseRate: 0.78,
    expectedQualityIndex: 88,
    typicalTimeToLoopDays: 9,
  },
  github_sourcing: {
    channel: 'github_sourcing',
    label: 'GitHub & OSS Sourcing',
    baselineCostPerHireUsd: 2400,
    expectedResponseRate: 0.34,
    expectedQualityIndex: 84,
    typicalTimeToLoopDays: 14,
  },
  linkedin_outbound: {
    channel: 'linkedin_outbound',
    label: 'LinkedIn Outbound',
    baselineCostPerHireUsd: 3200,
    expectedResponseRate: 0.27,
    expectedQualityIndex: 74,
    typicalTimeToLoopDays: 16,
  },
  internal_transfer: {
    channel: 'internal_transfer',
    label: 'Internal Mobility',
    baselineCostPerHireUsd: 650,
    expectedResponseRate: 0.92,
    expectedQualityIndex: 86,
    typicalTimeToLoopDays: 7,
  },
  talent_pool: {
    channel: 'talent_pool',
    label: 'Silver Medalist Pool',
    baselineCostPerHireUsd: 900,
    expectedResponseRate: 0.64,
    expectedQualityIndex: 82,
    typicalTimeToLoopDays: 8,
  },
  direct: {
    channel: 'direct',
    label: 'Careers Page Direct',
    baselineCostPerHireUsd: 1450,
    expectedResponseRate: 0.45,
    expectedQualityIndex: 66,
    typicalTimeToLoopDays: 18,
  },
  campus: {
    channel: 'campus',
    label: 'University & Campus',
    baselineCostPerHireUsd: 2100,
    expectedResponseRate: 0.71,
    expectedQualityIndex: 75,
    typicalTimeToLoopDays: 12,
  },
  agency: {
    channel: 'agency',
    label: 'External Recruiting Agency',
    baselineCostPerHireUsd: 18500,
    expectedResponseRate: 0.52,
    expectedQualityIndex: 72,
    typicalTimeToLoopDays: 11,
  },
};

export const RECOMMENDATION_SCORE_MAP: Record<PanelRecommendation, number> = {
  strong_hire: 5.0,
  hire: 4.0,
  lean_hire: 3.1,
  lean_no: 2.0,
  no_hire: 1.0,
};

export const PANEL_COMPETENCY_ANCHORS = [
  {
    competency: 'Technical Depth',
    key: 'technicalScore' as const,
    weight: 0.35,
    levelExpectations: {
      1: 'Struggles with core fundamentals and debugging',
      2: 'Solves guided tasks but misses edge cases',
      3: 'Solid execution on standard production problems',
      4: 'Strong systems judgment and clean trade-off analysis',
      5: 'Sets architectural bar and anticipates failure modes',
    },
  },
  {
    competency: 'Problem Solving',
    key: 'problemSolvingScore' as const,
    weight: 0.30,
    levelExpectations: {
      1: 'Needs frequent prompting to decompose problems',
      2: 'Linear exploration without complexity awareness',
      3: 'Structured decomposition and reasonable optimization',
      4: 'Evaluates multiple approaches with asymptotic clarity',
      5: 'Finds elegant invariants under ambiguous constraints',
    },
  },
  {
    competency: 'Communication',
    key: 'communicationScore' as const,
    weight: 0.15,
    levelExpectations: {
      1: 'Unclear reasoning and difficulty answering follow-ups',
      2: 'Explains surface steps but omits rationale',
      3: 'Communicates cleanly and incorporates feedback',
      4: 'Tailors technical depth crisply to audience',
      5: 'Synthesizes complex trade-offs effortlessly',
    },
  },
  {
    competency: 'Ownership & Execution',
    key: 'ownershipScore' as const,
    weight: 0.20,
    levelExpectations: {
      1: 'Deflects accountability in past project debriefs',
      2: 'Executed assigned tickets without broader context',
      3: 'Drove scoped deliverables reliably end-to-end',
      4: 'Proactively mitigated risks across team boundaries',
      5: 'Multiplied org impact and mentored peers through ambiguity',
    },
  },
] as const;

export const RequisitionSchema = z.object({
  id: z.string(),
  reqCode: z.string(),
  title: z.string(),
  department: z.string(),
  hiringManagerName: z.string(),
  location: z.string(),
  workMode: z.enum(['remote', 'hybrid', 'onsite']),
  levelBand: z.enum(['L3', 'L4', 'L5', 'L6', 'L7', 'M1', 'M2', 'EXEC']),
  headcountTarget: z.number().int().min(1),
  headcountFilled: z.number().int().min(0),
  compBandMin: z.number().min(0),
  compBandMax: z.number().min(0),
  currency: z.string(),
  slaDaysTarget: z.number().int(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  status: z.enum(['draft', 'open', 'on_hold', 'filled', 'cancelled']),
  targetStartDate: z.string().nullable(),
  openedAt: z.string(),
  closedAt: z.string().nullable(),
});

export type RequisitionDto = z.infer<typeof RequisitionSchema>;

export const PipelineCandidateSchema = z.object({
  id: z.string(),
  requisitionId: z.string(),
  candidateName: z.string(),
  candidateEmail: z.string().email(),
  currentTitle: z.string(),
  currentCompany: z.string(),
  stage: z.enum(RECRUITER_PIPELINE_STAGES),
  sourceChannel: z.enum(RECRUITER_SOURCE_CHANNELS),
  matchScore: z.number().min(0).max(100),
  expectedComp: z.number().nullable(),
  noticePeriodDays: z.number().int().min(0),
  priorityFlag: z.boolean(),
  slaDeadlineAt: z.string(),
  stageEnteredAt: z.string(),
  lastActivityAt: z.string(),
  tags: z.array(z.string()),
  recruiterNotes: z.string(),
  rejectionReason: z.string().nullable(),
});

export type PipelineCandidateDto = z.infer<typeof PipelineCandidateSchema>;

export interface PanelVoteInput {
  technicalScore: number;
  communicationScore: number;
  ownershipScore: number;
  problemSolvingScore: number;
  recommendation: PanelRecommendation;
  calibrationWeight: number;
}

export interface CommitteeCalibrationResult {
  weightedCompetencyScore: number;
  weightedRecommendationScore: number;
  varianceIndex: number;
  splitVoteDetected: boolean;
  suggestedDecision: 'pending' | 'strong_hire' | 'hire' | 'hold_for_debrief' | 'no_hire';
  panelistCount: number;
}

export function computeCommitteeCalibration(votes: readonly PanelVoteInput[]): CommitteeCalibrationResult {
  if (votes.length === 0) {
    return {
      weightedCompetencyScore: 0,
      weightedRecommendationScore: 0,
      varianceIndex: 0,
      splitVoteDetected: false,
      suggestedDecision: 'pending',
      panelistCount: 0,
    };
  }

  let totalWeight = 0;
  let compWeightedSum = 0;
  let recWeightedSum = 0;
  const individualComposites: number[] = [];
  let hasStrongYes = false;
  let hasNo = false;

  for (const vote of votes) {
    const w = Math.max(0.5, Math.min(2.0, vote.calibrationWeight));
    const composite =
      vote.technicalScore * 0.35 +
      vote.problemSolvingScore * 0.3 +
      vote.ownershipScore * 0.2 +
      vote.communicationScore * 0.15;
    const recNumeric = RECOMMENDATION_SCORE_MAP[vote.recommendation];
    totalWeight += w;
    compWeightedSum += composite * w;
    recWeightedSum += recNumeric * w;
    individualComposites.push(composite);
    if (vote.recommendation === 'strong_hire') hasStrongYes = true;
    if (vote.recommendation === 'no_hire' || vote.recommendation === 'lean_no') hasNo = true;
  }

  const mean = compWeightedSum / totalWeight;
  const variance =
    individualComposites.reduce((acc, score) => acc + Math.pow(score - mean, 2), 0) /
    individualComposites.length;
  const stdDev = Math.sqrt(variance);
  const recMean = recWeightedSum / totalWeight;
  const splitVoteDetected = (hasStrongYes && hasNo) || stdDev >= 0.95;

  let suggestedDecision: CommitteeCalibrationResult['suggestedDecision'] = 'hold_for_debrief';
  if (votes.length < 2) {
    suggestedDecision = 'pending';
  } else if (splitVoteDetected) {
    suggestedDecision = 'hold_for_debrief';
  } else if (recMean >= 4.4 && mean >= 4.2) {
    suggestedDecision = 'strong_hire';
  } else if (recMean >= 3.55 && mean >= 3.45) {
    suggestedDecision = 'hire';
  } else if (recMean < 2.6) {
    suggestedDecision = 'no_hire';
  }

  return {
    weightedCompetencyScore: Number(mean.toFixed(2)),
    weightedRecommendationScore: Number(recMean.toFixed(2)),
    varianceIndex: Number(stdDev.toFixed(3)),
    splitVoteDetected,
    suggestedDecision,
    panelistCount: votes.length,
  };
}

export function evaluateStageSlaHealth(
  stage: RecruiterPipelineStage,
  stageEnteredAtIso: string,
  slaDeadlineAtIso: string,
  nowMs = Date.now()
): {
  status: 'on_track' | 'warning' | 'breached' | 'terminal';
  hoursElapsed: number;
  hoursRemaining: number;
  slaUtilizationPct: number;
} {
  const policy = RECRUITER_STAGE_CATALOG.find((s) => s.stage === stage);
  if (!policy || policy.terminal) {
    return { status: 'terminal', hoursElapsed: 0, hoursRemaining: 0, slaUtilizationPct: 0 };
  }
  const enteredMs = new Date(stageEnteredAtIso).getTime();
  const deadlineMs = new Date(slaDeadlineAtIso).getTime();
  const totalBudgetMs = Math.max(3_600_000, deadlineMs - enteredMs);
  const elapsedMs = Math.max(0, nowMs - enteredMs);
  const remainingMs = deadlineMs - nowMs;
  const utilization = Math.round((elapsedMs / totalBudgetMs) * 100);

  let status: 'on_track' | 'warning' | 'breached' = 'on_track';
  if (remainingMs < 0) {
    status = 'breached';
  } else if (utilization >= 75) {
    status = 'warning';
  }

  return {
    status,
    hoursElapsed: Number((elapsedMs / 3_600_000).toFixed(1)),
    hoursRemaining: Number((remainingMs / 3_600_000).toFixed(1)),
    slaUtilizationPct: utilization,
  };
}

export function evaluateOfferCompBand(
  baseSalary: number,
  compBandMin: number,
  compBandMax: number
): {
  compaRatio: number;
  bandPositionPct: number;
  requiredApprovalTier: 'recruiter' | 'hiring_manager' | 'vp_finance';
  withinBand: boolean;
} {
  const midpoint = (compBandMin + compBandMax) / 2 || baseSalary || 1;
  const spread = Math.max(1, compBandMax - compBandMin);
  const compaRatio = Number((baseSalary / midpoint).toFixed(3));
  const bandPositionPct = Number((((baseSalary - compBandMin) / spread) * 100).toFixed(1));
  const withinBand = baseSalary >= compBandMin && baseSalary <= compBandMax;

  let requiredApprovalTier: 'recruiter' | 'hiring_manager' | 'vp_finance' = 'recruiter';
  if (baseSalary > compBandMax || compaRatio > 1.12) {
    requiredApprovalTier = 'vp_finance';
  } else if (compaRatio > 1.0) {
    requiredApprovalTier = 'hiring_manager';
  }

  return {
    compaRatio,
    bandPositionPct,
    requiredApprovalTier,
    withinBand,
  };
}

export function buildRecruiterStageLookup(): Record<RecruiterPipelineStage, StagePolicyMeta> {
  const out = {} as Record<RecruiterPipelineStage, StagePolicyMeta>;
  for (const item of RECRUITER_STAGE_CATALOG) {
    out[item.stage] = item;
  }
  return out;
}
