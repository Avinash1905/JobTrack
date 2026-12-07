import { addDays, nowIso } from '@jobtrack/shared';
import type {
  AttributionModel,
  CapacityPlanRow,
  PipelineSnapshotRow,
  RequisitionPriority,
  RequisitionRecord,
  RoleFamily,
  Seniority,
  SourceAttributionRow,
  SourceChannel,
} from './recruiter-metrics.types.js';

export interface RoleBenchmarkSpec {
  roleFamily: RoleFamily;
  seniority: Seniority;
  targetTimeToFillDays: number;
  sourcedToScreenPct: number;
  screenToAssessmentPct: number;
  assessmentToOnsitePct: number;
  onsiteToOfferPct: number;
  offerAcceptPct: number;
  targetCostPerHireUsd: number;
  complexityWeight: number;
}

export const ENGINE_ROLE_BENCHMARKS: readonly RoleBenchmarkSpec[] = [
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

export const STAGE_SLA_RULES: Record<string, { label: string; expectedDays: number; criticalDays: number }> = {
  sourced: { label: 'Sourced -> Screen', expectedDays: 5, criticalDays: 9 },
  screened: { label: 'Screen -> Assessment', expectedDays: 6, criticalDays: 10 },
  assessment: { label: 'Assessment Grading', expectedDays: 4, criticalDays: 7 },
  onsite: { label: 'Onsite Loop -> Debrief', expectedDays: 5, criticalDays: 8 },
  offer_extended: { label: 'Offer Decision Window', expectedDays: 7, criticalDays: 12 },
};

export interface FunnelStepResult {
  stage: string;
  label: string;
  count: number;
  stepConversionPct: number;
  cumulativeConversionPct: number;
  benchmarkPct: number;
  variancePct: number;
  zScoreAnomaly: number;
  healthStatus: 'outperforming' | 'healthy' | 'warning' | 'bottleneck';
}

export interface RequisitionHealthForecast {
  requisitionId: string;
  reqCode: string;
  title: string;
  department: string;
  elapsedDays: number;
  targetSlaDays: number;
  projectedP50Days: number;
  projectedP80Days: number;
  projectedP90Days: number;
  projectedFillDateIso: string;
  slaRiskLevel: 'healthy' | 'at_risk' | 'breached';
  pipelineCoverageScore: number;
  weeklySourcingQuotaNeeded: number;
  bottleneckStage: string | null;
}

export interface SourceRoiSummary {
  channel: SourceChannel;
  attributionModel: AttributionModel;
  candidatesSourced: number;
  qualifiedScreens: number;
  onsitesReached: number;
  offersExtended: number;
  hiresAccepted: number;
  attributedHires: number;
  spendUsd: number;
  costPerHireUsd: number;
  costPerQualifiedScreenUsd: number;
  screenPassRatePct: number;
  hireYieldPct: number;
  offerAcceptRatePct: number;
  qualityScoreAvg: number;
  retention90dRate: number;
  compositeRoiScore: number;
  recommendedBudgetShift: 'increase' | 'maintain' | 'reallocate';
}

export interface CapacityRebalanceAction {
  fromRecruiterEmail: string;
  fromRecruiterName: string;
  toRecruiterEmail: string;
  toRecruiterName: string;
  suggestedLoadPointsToMove: number;
  fromUtilizationAfterPct: number;
  toUtilizationAfterPct: number;
  rationale: string;
}

export interface CapacityForecastReport {
  totalRecruiters: number;
  totalLoadPoints: number;
  totalMaxLoadPoints: number;
  orgUtilizationPct: number;
  overloadedCount: number;
  underutilizedCount: number;
  members: Array<{
    recruiterName: string;
    recruiterEmail: string;
    podName: string;
    activeReqCount: number;
    currentLoadPoints: number;
    maxReqLoadPoints: number;
    utilizationPct: number;
    avgFeedbackTurnaroundHours: number;
    band: 'underutilized' | 'balanced' | 'stretched' | 'overloaded';
  }>;
  rebalanceRecommendations: CapacityRebalanceAction[];
}

export function resolveBenchmark(roleFamily: RoleFamily, seniority: Seniority): RoleBenchmarkSpec {
  const exact = ENGINE_ROLE_BENCHMARKS.find(
    (b) => b.roleFamily === roleFamily && b.seniority === seniority
  );
  if (exact) return exact;
  const familyMatch = ENGINE_ROLE_BENCHMARKS.find((b) => b.roleFamily === roleFamily);
  if (familyMatch) return familyMatch;
  return ENGINE_ROLE_BENCHMARKS[1]!;
}

export function computeAggregatedFunnel(
  snapshots: readonly PipelineSnapshotRow[],
  roleFamily: RoleFamily,
  seniority: Seniority
): {
  totals: {
    sourced: number;
    applied: number;
    screened: number;
    assessment: number;
    onsite: number;
    offerExtended: number;
    offerAccepted: number;
    offerDeclined: number;
    rejected: number;
    withdrawn: number;
  };
  steps: FunnelStepResult[];
  offerAcceptanceRatePct: number;
  dropOffLeaderStage: string | null;
} {
  const totals = {
    sourced: 0,
    applied: 0,
    screened: 0,
    assessment: 0,
    onsite: 0,
    offerExtended: 0,
    offerAccepted: 0,
    offerDeclined: 0,
    rejected: 0,
    withdrawn: 0,
  };

  // Take latest snapshot per requisition so multi-date snapshots do not double count active funnel headcount
  const latestByReq = new Map<string, PipelineSnapshotRow>();
  for (const snap of snapshots) {
    const prev = latestByReq.get(snap.requisition_id);
    if (!prev || snap.snapshot_date > prev.snapshot_date) {
      latestByReq.set(snap.requisition_id, snap);
    }
  }

  for (const snap of latestByReq.values()) {
    totals.sourced += snap.sourced_count;
    totals.applied += snap.applied_count;
    totals.screened += snap.screened_count;
    totals.assessment += snap.assessment_count;
    totals.onsite += snap.onsite_count;
    totals.offerExtended += snap.offer_extended_count;
    totals.offerAccepted += snap.offer_accepted_count;
    totals.offerDeclined += snap.offer_declined_count;
    totals.rejected += snap.rejected_count;
    totals.withdrawn += snap.withdrawn_count;
  }

  const bench = resolveBenchmark(roleFamily, seniority);
  const top = Math.max(1, totals.sourced + totals.applied);

  const stageSpecs: Array<{
    stage: string;
    label: string;
    count: number;
    prevCount: number;
    benchPct: number;
  }> = [
    { stage: 'top_of_funnel', label: 'Sourced + Applied', count: totals.sourced + totals.applied, prevCount: top, benchPct: 100 },
    { stage: 'screened', label: 'Recruiter Screen', count: totals.screened, prevCount: top, benchPct: bench.sourcedToScreenPct },
    { stage: 'assessment', label: 'Technical / Case', count: totals.assessment, prevCount: Math.max(1, totals.screened), benchPct: bench.screenToAssessmentPct },
    { stage: 'onsite', label: 'Onsite Loop', count: totals.onsite, prevCount: Math.max(1, totals.assessment), benchPct: bench.assessmentToOnsitePct },
    { stage: 'offer_extended', label: 'Offer Extended', count: totals.offerExtended, prevCount: Math.max(1, totals.onsite), benchPct: bench.onsiteToOfferPct },
    { stage: 'offer_accepted', label: 'Offer Accepted', count: totals.offerAccepted, prevCount: Math.max(1, totals.offerExtended), benchPct: bench.offerAcceptPct },
  ];

  let worstDropVariance = 0;
  let dropOffLeaderStage: string | null = null;

  const steps: FunnelStepResult[] = stageSpecs.map((spec, idx) => {
    const conv = idx === 0 ? 100 : Math.min(100, Math.round((spec.count / Math.max(1, spec.prevCount)) * 1000) / 10);
    const cum = Math.min(100, Math.round((spec.count / top) * 1000) / 10);
    const variance = Math.round((conv - spec.benchPct) * 10) / 10;

    // Binomial standard error z-score for conversion anomaly detection
    const p = Math.max(0.01, Math.min(0.99, spec.benchPct / 100));
    const n = Math.max(1, spec.prevCount);
    const se = Math.sqrt((p * (1 - p)) / n) * 100;
    const zScoreAnomaly = idx === 0 ? 0 : Math.round((variance / Math.max(1.5, se)) * 100) / 100;

    let healthStatus: FunnelStepResult['healthStatus'] = 'healthy';
    if (idx > 0) {
      if (variance >= 4) healthStatus = 'outperforming';
      else if (variance <= -8 || zScoreAnomaly <= -1.96) healthStatus = 'bottleneck';
      else if (variance <= -3.5) healthStatus = 'warning';

      if (variance < worstDropVariance) {
        worstDropVariance = variance;
        dropOffLeaderStage = spec.stage;
      }
    }

    return {
      stage: spec.stage,
      label: spec.label,
      count: spec.count,
      stepConversionPct: conv,
      cumulativeConversionPct: cum,
      benchmarkPct: spec.benchPct,
      variancePct: variance,
      zScoreAnomaly,
      healthStatus,
    };
  });

  const offerDenom = Math.max(1, totals.offerAccepted + totals.offerDeclined);
  const offerAcceptanceRatePct =
    totals.offerAccepted + totals.offerDeclined > 0
      ? Math.round((totals.offerAccepted / offerDenom) * 1000) / 10
      : totals.offerExtended > 0
        ? Math.round((totals.offerAccepted / totals.offerExtended) * 1000) / 10
        : 0;

  return {
    totals,
    steps,
    offerAcceptanceRatePct,
    dropOffLeaderStage,
  };
}

export function forecastRequisitionTimeToFill(
  req: RequisitionRecord,
  latestSnapshot: PipelineSnapshotRow | undefined,
  referenceIso = nowIso()
): RequisitionHealthForecast {
  const bench = resolveBenchmark(req.roleFamily, req.seniority);
  const openedMs = new Date(req.openedAt).getTime();
  const refMs = new Date(referenceIso).getTime();
  const elapsedDays = Math.max(0, Math.round((refMs - openedMs) / 86400000));
  const remaining = Math.max(0, req.headcountTarget - req.headcountFilled);

  if (req.status === 'filled' || remaining === 0) {
    const filledMs = req.filledAt ? new Date(req.filledAt).getTime() : refMs;
    const finalDays = Math.max(1, Math.round((filledMs - openedMs) / 86400000));
    return {
      requisitionId: req.id,
      reqCode: req.reqCode,
      title: req.title,
      department: req.department,
      elapsedDays: finalDays,
      targetSlaDays: req.targetSlaDays,
      projectedP50Days: finalDays,
      projectedP80Days: finalDays,
      projectedP90Days: finalDays,
      projectedFillDateIso: req.filledAt ?? referenceIso,
      slaRiskLevel: finalDays > req.targetSlaDays ? 'breached' : 'healthy',
      pipelineCoverageScore: 100,
      weeklySourcingQuotaNeeded: 0,
      bottleneckStage: null,
    };
  }

  const offers = latestSnapshot?.offer_extended_count ?? 0;
  const onsites = latestSnapshot?.onsite_count ?? 0;
  const assessments = latestSnapshot?.assessment_count ?? 0;
  const screens = latestSnapshot?.screened_count ?? 0;

  const expectedYield =
    offers * 0.78 +
    onsites * (bench.onsiteToOfferPct / 100) * (bench.offerAcceptPct / 100) +
    assessments * (bench.assessmentToOnsitePct / 100) * (bench.onsiteToOfferPct / 100) * 0.8 +
    screens * 0.05;

  const pipelineCoverageScore = Math.round(Math.min(100, (expectedYield / remaining) * 100));
  const priorityAcceleration: Record<RequisitionPriority, number> = {
    p0_critical: 0.84,
    p1_high: 0.94,
    p2: 1.0,
    p3_low: 1.12,
  };

  const baseRemaining = bench.targetTimeToFillDays * priorityAcceleration[req.priority];
  const coverageReduction = Math.min(0.65, (pipelineCoverageScore / 100) * 0.55);
  const p50Remaining = Math.max(5, Math.round(baseRemaining * (1.05 - coverageReduction)));
  const projectedP50Days = elapsedDays + p50Remaining;
  const projectedP80Days = Math.round(elapsedDays + p50Remaining * 1.27);
  const projectedP90Days = Math.round(elapsedDays + p50Remaining * 1.48);

  const slaRiskLevel: RequisitionHealthForecast['slaRiskLevel'] =
    elapsedDays > req.targetSlaDays
      ? 'breached'
      : projectedP50Days > req.targetSlaDays
        ? 'at_risk'
        : 'healthy';

  const endToEndRate =
    (bench.sourcedToScreenPct / 100) *
    (bench.screenToAssessmentPct / 100) *
    (bench.assessmentToOnsitePct / 100) *
    (bench.onsiteToOfferPct / 100) *
    (bench.offerAcceptPct / 100);

  const neededCandidates = Math.max(0, Math.ceil((remaining - expectedYield * 0.6) / Math.max(0.004, endToEndRate)));
  const weeksRemaining = Math.max(2, p50Remaining / 7);
  const weeklySourcingQuotaNeeded = Math.max(0, Math.ceil(neededCandidates / weeksRemaining));

  let bottleneckStage: string | null = null;
  if (latestSnapshot) {
    const stageDays = JSON.parse(latestSnapshot.median_stage_days_json || '{}') as Record<string, number>;
    let worstRatio = 1.0;
    for (const [stage, days] of Object.entries(stageDays)) {
      const rule = STAGE_SLA_RULES[stage];
      if (rule && days / rule.expectedDays > worstRatio) {
        worstRatio = days / rule.expectedDays;
        bottleneckStage = stage;
      }
    }
  }

  return {
    requisitionId: req.id,
    reqCode: req.reqCode,
    title: req.title,
    department: req.department,
    elapsedDays,
    targetSlaDays: req.targetSlaDays,
    projectedP50Days,
    projectedP80Days,
    projectedP90Days,
    projectedFillDateIso: addDays(req.openedAt, projectedP50Days),
    slaRiskLevel,
    pipelineCoverageScore,
    weeklySourcingQuotaNeeded,
    bottleneckStage,
  };
}

export function detectStageSlaBreaches(
  req: RequisitionRecord,
  snapshot: PipelineSnapshotRow
): Array<{
  stageName: string;
  expectedDays: number;
  actualDays: number;
  severity: 'warning' | 'breach' | 'critical';
  impactedCandidates: number;
  remediationAction: string;
}> {
  const stageDays = JSON.parse(snapshot.median_stage_days_json || '{}') as Record<string, number>;
  const stageCounts: Record<string, number> = {
    sourced: snapshot.sourced_count,
    screened: snapshot.screened_count,
    assessment: snapshot.assessment_count,
    onsite: snapshot.onsite_count,
    offer_extended: snapshot.offer_extended_count,
  };

  const breaches: Array<{
    stageName: string;
    expectedDays: number;
    actualDays: number;
    severity: 'warning' | 'breach' | 'critical';
    impactedCandidates: number;
    remediationAction: string;
  }> = [];

  for (const [stage, rule] of Object.entries(STAGE_SLA_RULES)) {
    const actual = stageDays[stage];
    if (typeof actual !== 'number' || actual <= rule.expectedDays) continue;

    const severity: 'warning' | 'breach' | 'critical' =
      actual >= rule.criticalDays
        ? 'critical'
        : actual >= rule.expectedDays * 1.25
          ? 'breach'
          : 'warning';

    const impacted = Math.max(1, stageCounts[stage] ?? 1);
    const remediationByStage: Record<string, string> = {
      sourced: `Escalate outbound SLA on ${req.reqCode}; assign 2nd sourcer or refresh search strings.`,
      screened: `Auto-send self-scheduling links and batch recruiter screen slots for ${impacted} candidates.`,
      assessment: `Ping engineering grading pool to clear ${impacted} overdue technical reviews within 24h.`,
      onsite: `Schedule immediate 30-min hiring committee debrief for ${req.title}.`,
      offer_extended: `Trigger hiring manager exec check-in call and verify comp competitiveness.`,
    };

    breaches.push({
      stageName: stage,
      expectedDays: rule.expectedDays,
      actualDays: Math.round(actual * 10) / 10,
      severity,
      impactedCandidates: impacted,
      remediationAction: remediationByStage[stage] ?? `Review SLA delay in ${stage} for ${req.reqCode}.`,
    });
  }

  return breaches;
}

export function computeMultiTouchSourceRoi(
  rows: readonly SourceAttributionRow[],
  model: AttributionModel
): SourceRoiSummary[] {
  const modelWeights: Record<AttributionModel, number> = {
    first_touch: 1.07,
    last_touch: 0.96,
    linear: 1.0,
    time_decay: 1.04,
    u_shaped: 1.06,
  };
  const weightMult = modelWeights[model];

  const byChannel = new Map<
    SourceChannel,
    {
      sourced: number;
      screens: number;
      onsites: number;
      offers: number;
      hires: number;
      spend: number;
      qualitySum: number;
      retentionSum: number;
      weightSum: number;
    }
  >();

  for (const row of rows) {
    const acc = byChannel.get(row.source_channel) ?? {
      sourced: 0,
      screens: 0,
      onsites: 0,
      offers: 0,
      hires: 0,
      spend: 0,
      qualitySum: 0,
      retentionSum: 0,
      weightSum: 0,
    };
    const w = Math.max(1, row.candidates_sourced);
    acc.sourced += row.candidates_sourced;
    acc.screens += row.qualified_screens;
    acc.onsites += row.onsites_reached;
    acc.offers += row.offers_extended;
    acc.hires += row.hires_accepted;
    acc.spend += row.spend_usd;
    acc.qualitySum += row.quality_score_avg * w;
    acc.retentionSum += row.retention_90d_rate * w;
    acc.weightSum += w;
    byChannel.set(row.source_channel, acc);
  }

  const summaries: SourceRoiSummary[] = [];
  for (const [channel, agg] of byChannel.entries()) {
    const attributedHires = Math.round(agg.hires * weightMult * 100) / 100;
    const costPerHireUsd = attributedHires > 0 ? Math.round(agg.spend / attributedHires) : Math.round(agg.spend);
    const costPerQualifiedScreenUsd = agg.screens > 0 ? Math.round(agg.spend / agg.screens) : Math.round(agg.spend);
    const screenPassRatePct = agg.sourced > 0 ? Math.round((agg.screens / agg.sourced) * 1000) / 10 : 0;
    const hireYieldPct = agg.sourced > 0 ? Math.round((agg.hires / agg.sourced) * 1000) / 10 : 0;
    const offerAcceptRatePct = agg.offers > 0 ? Math.round((agg.hires / agg.offers) * 1000) / 10 : 0;
    const qualityScoreAvg = agg.weightSum > 0 ? Math.round((agg.qualitySum / agg.weightSum) * 100) / 100 : 0;
    const retention90dRate = agg.weightSum > 0 ? Math.round((agg.retentionSum / agg.weightSum) * 10) / 10 : 100;

    const costScore = costPerHireUsd > 0 ? Math.min(35, (6500 / costPerHireUsd) * 22) : 32;
    const qualityScore = (qualityScoreAvg / 5) * 35;
    const retentionScore = (retention90dRate / 100) * 15;
    const yieldScore = Math.min(15, hireYieldPct * 3.5 + screenPassRatePct * 0.15);
    const compositeRoiScore = Math.round(Math.min(100, costScore + qualityScore + retentionScore + yieldScore) * 10) / 10;

    const recommendedBudgetShift: SourceRoiSummary['recommendedBudgetShift'] =
      compositeRoiScore >= 72 ? 'increase' : compositeRoiScore >= 48 ? 'maintain' : 'reallocate';

    summaries.push({
      channel,
      attributionModel: model,
      candidatesSourced: agg.sourced,
      qualifiedScreens: agg.screens,
      onsitesReached: agg.onsites,
      offersExtended: agg.offers,
      hiresAccepted: agg.hires,
      attributedHires,
      spendUsd: Math.round(agg.spend),
      costPerHireUsd,
      costPerQualifiedScreenUsd,
      screenPassRatePct,
      hireYieldPct,
      offerAcceptRatePct,
      qualityScoreAvg,
      retention90dRate,
      compositeRoiScore,
      recommendedBudgetShift,
    });
  }

  return summaries.sort((a, b) => b.compositeRoiScore - a.compositeRoiScore);
}

export function buildCapacityForecastReport(plans: readonly CapacityPlanRow[]): CapacityForecastReport {
  const members = plans.map((p) => {
    const capFactor = Math.max(0.5, p.weekly_capacity_hours / 40);
    const effectiveMax = Math.max(1, p.max_req_load_points * capFactor);
    const util = Math.round((p.current_load_points / effectiveMax) * 1000) / 10;
    const band: 'underutilized' | 'balanced' | 'stretched' | 'overloaded' =
      util < 65 ? 'underutilized' : util <= 90 ? 'balanced' : util <= 110 ? 'stretched' : 'overloaded';

    return {
      recruiterName: p.recruiter_name,
      recruiterEmail: p.recruiter_email,
      podName: p.pod_name,
      activeReqCount: p.active_req_count,
      currentLoadPoints: p.current_load_points,
      maxReqLoadPoints: p.max_req_load_points,
      utilizationPct: util,
      avgFeedbackTurnaroundHours: p.avg_feedback_turnaround_hours,
      band,
    };
  });

  const totalLoadPoints = Math.round(members.reduce((s, m) => s + m.currentLoadPoints, 0) * 10) / 10;
  const totalMaxLoadPoints = Math.round(members.reduce((s, m) => s + m.maxReqLoadPoints, 0) * 10) / 10;
  const orgUtilizationPct =
    totalMaxLoadPoints > 0 ? Math.round((totalLoadPoints / totalMaxLoadPoints) * 1000) / 10 : 0;

  const overloaded = members.filter((m) => m.utilizationPct > 100).sort((a, b) => b.utilizationPct - a.utilizationPct);
  const underutilized = members.filter((m) => m.utilizationPct < 80).sort((a, b) => a.utilizationPct - b.utilizationPct);

  const rebalanceRecommendations: CapacityRebalanceAction[] = [];
  let receiverIdx = 0;

  for (const donor of overloaded) {
    const receiver = underutilized[receiverIdx];
    if (!receiver) break;
    const excessPoints = Math.max(1, donor.currentLoadPoints - donor.maxReqLoadPoints * 0.9);
    const receiverHeadroom = Math.max(0.5, receiver.maxReqLoadPoints * 0.85 - receiver.currentLoadPoints);
    const pointsToMove = Math.round(Math.min(excessPoints, receiverHeadroom, 4.0) * 10) / 10;
    if (pointsToMove < 0.8) {
      receiverIdx += 1;
      continue;
    }

    const fromAfter = Math.round(((donor.currentLoadPoints - pointsToMove) / Math.max(1, donor.maxReqLoadPoints)) * 1000) / 10;
    const toAfter = Math.round(((receiver.currentLoadPoints + pointsToMove) / Math.max(1, receiver.maxReqLoadPoints)) * 1000) / 10;

    rebalanceRecommendations.push({
      fromRecruiterEmail: donor.recruiterEmail,
      fromRecruiterName: donor.recruiterName,
      toRecruiterEmail: receiver.recruiterEmail,
      toRecruiterName: receiver.recruiterName,
      suggestedLoadPointsToMove: pointsToMove,
      fromUtilizationAfterPct: fromAfter,
      toUtilizationAfterPct: toAfter,
      rationale: `${donor.recruiterName} is at ${donor.utilizationPct}% load (${donor.avgFeedbackTurnaroundHours}h debrief turnaround). Transferring ${pointsToMove} complexity points to ${receiver.recruiterName} balances pod utilization.`,
    });
    receiverIdx += 1;
  }

  return {
    totalRecruiters: members.length,
    totalLoadPoints,
    totalMaxLoadPoints,
    orgUtilizationPct,
    overloadedCount: overloaded.length,
    underutilizedCount: underutilized.length,
    members,
    rebalanceRecommendations,
  };
}

export function computeWeeklyVelocityTrend(
  snapshots: readonly PipelineSnapshotRow[]
): Array<{
  snapshotDate: string;
  applied: number;
  screened: number;
  onsites: number;
  offers: number;
  hires: number;
  rollingMomentumScore: number;
}> {
  const byDate = new Map<string, { applied: number; screened: number; onsites: number; offers: number; hires: number }>();
  for (const s of snapshots) {
    const entry = byDate.get(s.snapshot_date) ?? { applied: 0, screened: 0, onsites: 0, offers: 0, hires: 0 };
    entry.applied += s.applied_count;
    entry.screened += s.screened_count;
    entry.onsites += s.onsite_count;
    entry.offers += s.offer_extended_count;
    entry.hires += s.offer_accepted_count;
    byDate.set(s.snapshot_date, entry);
  }

  const sortedDates = Array.from(byDate.keys()).sort();
  return sortedDates.map((date, idx) => {
    const cur = byDate.get(date)!;
    const prev = idx > 0 ? byDate.get(sortedDates[idx - 1]!) : undefined;
    const curPoints = cur.screened * 1 + cur.onsites * 3 + cur.offers * 6 + cur.hires * 10;
    const prevPoints = prev ? prev.screened * 1 + prev.onsites * 3 + prev.offers * 6 + prev.hires * 10 : curPoints;
    const deltaRatio = prevPoints > 0 ? (curPoints - prevPoints) / prevPoints : 0;
    const rollingMomentumScore = Math.round(Math.max(0, Math.min(100, 50 + deltaRatio * 100)) * 10) / 10;

    return {
      snapshotDate: date,
      applied: cur.applied,
      screened: cur.screened,
      onsites: cur.onsites,
      offers: cur.offers,
      hires: cur.hires,
      rollingMomentumScore,
    };
  });
}
