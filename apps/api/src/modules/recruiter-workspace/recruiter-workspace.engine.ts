import type {
  FunnelStageMetric,
  PanelRecommendation,
  PanelScorecardRow,
  PipelineCandidateRow,
  PipelineStage,
  RequisitionRow,
  ShortlistRankedCandidate,
  SourceChannel,
  SourceRoiMetric,
} from './recruiter-workspace.types.js';

const STAGE_SLA_HOURS: Record<PipelineStage, number> = {
  sourced: 72,
  applied: 48,
  recruiter_screen: 72,
  hiring_manager: 72,
  technical_loop: 120,
  final_panel: 72,
  offer: 120,
  hired: 0,
  rejected: 0,
  withdrawn: 0,
};

const SOURCE_COST_BASELINE_USD: Record<SourceChannel, number> = {
  referral: 1850,
  github_sourcing: 2400,
  linkedin_outbound: 3200,
  internal_transfer: 650,
  talent_pool: 900,
  direct: 1450,
  campus: 2100,
  agency: 18500,
};

const SOURCE_QUALITY_PRIOR: Record<SourceChannel, number> = {
  referral: 12,
  internal_transfer: 11,
  talent_pool: 10,
  github_sourcing: 9,
  campus: 7,
  linkedin_outbound: 6,
  agency: 5,
  direct: 4,
};

const RECOMMENDATION_VALUE: Record<PanelRecommendation, number> = {
  strong_hire: 5,
  hire: 4,
  lean_hire: 3.1,
  lean_no: 2,
  no_hire: 1,
};

export interface ConsensusCalibrationSummary {
  candidateId: string;
  panelistCount: number;
  weightedCompetencyScore: number;
  weightedRecommendationScore: number;
  varianceIndex: number;
  splitVoteDetected: boolean;
  suggestedDecision: 'pending' | 'strong_hire' | 'hire' | 'hold_for_debrief' | 'no_hire';
  competencyBreakdown: {
    technicalAvg: number;
    problemSolvingAvg: number;
    communicationAvg: number;
    ownershipAvg: number;
  };
  outlierPanelists: Array<{
    panelistName: string;
    roundType: string;
    deviationFromMean: number;
    recommendation: PanelRecommendation;
  }>;
}

export interface RequisitionForecastResult {
  requisitionId: string;
  reqCode: string;
  remainingHeadcount: number;
  activePipelineCount: number;
  expectedHiresFromCurrentPipeline: number;
  pipelineGapCount: number;
  estimatedDaysToFill: number;
  projectedFillDateIso: string;
  onTrackForTargetDate: boolean;
  recommendations: string[];
}

export function getDefaultSlaHoursForStage(stage: PipelineStage): number {
  return STAGE_SLA_HOURS[stage] ?? 72;
}

export function analyzeCommitteeConsensus(
  candidateId: string,
  scorecards: readonly PanelScorecardRow[]
): ConsensusCalibrationSummary {
  if (scorecards.length === 0) {
    return {
      candidateId,
      panelistCount: 0,
      weightedCompetencyScore: 0,
      weightedRecommendationScore: 0,
      varianceIndex: 0,
      splitVoteDetected: false,
      suggestedDecision: 'pending',
      competencyBreakdown: {
        technicalAvg: 0,
        problemSolvingAvg: 0,
        communicationAvg: 0,
        ownershipAvg: 0,
      },
      outlierPanelists: [],
    };
  }

  let weightSum = 0;
  let weightedCompSum = 0;
  let weightedRecSum = 0;
  let techSum = 0;
  let psSum = 0;
  let commSum = 0;
  let ownSum = 0;
  let hasStrongYes = false;
  let hasNo = false;

  const panelTotals: Array<{ row: PanelScorecardRow; composite: number }> = [];

  for (const row of scorecards) {
    const w = Math.max(0.5, Math.min(2.0, row.calibration_weight));
    const composite =
      row.technical_score * 0.35 +
      row.problem_solving_score * 0.3 +
      row.ownership_score * 0.2 +
      row.communication_score * 0.15;

    weightSum += w;
    weightedCompSum += composite * w;
    weightedRecSum += RECOMMENDATION_VALUE[row.recommendation] * w;
    techSum += row.technical_score;
    psSum += row.problem_solving_score;
    commSum += row.communication_score;
    ownSum += row.ownership_score;

    if (row.recommendation === 'strong_hire') hasStrongYes = true;
    if (row.recommendation === 'no_hire' || row.recommendation === 'lean_no') hasNo = true;

    panelTotals.push({ row, composite });
  }

  const meanComp = weightedCompSum / weightSum;
  const meanRec = weightedRecSum / weightSum;
  const variance =
    panelTotals.reduce((acc, p) => acc + Math.pow(p.composite - meanComp, 2), 0) /
    panelTotals.length;
  const stdDev = Math.sqrt(variance);
  const splitVoteDetected = (hasStrongYes && hasNo) || stdDev >= 0.9;

  const outlierPanelists = panelTotals
    .map((item) => ({
      panelistName: item.row.panelist_name,
      roundType: item.row.round_type,
      deviationFromMean: Number((item.composite - meanComp).toFixed(2)),
      recommendation: item.row.recommendation,
    }))
    .filter((o) => Math.abs(o.deviationFromMean) >= 0.85);

  let suggestedDecision: ConsensusCalibrationSummary['suggestedDecision'] = 'hold_for_debrief';
  if (scorecards.length < 2) {
    suggestedDecision = 'pending';
  } else if (splitVoteDetected) {
    suggestedDecision = 'hold_for_debrief';
  } else if (meanRec >= 4.4 && meanComp >= 4.2) {
    suggestedDecision = 'strong_hire';
  } else if (meanRec >= 3.55 && meanComp >= 3.45) {
    suggestedDecision = 'hire';
  } else if (meanRec < 2.6) {
    suggestedDecision = 'no_hire';
  }

  const count = scorecards.length;
  return {
    candidateId,
    panelistCount: count,
    weightedCompetencyScore: Number(meanComp.toFixed(2)),
    weightedRecommendationScore: Number(meanRec.toFixed(2)),
    varianceIndex: Number(stdDev.toFixed(3)),
    splitVoteDetected,
    suggestedDecision,
    competencyBreakdown: {
      technicalAvg: Number((techSum / count).toFixed(2)),
      problemSolvingAvg: Number((psSum / count).toFixed(2)),
      communicationAvg: Number((commSum / count).toFixed(2)),
      ownershipAvg: Number((ownSum / count).toFixed(2)),
    },
    outlierPanelists,
  };
}

