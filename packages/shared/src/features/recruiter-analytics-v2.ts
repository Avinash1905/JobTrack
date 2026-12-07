import { z } from 'zod';
import { addDays, nowIso } from '../utils/ids-and-dates.js';

export const RoleFamilySchema = z.enum([
  'engineering',
  'product',
  'design',
  'data_ml',
  'gtm_sales',
  'operations',
  'executive',
]);
export type RoleFamily = z.infer<typeof RoleFamilySchema>;

export const SeniorityBandSchema = z.enum([
  'intern',
  'entry',
  'mid',
  'senior',
  'staff',
  'principal',
  'director',
  'vp',
]);
export type SeniorityBand = z.infer<typeof SeniorityBandSchema>;

export const RequisitionStatusSchema = z.enum(['draft', 'open', 'on_hold', 'filled', 'cancelled']);
export type RequisitionStatus = z.infer<typeof RequisitionStatusSchema>;

export const RequisitionPrioritySchema = z.enum(['p0_critical', 'p1_high', 'p2', 'p3_low']);
export type RequisitionPriority = z.infer<typeof RequisitionPrioritySchema>;

export const SourceChannelSchema = z.enum([
  'linkedin_outbound',
  'inbound_career_site',
  'employee_referral',
  'github_sourcing',
  'agency_partner',
  'university_drive',
  'job_board',
  'talent_community',
]);
export type SourceChannel = z.infer<typeof SourceChannelSchema>;

export const AttributionModelSchema = z.enum([
  'first_touch',
  'last_touch',
  'linear',
  'time_decay',
  'u_shaped',
]);
export type AttributionModel = z.infer<typeof AttributionModelSchema>;

export interface FunnelStageBenchmark {
  roleFamily: RoleFamily;
  seniority: SeniorityBand;
  targetTimeToFillDays: number;
  sourcedToScreenPct: number;
  screenToAssessmentPct: number;
  assessmentToOnsitePct: number;
  onsiteToOfferPct: number;
  offerAcceptPct: number;
  targetCostPerHireUsd: number;
  complexityWeight: number;
}