export function rankCandidateShortlist(
  candidates: readonly PipelineCandidateRow[],
  scorecardsByCandidate: ReadonlyMap<string, readonly PanelScorecardRow[]>,
  requisition: RequisitionRow,
  nowMs = Date.now()
): ShortlistRankedCandidate[] {
  const ranked: ShortlistRankedCandidate[] = [];

  for (const cand of candidates) {
    if (cand.stage === 'rejected' || cand.stage === 'withdrawn' || cand.stage === 'hired') {
      continue;
    }

    const cards = scorecardsByCandidate.get(cand.id) ?? [];
    const consensus = analyzeCommitteeConsensus(cand.id, cards);
    const panelNormalized = cards.length > 0 ? (consensus.weightedCompetencyScore / 5) * 100 : cand.match_score * 0.85;
    const sourceBoost = SOURCE_QUALITY_PRIOR[cand.source_channel] ?? 4;

    const deadlineMs = new Date(cand.sla_deadline_at).getTime();
    const hoursLeft = (deadlineMs - nowMs) / 3_600_000;
    let slaUrgencyBoost = 0;
    const riskFlags: string[] = [];

    if (hoursLeft < 0) {
      slaUrgencyBoost = 8;
      riskFlags.push(`SLA breached by ${Math.abs(Math.round(hoursLeft))}h`);
    } else if (hoursLeft <= 24) {
      slaUrgencyBoost = 5;
      riskFlags.push('SLA due within 24h');
    }

    if (cand.expected_comp !== null && cand.expected_comp > requisition.comp_band_max) {
      const overPct = Math.round(((cand.expected_comp - requisition.comp_band_max) / Math.max(1, requisition.comp_band_max)) * 100);
      riskFlags.push(`Expected comp +${overPct}% above band max`);
    }

    if (cand.notice_period_days >= 60) {
      riskFlags.push(`Long notice period (${cand.notice_period_days}d)`);
    }

    if (consensus.splitVoteDetected) {
      riskFlags.push('Panel split vote requires debrief');
    }

    const priorityBonus = cand.priority_flag === 1 ? 6 : 0;
    const compositeRankScore = Number(
      Math.min(
        100,
        cand.match_score * 0.42 +
          panelNormalized * 0.38 +
          sourceBoost +
          slaUrgencyBoost +
          priorityBonus
      ).toFixed(2)
    );

    ranked.push({
      candidateId: cand.id,
      candidateName: cand.candidate_name,
      stage: cand.stage,
      sourceChannel: cand.source_channel,
      compositeRankScore,
      matchScore: cand.match_score,
      panelWeightedScore: consensus.weightedCompetencyScore,
      slaUrgencyBoost,
      riskFlags,
    });
  }

  ranked.sort((a, b) => b.compositeRankScore - a.compositeRankScore);
  return ranked;
}

export function computeFunnelMetrics(
  candidates: readonly PipelineCandidateRow[],
  transitionDwellByStage: ReadonlyMap<PipelineStage, readonly number[]>,
  nowMs = Date.now()
): FunnelStageMetric[] {
  const activeFlowOrder: readonly PipelineStage[] = [
    'sourced',
    'applied',
    'recruiter_screen',
    'hiring_manager',
    'technical_loop',
    'final_panel',
    'offer',
    'hired',
  ];

  const stageCounts = new Map<PipelineStage, number>();
  const activeDwellMap = new Map<PipelineStage, number[]>();

  for (const st of activeFlowOrder) {
    stageCounts.set(st, 0);
    activeDwellMap.set(st, [...(transitionDwellByStage.get(st) ?? [])]);
  }

  for (const cand of candidates) {
    const prev = stageCounts.get(cand.stage) ?? 0;
    stageCounts.set(cand.stage, prev + 1);
    const hours = Math.max(0, (nowMs - new Date(cand.stage_entered_at).getTime()) / 3_600_000);
    const arr = activeDwellMap.get(cand.stage);
    if (arr) {
      arr.push(hours);
    }
  }

  const cumulativeReached = new Map<PipelineStage, number>();
  let running = 0;
  for (let i = activeFlowOrder.length - 1; i >= 0; i -= 1) {
    const stage = activeFlowOrder[i]!;
    running += stageCounts.get(stage) ?? 0;
    cumulativeReached.set(stage, running);
  }

  const metrics: FunnelStageMetric[] = [];
  for (let i = 0; i < activeFlowOrder.length; i += 1) {
    const stage = activeFlowOrder[i]!;
    const count = stageCounts.get(stage) ?? 0;
    const reachedHere = cumulativeReached.get(stage) ?? 0;
    const prevStage = i > 0 ? activeFlowOrder[i - 1]! : undefined;
    const reachedPrev = prevStage ? cumulativeReached.get(prevStage) ?? 0 : reachedHere;

    const conversionPct =
      i === 0 ? 100 : reachedPrev > 0 ? Number(((reachedHere / reachedPrev) * 100).toFixed(1)) : 0;

    const dwells = activeDwellMap.get(stage) ?? [];
    const avgDwellHours =
      dwells.length > 0
        ? Number((dwells.reduce((sum, v) => sum + v, 0) / dwells.length).toFixed(1))
        : 0;

    const slaTargetHours = STAGE_SLA_HOURS[stage];
    let bottleneckSeverity: FunnelStageMetric['bottleneckSeverity'] = 'healthy';
    if (slaTargetHours > 0) {
      if (avgDwellHours > slaTargetHours * 1.25 || (i > 0 && reachedPrev >= 4 && conversionPct < 25)) {
        bottleneckSeverity = 'critical';
      } else if (avgDwellHours > slaTargetHours * 0.85 || (i > 0 && reachedPrev >= 4 && conversionPct < 40)) {
        bottleneckSeverity = 'watch';
      }
    }

    metrics.push({
      stage,
      count,
      conversionFromPreviousPct: conversionPct,
      avgDwellHours,
      slaTargetHours,
      bottleneckSeverity,
    });
  }

  return metrics;
}

export function computeSourceChannelRoi(candidates: readonly PipelineCandidateRow[]): SourceRoiMetric[] {
  const grouped = new Map<SourceChannel, PipelineCandidateRow[]>();
  for (const cand of candidates) {
    const list = grouped.get(cand.source_channel) ?? [];
    list.push(cand);
    grouped.set(cand.source_channel, list);
  }

  const results: SourceRoiMetric[] = [];
  for (const [channel, rows] of grouped.entries()) {
    const total = rows.length;
    const onsiteReached = rows.filter((r) =>
      r.stage === 'technical_loop' || r.stage === 'final_panel' || r.stage === 'offer' || r.stage === 'hired'
    ).length;
    const offersExtended = rows.filter((r) => r.stage === 'offer' || r.stage === 'hired').length;
    const hiredCount = rows.filter((r) => r.stage === 'hired').length;
    const avgMatchScore =
      total > 0 ? Number((rows.reduce((s, r) => s + r.match_score, 0) / total).toFixed(1)) : 0;

    const onsiteYieldPct = total > 0 ? Number(((onsiteReached / total) * 100).toFixed(1)) : 0;
    const hireYieldPct = total > 0 ? Number(((hiredCount / total) * 100).toFixed(1)) : 0;
    const baselineCost = SOURCE_COST_BASELINE_USD[channel] ?? 2000;
    const estimatedCostPerHireUsd =
      hiredCount > 0 ? Math.round(baselineCost * (1 + (total - hiredCount) * 0.03)) : baselineCost;

    const costPenalty = Math.min(25, estimatedCostPerHireUsd / 900);
    const efficiencyScore = Number(
      Math.max(
        0,
        Math.min(100, onsiteYieldPct * 0.45 + hireYieldPct * 0.65 + avgMatchScore * 0.35 - costPenalty)
      ).toFixed(1)
    );

    results.push({
      sourceChannel: channel,
      totalApplicants: total,
      onsiteReached,
      offersExtended,
      hiredCount,
      onsiteYieldPct,
      hireYieldPct,
      avgMatchScore,
      estimatedCostPerHireUsd,
      efficiencyScore,
    });
  }

  results.sort((a, b) => b.efficiencyScore - a.efficiencyScore);
  return results;
}