export const RECRUITER_INDUSTRY_BENCHMARKS: readonly FunnelStageBenchmark[] = [
  { roleFamily: 'engineering', seniority: 'entry', targetTimeToFillDays: 32, sourcedToScreenPct: 28, screenToAssessmentPct: 58, assessmentToOnsitePct: 42, onsiteToOfferPct: 36, offerAcceptPct: 86, targetCostPerHireUsd: 4200, complexityWeight: 0.85 },
  { roleFamily: 'engineering', seniority: 'mid', targetTimeToFillDays: 40, sourcedToScreenPct: 24, screenToAssessmentPct: 52, assessmentToOnsitePct: 38, onsiteToOfferPct: 32, offerAcceptPct: 82, targetCostPerHireUsd: 5800, complexityWeight: 1.0 },
  { roleFamily: 'engineering', seniority: 'senior', targetTimeToFillDays: 48, sourcedToScreenPct: 20, screenToAssessmentPct: 48, assessmentToOnsitePct: 34, onsiteToOfferPct: 29, offerAcceptPct: 78, targetCostPerHireUsd: 7900, complexityWeight: 1.25 },
  { roleFamily: 'engineering', seniority: 'staff', targetTimeToFillDays: 68, sourcedToScreenPct: 16, screenToAssessmentPct: 45, assessmentToOnsitePct: 30, onsiteToOfferPct: 26, offerAcceptPct: 74, targetCostPerHireUsd: 12400, complexityWeight: 1.65 },
  { roleFamily: 'engineering', seniority: 'principal', targetTimeToFillDays: 84, sourcedToScreenPct: 12, screenToAssessmentPct: 42, assessmentToOnsitePct: 28, onsiteToOfferPct: 24, offerAcceptPct: 71, targetCostPerHireUsd: 16500, complexityWeight: 2.0 },
  { roleFamily: 'data_ml', seniority: 'mid', targetTimeToFillDays: 46, sourcedToScreenPct: 22, screenToAssessmentPct: 50, assessmentToOnsitePct: 35, onsiteToOfferPct: 30, offerAcceptPct: 79, targetCostPerHireUsd: 6900, complexityWeight: 1.15 },
  { roleFamily: 'data_ml', seniority: 'senior', targetTimeToFillDays: 58, sourcedToScreenPct: 18, screenToAssessmentPct: 46, assessmentToOnsitePct: 31, onsiteToOfferPct: 27, offerAcceptPct: 76, targetCostPerHireUsd: 9800, complexityWeight: 1.45 },
  { roleFamily: 'data_ml', seniority: 'staff', targetTimeToFillDays: 76, sourcedToScreenPct: 14, screenToAssessmentPct: 42, assessmentToOnsitePct: 28, onsiteToOfferPct: 25, offerAcceptPct: 72, targetCostPerHireUsd: 14200, complexityWeight: 1.8 },
  { roleFamily: 'product', seniority: 'mid', targetTimeToFillDays: 42, sourcedToScreenPct: 25, screenToAssessmentPct: 49, assessmentToOnsitePct: 36, onsiteToOfferPct: 31, offerAcceptPct: 83, targetCostPerHireUsd: 5500, complexityWeight: 1.0 },
  { roleFamily: 'product', seniority: 'senior', targetTimeToFillDays: 52, sourcedToScreenPct: 21, screenToAssessmentPct: 45, assessmentToOnsitePct: 33, onsiteToOfferPct: 28, offerAcceptPct: 80, targetCostPerHireUsd: 7800, complexityWeight: 1.3 },
  { roleFamily: 'product', seniority: 'director', targetTimeToFillDays: 74, sourcedToScreenPct: 15, screenToAssessmentPct: 44, assessmentToOnsitePct: 31, onsiteToOfferPct: 27, offerAcceptPct: 77, targetCostPerHireUsd: 15000, complexityWeight: 1.85 },
  { roleFamily: 'design', seniority: 'mid', targetTimeToFillDays: 38, sourcedToScreenPct: 26, screenToAssessmentPct: 54, assessmentToOnsitePct: 40, onsiteToOfferPct: 33, offerAcceptPct: 84, targetCostPerHireUsd: 4900, complexityWeight: 0.95 },
  { roleFamily: 'design', seniority: 'senior', targetTimeToFillDays: 47, sourcedToScreenPct: 22, screenToAssessmentPct: 50, assessmentToOnsitePct: 36, onsiteToOfferPct: 30, offerAcceptPct: 81, targetCostPerHireUsd: 7100, complexityWeight: 1.2 },
  { roleFamily: 'gtm_sales', seniority: 'entry', targetTimeToFillDays: 24, sourcedToScreenPct: 34, screenToAssessmentPct: 62, assessmentToOnsitePct: 46, onsiteToOfferPct: 38, offerAcceptPct: 88, targetCostPerHireUsd: 3100, complexityWeight: 0.75 },
  { roleFamily: 'gtm_sales', seniority: 'mid', targetTimeToFillDays: 31, sourcedToScreenPct: 30, screenToAssessmentPct: 58, assessmentToOnsitePct: 42, onsiteToOfferPct: 35, offerAcceptPct: 85, targetCostPerHireUsd: 4400, complexityWeight: 0.9 },
  { roleFamily: 'gtm_sales', seniority: 'senior', targetTimeToFillDays: 41, sourcedToScreenPct: 25, screenToAssessmentPct: 52, assessmentToOnsitePct: 38, onsiteToOfferPct: 32, offerAcceptPct: 81, targetCostPerHireUsd: 6200, complexityWeight: 1.1 },
  { roleFamily: 'operations', seniority: 'mid', targetTimeToFillDays: 30, sourcedToScreenPct: 32, screenToAssessmentPct: 60, assessmentToOnsitePct: 44, onsiteToOfferPct: 37, offerAcceptPct: 87, targetCostPerHireUsd: 3500, complexityWeight: 0.8 },
  { roleFamily: 'executive', seniority: 'vp', targetTimeToFillDays: 95, sourcedToScreenPct: 11, screenToAssessmentPct: 40, assessmentToOnsitePct: 32, onsiteToOfferPct: 28, offerAcceptPct: 75, targetCostPerHireUsd: 24500, complexityWeight: 2.4 },
];