export function forecastRequisitionCompletion(
  requisition: RequisitionRow,
  candidates: readonly PipelineCandidateRow[],
  nowIsoStr: string
): RequisitionForecastResult {
  const remainingHeadcount = Math.max(0, requisition.headcount_target - requisition.headcount_filled);
  const stageProbToHire: Record<PipelineStage, number> = {
    sourced: 0.04,
    applied: 0.06,
    recruiter_screen: 0.14,
    hiring_manager: 0.25,
    technical_loop: 0.42,
    final_panel: 0.65,
    offer: 0.82,
    hired: 1.0,
    rejected: 0,
    withdrawn: 0,
  };

  const active = candidates.filter(
    (c) => c.stage !== 'rejected' && c.stage !== 'withdrawn' && c.stage !== 'hired'
  );
  const expectedHires = Number(
    active.reduce((sum, c) => sum + (stageProbToHire[c.stage] ?? 0), 0).toFixed(2)
  );
  const pipelineGapCount = Number(Math.max(0, remainingHeadcount - expectedHires).toFixed(2));

  const lateStageCount = active.filter(
    (c) => c.stage === 'final_panel' || c.stage === 'offer'
  ).length;
  const midStageCount = active.filter(
    (c) => c.stage === 'hiring_manager' || c.stage === 'technical_loop'
  ).length;

  let estimatedDaysToFill = 0;
  if (remainingHeadcount > 0) {
    if (lateStageCount >= remainingHeadcount) {
      estimatedDaysToFill = 11;
    } else if (midStageCount + lateStageCount >= remainingHeadcount * 2) {
      estimatedDaysToFill = 22;
    } else if (expectedHires >= remainingHeadcount) {
      estimatedDaysToFill = 31;
    } else {
      estimatedDaysToFill = Math.min(90, Math.round(35 + pipelineGapCount * 14));
    }
  }

  const nowMs = new Date(nowIsoStr).getTime();
  const projectedFillDateIso = new Date(nowMs + estimatedDaysToFill * 86_400_000).toISOString();
  const onTrackForTargetDate = requisition.target_start_date
    ? projectedFillDateIso <= requisition.target_start_date
    : estimatedDaysToFill <= requisition.sla_days_target;

  const recommendations: string[] = [];
  if (pipelineGapCount > 0.3) {
    const neededTopOfFunnel = Math.ceil(pipelineGapCount * 18);
    recommendations.push(
      `Source ~${neededTopOfFunnel} additional top-of-funnel prospects to close ${pipelineGapCount} expected-hire gap.`
    );
  }
  if (active.filter((c) => c.stage === 'technical_loop').length >= 4 && lateStageCount === 0) {
    recommendations.push('Expedite technical loop grading to convert mid-funnel cohort into final panels.');
  }
  if (!onTrackForTargetDate) {
    recommendations.push('Prioritize referral and silver-medalist outreach to compress cycle time.');
  }
  if (recommendations.length === 0) {
    recommendations.push('Pipeline coverage is healthy; maintain 48h scorecard SLA.');
  }

  return {
    requisitionId: requisition.id,
    reqCode: requisition.req_code,
    remainingHeadcount,
    activePipelineCount: active.length,
    expectedHiresFromCurrentPipeline: expectedHires,
    pipelineGapCount,
    estimatedDaysToFill,
    projectedFillDateIso,
    onTrackForTargetDate,
    recommendations,
  };
}

export function evaluateCompApprovalTier(
  baseSalary: number,
  compBandMin: number,
  compBandMax: number
): {
  compaRatio: number;
  requiredApprovalTier: 'recruiter' | 'hiring_manager' | 'vp_finance';
} {
  const midpoint = (compBandMin + compBandMax) / 2 || baseSalary || 1;
  const compaRatio = Number((baseSalary / midpoint).toFixed(3));
  let requiredApprovalTier: 'recruiter' | 'hiring_manager' | 'vp_finance' = 'recruiter';
  if (baseSalary > compBandMax || compaRatio > 1.12) {
    requiredApprovalTier = 'vp_finance';
  } else if (compaRatio > 1.0) {
    requiredApprovalTier = 'hiring_manager';
  }
  return { compaRatio, requiredApprovalTier };
}