export interface SourceChannelMetadata {
  channel: SourceChannel;
  label: string;
  typicalSpeedDays: number;
  baselineQualityScore: number;
  typicalCostTier: 'low' | 'medium' | 'high';
  recommendedWeight: number;
}

export const SOURCE_CHANNEL_CATALOG: readonly SourceChannelMetadata[] = [
  { channel: 'employee_referral', label: 'Employee Referrals', typicalSpeedDays: 24, baselineQualityScore: 4.5, typicalCostTier: 'low', recommendedWeight: 1.35 },
  { channel: 'linkedin_outbound', label: 'LinkedIn Outbound', typicalSpeedDays: 38, baselineQualityScore: 3.9, typicalCostTier: 'medium', recommendedWeight: 1.05 },
  { channel: 'github_sourcing', label: 'GitHub & OSS Sourcing', typicalSpeedDays: 41, baselineQualityScore: 4.3, typicalCostTier: 'low', recommendedWeight: 1.25 },
  { channel: 'inbound_career_site', label: 'Career Site Inbound', typicalSpeedDays: 33, baselineQualityScore: 3.4, typicalCostTier: 'low', recommendedWeight: 0.9 },
  { channel: 'talent_community', label: 'Warm Talent Community', typicalSpeedDays: 27, baselineQualityScore: 4.1, typicalCostTier: 'low', recommendedWeight: 1.15 },
  { channel: 'university_drive', label: 'Campus & University', typicalSpeedDays: 45, baselineQualityScore: 3.8, typicalCostTier: 'medium', recommendedWeight: 1.0 },
  { channel: 'job_board', label: 'External Job Boards', typicalSpeedDays: 36, baselineQualityScore: 3.1, typicalCostTier: 'medium', recommendedWeight: 0.8 },
  { channel: 'agency_partner', label: 'Executive / Agency Partner', typicalSpeedDays: 52, baselineQualityScore: 4.0, typicalCostTier: 'high', recommendedWeight: 0.95 },
];

export const STAGE_SLA_DEFAULTS: Record<string, { label: string; maxDays: number; severityThresholdMultiplier: number }> = {
  sourced: { label: 'Sourced -> Screen', maxDays: 5, severityThresholdMultiplier: 1.4 },
  screened: { label: 'Screen -> Assessment', maxDays: 6, severityThresholdMultiplier: 1.5 },
  assessment: { label: 'Assessment Review', maxDays: 4, severityThresholdMultiplier: 1.5 },
  onsite: { label: 'Onsite Loop -> Debrief', maxDays: 5, severityThresholdMultiplier: 1.3 },
  offer_extended: { label: 'Offer Decision Window', maxDays: 7, severityThresholdMultiplier: 1.35 },
};

export interface FunnelStageCounts {
  sourced: number;
  applied: number;
  screened: number;
  assessment: number;
  onsite: number;
  offerExtended: number;
  offerAccepted: number;
}

export interface FunnelConversionStep {
  stage: string;
  label: string;
  count: number;
  conversionFromPrevPct: number;
  cumulativeConversionPct: number;
  benchmarkPct: number;
  variancePct: number;
  status: 'outperforming' | 'on_track' | 'bottleneck';
}

export function lookupFunnelBenchmark(roleFamily: RoleFamily, seniority: SeniorityBand): FunnelStageBenchmark {
  const exact = RECRUITER_INDUSTRY_BENCHMARKS.find(
    (b) => b.roleFamily === roleFamily && b.seniority === seniority
  );
  if (exact) return exact;
  const familyFallback = RECRUITER_INDUSTRY_BENCHMARKS.find((b) => b.roleFamily === roleFamily);
  if (familyFallback) return familyFallback;
  return RECRUITER_INDUSTRY_BENCHMARKS[1]!;
}

export function computeStageConversionFunnel(
  counts: FunnelStageCounts,
  benchmark: FunnelStageBenchmark
): FunnelConversionStep[] {
  const topOfFunnel = Math.max(1, counts.sourced + counts.applied);
  const rawSteps: Array<{
    stage: string;
    label: string;
    count: number;
    prevCount: number;
    benchPct: number;
  }> = [
    { stage: 'top_of_funnel', label: 'Sourced & Applied', count: counts.sourced + counts.applied, prevCount: topOfFunnel, benchPct: 100 },
    { stage: 'screened', label: 'Recruiter Screen', count: counts.screened, prevCount: topOfFunnel, benchPct: benchmark.sourcedToScreenPct },
    { stage: 'assessment', label: 'Technical / Case', count: counts.assessment, prevCount: Math.max(1, counts.screened), benchPct: benchmark.screenToAssessmentPct },
    { stage: 'onsite', label: 'Onsite Panel', count: counts.onsite, prevCount: Math.max(1, counts.assessment), benchPct: benchmark.assessmentToOnsitePct },
    { stage: 'offer_extended', label: 'Offer Extended', count: counts.offerExtended, prevCount: Math.max(1, counts.onsite), benchPct: benchmark.onsiteToOfferPct },
    { stage: 'offer_accepted', label: 'Offer Accepted', count: counts.offerAccepted, prevCount: Math.max(1, counts.offerExtended), benchPct: benchmark.offerAcceptPct },
  ];

  return rawSteps.map((step, index) => {
    const conv = index === 0 ? 100 : Math.min(100, Math.round((step.count / Math.max(1, step.prevCount)) * 1000) / 10);
    const cumulative = Math.min(100, Math.round((step.count / topOfFunnel) * 1000) / 10);
    const variance = Math.round((conv - step.benchPct) * 10) / 10;
    const status: FunnelConversionStep['status'] =
      variance >= 3 ? 'outperforming' : variance <= -6 ? 'bottleneck' : 'on_track';
    return {
      stage: step.stage,
      label: step.label,
      count: step.count,
      conversionFromPrevPct: conv,
      cumulativeConversionPct: cumulative,
      benchmarkPct: step.benchPct,
      variancePct: variance,
      status,
    };
  });
}

export interface TimeToFillForecast {
  requisitionId: string;
  elapsedDays: number;
  targetSlaDays: number;
  projectedTotalDaysP50: number;
  projectedTotalDaysP80: number;
  projectedFillDateIso: string;
  slaRiskLevel: 'healthy' | 'at_risk' | 'breached';
  remainingHeadcount: number;
  requiredWeeklyTopOfFunnel: number;
}

export function computeTimeToFillForecast(input: {
  requisitionId: string;
  openedAtIso: string;
  targetSlaDays: number;
  headcountTarget: number;
  headcountFilled: number;
  currentPipeline: FunnelStageCounts;
  benchmark: FunnelStageBenchmark;
  referenceIso?: string;
}): TimeToFillForecast {
  const refMs = new Date(input.referenceIso ?? nowIso()).getTime();
  const openedMs = new Date(input.openedAtIso).getTime();
  const elapsedDays = Math.max(0, Math.round((refMs - openedMs) / 86400000));
  const remainingHeadcount = Math.max(0, input.headcountTarget - input.headcountFilled);

  if (remainingHeadcount === 0) {
    return {
      requisitionId: input.requisitionId,
      elapsedDays,
      targetSlaDays: input.targetSlaDays,
      projectedTotalDaysP50: elapsedDays,
      projectedTotalDaysP80: elapsedDays,
      projectedFillDateIso: input.referenceIso ?? nowIso(),
      slaRiskLevel: 'healthy',
      remainingHeadcount: 0,
      requiredWeeklyTopOfFunnel: 0,
    };
  }

  const pipelineMomentum =
    input.currentPipeline.offerExtended * 0.8 +
    input.currentPipeline.onsite * 0.35 +
    input.currentPipeline.assessment * 0.14 +
    input.currentPipeline.screened * 0.06;

  const coverageRatio = Math.min(1.5, pipelineMomentum / remainingHeadcount);
  const remainingExpectedDays = Math.max(
    7,
    Math.round(input.benchmark.targetTimeToFillDays * (1.05 - Math.min(0.68, coverageRatio * 0.45)))
  );
  const projectedTotalDaysP50 = elapsedDays + remainingExpectedDays;
  const projectedTotalDaysP80 = Math.round(elapsedDays + remainingExpectedDays * 1.28);

  const slaRiskLevel: TimeToFillForecast['slaRiskLevel'] =
    elapsedDays > input.targetSlaDays
      ? 'breached'
      : projectedTotalDaysP50 > input.targetSlaDays
        ? 'at_risk'
        : 'healthy';

  const passThroughRate =
    (input.benchmark.sourcedToScreenPct / 100) *
    (input.benchmark.screenToAssessmentPct / 100) *
    (input.benchmark.assessmentToOnsitePct / 100) *
    (input.benchmark.onsiteToOfferPct / 100) *
    (input.benchmark.offerAcceptPct / 100);

  const candidatesNeeded = Math.ceil(remainingHeadcount / Math.max(0.005, passThroughRate));
  const weeksLeft = Math.max(2, remainingExpectedDays / 7);
  const requiredWeeklyTopOfFunnel = Math.max(1, Math.ceil(candidatesNeeded / weeksLeft));

  return {
    requisitionId: input.requisitionId,
    elapsedDays,
    targetSlaDays: input.targetSlaDays,
    projectedTotalDaysP50,
    projectedTotalDaysP80,
    projectedFillDateIso: addDays(input.openedAtIso, projectedTotalDaysP50),
    slaRiskLevel,
    remainingHeadcount,
    requiredWeeklyTopOfFunnel,
  };
}

export interface SourceRoiMetrics {
  channel: SourceChannel;
  label: string;
  sourced: number;
  screens: number;
  onsites: number;
  offers: number;
  hires: number;
  spendUsd: number;
  costPerHireUsd: number;
  costPerScreenUsd: number;
  screenYieldPct: number;
  hireYieldPct: number;
  qualityScoreAvg: number;
  retention90dRate: number;
  compositeRoiScore: number;
}

export function computeSourceRoiMatrix(
  records: ReadonlyArray<{
    sourceChannel: SourceChannel;
    candidatesSourced: number;
    qualifiedScreens: number;
    onsitesReached: number;
    offersExtended: number;
    hiresAccepted: number;
    spendUsd: number;
    qualityScoreAvg: number;
    retention90dRate: number;
  }>,
  attributionModel: AttributionModel = 'linear'
): SourceRoiMetrics[] {
  const modelMultipliers: Record<AttributionModel, number> = {
    first_touch: 1.08,
    last_touch: 0.96,
    linear: 1.0,
    time_decay: 1.04,
    u_shaped: 1.06,
  };
  const mult = modelMultipliers[attributionModel];
  const grouped = new Map<SourceChannel, {
    sourced: number;
    screens: number;
    onsites: number;
    offers: number;
    hires: number;
    spendUsd: number;
    qualityWeightedSum: number;
    retentionWeightedSum: number;
    weightDenom: number;
  }>();

  for (const row of records) {
    const existing = grouped.get(row.sourceChannel) ?? {
      sourced: 0,
      screens: 0,
      onsites: 0,
      offers: 0,
      hires: 0,
      spendUsd: 0,
      qualityWeightedSum: 0,
      retentionWeightedSum: 0,
      weightDenom: 0,
    };
    const w = Math.max(1, row.candidatesSourced);
    existing.sourced += row.candidatesSourced;
    existing.screens += row.qualifiedScreens;
    existing.onsites += row.onsitesReached;
    existing.offers += row.offersExtended;
    existing.hires += row.hiresAccepted;
    existing.spendUsd += row.spendUsd;
    existing.qualityWeightedSum += row.qualityScoreAvg * w;
    existing.retentionWeightedSum += row.retention90dRate * w;
    existing.weightDenom += w;
    grouped.set(row.sourceChannel, existing);
  }

  const out: SourceRoiMetrics[] = [];
  for (const [channel, agg] of grouped.entries()) {
    const meta = SOURCE_CHANNEL_CATALOG.find((c) => c.channel === channel);
    const label = meta?.label ?? channel;
    const weightedHires = Math.round(agg.hires * mult * 100) / 100;
    const costPerHireUsd = weightedHires > 0 ? Math.round(agg.spendUsd / weightedHires) : Math.round(agg.spendUsd);
    const costPerScreenUsd = agg.screens > 0 ? Math.round(agg.spendUsd / agg.screens) : Math.round(agg.spendUsd);
    const screenYieldPct = agg.sourced > 0 ? Math.round((agg.screens / agg.sourced) * 1000) / 10 : 0;
    const hireYieldPct = agg.sourced > 0 ? Math.round((agg.hires / agg.sourced) * 1000) / 10 : 0;
    const qualityScoreAvg = agg.weightDenom > 0 ? Math.round((agg.qualityWeightedSum / agg.weightDenom) * 100) / 100 : 0;
    const retention90dRate = agg.weightDenom > 0 ? Math.round((agg.retentionWeightedSum / agg.weightDenom) * 10) / 10 : 100;

    const efficiencyScore = costPerHireUsd > 0 ? Math.min(40, (6500 / costPerHireUsd) * 25) : 35;
    const qualityComponent = (qualityScoreAvg / 5) * 35;
    const yieldComponent = Math.min(25, hireYieldPct * 5 + screenYieldPct * 0.2);
    const compositeRoiScore = Math.round(Math.min(100, efficiencyScore + qualityComponent + yieldComponent) * 10) / 10;

    out.push({
      channel,
      label,
      sourced: agg.sourced,
      screens: agg.screens,
      onsites: agg.onsites,
      offers: agg.offers,
      hires: agg.hires,
      spendUsd: Math.round(agg.spendUsd),
      costPerHireUsd,
      costPerScreenUsd,
      screenYieldPct,
      hireYieldPct,
      qualityScoreAvg,
      retention90dRate,
      compositeRoiScore,
    });
  }

  return out.sort((a, b) => b.compositeRoiScore - a.compositeRoiScore);
}

export function computeRecruiterWorkloadScore(input: {
  activeRequisitions: ReadonlyArray<{ complexityWeight: number; priority: RequisitionPriority; headcountRemaining: number }>;
  weeklyCapacityHours: number;
  maxReqLoadPoints: number;
}): { loadPoints: number; utilizationPct: number; band: 'underutilized' | 'balanced' | 'stretched' | 'overloaded' } {
  const priorityMultipliers: Record<RequisitionPriority, number> = {
    p0_critical: 1.4,
    p1_high: 1.15,
    p2: 1.0,
    p3_low: 0.8,
  };
  let loadPoints = 0;
  for (const req of input.activeRequisitions) {
    const hcFactor = 1 + Math.max(0, req.headcountRemaining - 1) * 0.35;
    loadPoints += req.complexityWeight * priorityMultipliers[req.priority] * hcFactor;
  }
  const roundedLoad = Math.round(loadPoints * 100) / 100;
  const capacityFactor = Math.max(0.5, input.weeklyCapacityHours / 40);
  const effectiveMax = Math.max(1, input.maxReqLoadPoints * capacityFactor);
  const utilizationPct = Math.round((roundedLoad / effectiveMax) * 1000) / 10;

  const band: 'underutilized' | 'balanced' | 'stretched' | 'overloaded' =
    utilizationPct < 65
      ? 'underutilized'
      : utilizationPct <= 90
        ? 'balanced'
        : utilizationPct <= 110
          ? 'stretched'
          : 'overloaded';

  return { loadPoints: roundedLoad, utilizationPct, band };
}

export function formatRecruiterCsvReport(
  rows: ReadonlyArray<{
    reqCode: string;
    title: string;
    department: string;
    seniority: string;
    status: string;
    elapsedDays: number;
    targetSlaDays: number;
    projectedTotalDaysP50: number;
    slaRiskLevel: string;
    hires: number;
    target: number;
  }>
): string {
  const header = [
    'req_code',
    'title',
    'department',
    'seniority',
    'status',
    'elapsed_days',
    'target_sla_days',
    'projected_ttf_p50_days',
    'sla_risk',
    'hires_filled',
    'headcount_target',
  ].join(',');

  const escapeCsv = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };

  const lines = rows.map((r) =>
    [
      r.reqCode,
      r.title,
      r.department,
      r.seniority,
      r.status,
      r.elapsedDays,
      r.targetSlaDays,
      r.projectedTotalDaysP50,
      r.slaRiskLevel,
      r.hires,
      r.target,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [header, ...lines].join('\n');
}
