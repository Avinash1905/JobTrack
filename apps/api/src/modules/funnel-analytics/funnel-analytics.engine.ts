import type {
  AnomalyAlertRow,
  ApplicationTelemetryRecord,
  CohortMetricRow,
  CohortSurvivalRow,
  FunnelAnalyticsOverview,
  SourceAttributionSummary,
  StageConversionMetric,
  StageSlaRow,
  WeeklyVelocityPoint,
} from './funnel-analytics.types.js';

const CANONICAL_STAGES: ReadonlyArray<{
  key: string;
  label: string;
  defaultTargetDays: number;
  benchmarkPct: number;
}> = [
  { key: 'saved', label: 'Saved / Triaging', defaultTargetDays: 2, benchmarkPct: 70 },
  { key: 'applied', label: 'Applied', defaultTargetDays: 7, benchmarkPct: 24 },
  { key: 'screening', label: 'Recruiter Screen', defaultTargetDays: 5, benchmarkPct: 58 },
  { key: 'technical_assessment', label: 'Technical / Take-Home', defaultTargetDays: 6, benchmarkPct: 50 },
  { key: 'onsite_interview', label: 'Loop / Onsite', defaultTargetDays: 6, benchmarkPct: 39 },
  { key: 'final_round', label: 'Executive / HM Final', defaultTargetDays: 4, benchmarkPct: 60 },
  { key: 'offer_received', label: 'Offer Extended', defaultTargetDays: 5, benchmarkPct: 74 },
  { key: 'offer_accepted', label: 'Offer Accepted', defaultTargetDays: 0, benchmarkPct: 100 },
];

const STAGE_RANK_MAP: Record<string, number> = {
  saved: 0,
  applied: 1,
  screening: 2,
  technical_assessment: 3,
  interviewing: 4,
  onsite_interview: 4,
  final_round: 5,
  offer_received: 6,
  offer_accepted: 7,
};

function normalCdf(x: number): number {
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * absX);
  const d = 0.3989422804014327 * Math.exp((-absX * absX) / 2);
  const p =
    d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}

export function computeWilsonBounds(successes: number, trials: number, z = 1.96): { lower: number; upper: number } {
  if (trials <= 0) return { lower: 0, upper: 0 };
  const p = Math.max(0, Math.min(1, successes / trials));
  const z2 = z * z;
  const denom = 1 + z2 / trials;
  const center = (p + z2 / (2 * trials)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials))) / denom;
  return {
    lower: Number((Math.max(0, center - margin) * 100).toFixed(2)),
    upper: Number((Math.min(1, center + margin) * 100).toFixed(2)),
  };
}

export function computePercentileValue(values: readonly number[], pct: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const clamped = Math.max(0, Math.min(100, pct)) / 100;
  const pos = clamped * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const loVal = sorted[lo] ?? 0;
  const hiVal = sorted[hi] ?? loVal;
  if (lo === hi) return Number(loVal.toFixed(2));
  return Number((loVal + (hiVal - loVal) * (pos - lo)).toFixed(2));
}

export function normalizeStageKey(rawStage: string): string {
  const lower = rawStage.trim().toLowerCase();
  if (lower === 'interviewing' || lower === 'onsite') return 'onsite_interview';
  if (lower === 'assessment' || lower === 'oa' || lower === 'take_home') return 'technical_assessment';
  if (lower === 'screen' || lower === 'recruiter_screen') return 'screening';
  if (lower === 'final') return 'final_round';
  if (lower === 'offer') return 'offer_received';
  if (lower === 'accepted') return 'offer_accepted';
  return lower in STAGE_RANK_MAP ? lower : 'applied';
}

export function diffDaysSafe(startIso: string, endIso: string): number {
  const s = Date.parse(startIso);
  const e = Date.parse(endIso);
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.max(0, Number(((e - s) / 86_400_000).toFixed(2)));
}

export function getIsoWeekStart(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate.slice(0, 10);
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function linearRegressionForecast(series: readonly number[], stepsAhead = 1): number {
  const n = series.length;
  if (n === 0) return 0;
  if (n === 1) return Math.max(0, Math.round(series[0] ?? 0));

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i += 1) {
    const y = series[i] ?? 0;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-9) {
    return Math.max(0, Number((sumY / n).toFixed(1)));
  }
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const predicted = intercept + slope * (n - 1 + stepsAhead);
  return Math.max(0, Number(predicted.toFixed(1)));
}

export function evaluateExperimentStatistics(
  controlTrials: number,
  controlSuccesses: number,
  variantTrials: number,
  variantSuccesses: number,
  confidenceLevel: number
): {
  pValue: number;
  upliftPct: number;
  winner: 'control' | 'variant' | 'inconclusive';
  zScore: number;
} {
  const cRate = controlTrials > 0 ? controlSuccesses / controlTrials : 0;
  const vRate = variantTrials > 0 ? variantSuccesses / variantTrials : 0;
  const upliftPct = cRate > 0 ? Number((((vRate - cRate) / cRate) * 100).toFixed(2)) : 0;

  if (controlTrials < 5 || variantTrials < 5) {
    return { pValue: 1, upliftPct, winner: 'inconclusive', zScore: 0 };
  }
  const pooled = (controlSuccesses + variantSuccesses) / (controlTrials + variantTrials);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / controlTrials + 1 / variantTrials));
  if (se <= 1e-9) {
    return { pValue: 1, upliftPct, winner: 'inconclusive', zScore: 0 };
  }
  const z = (vRate - cRate) / se;
  const p = Math.min(1, Math.max(0, 2 * (1 - normalCdf(Math.abs(z)))));
  const alpha = 1 - confidenceLevel;
  const winner: 'control' | 'variant' | 'inconclusive' =
    p <= alpha ? (vRate >= cRate ? 'variant' : 'control') : 'inconclusive';
  return {
    pValue: Number(p.toFixed(5)),
    upliftPct,
    winner,
    zScore: Number(z.toFixed(3)),
  };
}

export function computeMultiTouchAttributionWeights(
  index: number,
  total: number
): {
  firstTouch: number;
  lastTouch: number;
  linear: number;
  timeDecay: number;
  uShaped: number;
} {
  if (total <= 1) {
    return { firstTouch: 1, lastTouch: 1, linear: 1, timeDecay: 1, uShaped: 1 };
  }
  const firstTouch = index === 0 ? 1 : 0;
  const lastTouch = index === total - 1 ? 1 : 0;
  const linear = Number((1 / total).toFixed(4));
  let decayDenom = 0;
  for (let i = 0; i < total; i += 1) {
    decayDenom += Math.pow(2, i);
  }
  const timeDecay = Number((Math.pow(2, index) / decayDenom).toFixed(4));
  let uShaped = 0;
  if (total === 2) {
    uShaped = 0.5;
  } else if (index === 0 || index === total - 1) {
    uShaped = 0.4;
  } else {
    uShaped = Number((0.2 / (total - 2)).toFixed(4));
  }
  return { firstTouch, lastTouch, linear, timeDecay, uShaped };
}

export function buildFunnelOverview(params: {
  apps: readonly ApplicationTelemetryRecord[];
  slas: readonly StageSlaRow[];
  cohorts: readonly CohortMetricRow[];
  attributionRows: readonly SourceAttributionSummary[];
  anomalies: readonly AnomalyAlertRow[];
  windowStart: string;
  windowEnd: string;
  roleFamily: string;
  workMode: string;
  nowIsoStr: string;
}): FunnelAnalyticsOverview {
  const { apps, slas, cohorts, attributionRows, anomalies, windowStart, windowEnd, roleFamily, workMode, nowIsoStr } =
    params;

  const slaMap = new Map<string, StageSlaRow>();
  for (const s of slas) {
    slaMap.set(s.stage_key, s);
  }

  const stageDurations = new Map<string, number[]>();
  const stageCurrentCounts = new Map<string, number>();
  const stageReachedCounts = new Map<string, number>();
  const stageBreachCounts = new Map<string, number>();

  for (const st of CANONICAL_STAGES) {
    stageDurations.set(st.key, []);
    stageCurrentCounts.set(st.key, 0);
    stageReachedCounts.set(st.key, 0);
    stageBreachCounts.set(st.key, 0);
  }

  const responseLatencies: number[] = [];
  let ghostedCount = 0;
  let activePipelineCount = 0;

  for (const app of apps) {
    const normalized = normalizeStageKey(app.stageKey);
    const rank = STAGE_RANK_MAP[normalized] ?? 1;
    const daysInStage = diffDaysSafe(app.stageEnteredAt, nowIsoStr);

    stageCurrentCounts.set(normalized, (stageCurrentCounts.get(normalized) ?? 0) + 1);
    const list = stageDurations.get(normalized);
    if (list) list.push(daysInStage);

    const sla = slaMap.get(normalized);
    const targetDays = sla?.target_days ?? CANONICAL_STAGES.find((s) => s.key === normalized)?.defaultTargetDays ?? 7;
    if (targetDays > 0 && daysInStage > targetDays && app.status !== 'rejected' && !app.archivedAt) {
      stageBreachCounts.set(normalized, (stageBreachCounts.get(normalized) ?? 0) + 1);
    }

    for (const st of CANONICAL_STAGES) {
      const stRank = STAGE_RANK_MAP[st.key] ?? 0;
      if (rank >= stRank) {
        stageReachedCounts.set(st.key, (stageReachedCounts.get(st.key) ?? 0) + 1);
      }
    }

    if (normalized === 'applied' && daysInStage >= 21 && app.status !== 'rejected') {
      ghostedCount += 1;
    }
    if (!app.archivedAt && app.status !== 'rejected' && normalized !== 'offer_accepted') {
      activePipelineCount += 1;
    }
    if (app.appliedAt && rank >= 2) {
      responseLatencies.push(diffDaysSafe(app.appliedAt, app.stageEnteredAt));
    }
  }

  const stages: StageConversionMetric[] = [];
  let worstStage: string | null = null;
  let worstScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < CANONICAL_STAGES.length; i += 1) {
    const st = CANONICAL_STAGES[i]!;
    const reached = stageReachedCounts.get(st.key) ?? 0;
    const currentCount = stageCurrentCounts.get(st.key) ?? 0;
    const nextStage = CANONICAL_STAGES[i + 1];
    const nextReached = nextStage ? stageReachedCounts.get(nextStage.key) ?? 0 : reached;
    const stepConv =
      i < CANONICAL_STAGES.length - 1
        ? reached > 0
          ? Number(((nextReached / reached) * 100).toFixed(2))
          : 0
        : 100;
    const bounds = computeWilsonBounds(nextReached, reached);
    const durations = stageDurations.get(st.key) ?? [];
    const avgDays =
      durations.length > 0
        ? Number((durations.reduce((acc, v) => acc + v, 0) / durations.length).toFixed(2))
        : 0;
    const p90Days = computePercentileValue(durations, 90);
    const sla = slaMap.get(st.key);
    const slaTargetDays = sla?.target_days ?? st.defaultTargetDays;
    const benchmarkPct = sla?.expected_conversion_pct ?? st.benchmarkPct;
    const breaches = stageBreachCounts.get(st.key) ?? 0;
    const dropOffCount = Math.max(0, reached - nextReached);
    const hazardRatePct = reached > 0 && i < CANONICAL_STAGES.length - 1 ? Number(((dropOffCount / reached) * 100).toFixed(2)) : 0;

    if (i > 0 && i < CANONICAL_STAGES.length - 1 && reached >= 3) {
      const gap = stepConv - benchmarkPct;
      if (gap < worstScore) {
        worstScore = gap;
        worstStage = st.key;
      }
    }

    stages.push({
      stageKey: st.key,
      label: sla?.stage_label ?? st.label,
      count: currentCount,
      cumulativeReached: reached,
      stepConversionPct: stepConv,
      wilsonLowerPct: bounds.lower,
      wilsonUpperPct: bounds.upper,
      benchmarkPct,
      avgDaysInStage: avgDays,
      p90DaysInStage: p90Days,
      slaTargetDays,
      slaBreachCount: breaches,
      dropOffCount,
      hazardRatePct,
    });
  }

  const totalApps = apps.length;
  const appliedCount = stageReachedCounts.get('applied') ?? 0;
  const screenCount = stageReachedCounts.get('screening') ?? 0;
  const onsiteCount = stageReachedCounts.get('onsite_interview') ?? 0;
  const offerCount = stageReachedCounts.get('offer_received') ?? 0;
  const acceptedCount = stageReachedCounts.get('offer_accepted') ?? 0;

  const responseRatePct = appliedCount > 0 ? Number(((screenCount / appliedCount) * 100).toFixed(2)) : 0;
  const interviewRatePct = appliedCount > 0 ? Number(((onsiteCount / appliedCount) * 100).toFixed(2)) : 0;
  const offerRatePct = appliedCount > 0 ? Number(((offerCount / appliedCount) * 100).toFixed(2)) : 0;
  const acceptanceRatePct = offerCount > 0 ? Number(((acceptedCount / offerCount) * 100).toFixed(2)) : 0;
  const ghostedRatePct = appliedCount > 0 ? Number(((ghostedCount / appliedCount) * 100).toFixed(2)) : 0;

  const medianDaysToResponse = computePercentileValue(responseLatencies, 50);
  const p90DaysToResponse = computePercentileValue(responseLatencies, 90);

  const weeklyBuckets = new Map<
    string,
    { submitted: number; responses: number; interviews: number; offers: number }
  >();
  for (const app of apps) {
    const anchor = app.appliedAt ?? app.createdAt;
    const wk = getIsoWeekStart(anchor);
    const bucket = weeklyBuckets.get(wk) ?? { submitted: 0, responses: 0, interviews: 0, offers: 0 };
    bucket.submitted += 1;
    const rank = STAGE_RANK_MAP[normalizeStageKey(app.stageKey)] ?? 0;
    if (rank >= 2) bucket.responses += 1;
    if (rank >= 4) bucket.interviews += 1;
    if (rank >= 6) bucket.offers += 1;
    weeklyBuckets.set(wk, bucket);
  }

  const sortedWeeks = [...weeklyBuckets.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const submittedSeries: number[] = [];
  const velocitySeries: WeeklyVelocityPoint[] = sortedWeeks.map(([wk, val], idx) => {
    submittedSeries.push(val.submitted);
    const startIdx = Math.max(0, idx - 3);
    const slice = submittedSeries.slice(startIdx, idx + 1);
    const rolling =
      slice.length > 0 ? Number((slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(2)) : 0;
    const forecast = linearRegressionForecast(submittedSeries.slice(0, idx + 1), 1);
    return {
      weekStart: wk,
      applicationsSubmitted: val.submitted,
      responsesReceived: val.responses,
      interviewsBooked: val.interviews,
      offersReceived: val.offers,
      rollingFourWeekAvg: rolling,
      forecastApplications: forecast,
    };
  });

  const cohortRows: CohortSurvivalRow[] = cohorts.map((c) => {
    const base = Math.max(1, c.applications_count);
    return {
      cohortLabel: c.cohort_label,
      applicationsCount: c.applications_count,
      week1RetentionPct: Number(((c.week_1_active / base) * 100).toFixed(1)),
      week2RetentionPct: Number(((c.week_2_active / base) * 100).toFixed(1)),
      week4RetentionPct: Number(((c.week_4_active / base) * 100).toFixed(1)),
      week8RetentionPct: Number(((c.week_8_active / base) * 100).toFixed(1)),
      week12RetentionPct: Number(((c.week_12_active / base) * 100).toFixed(1)),
      offerConversionPct: Number(((c.offers_count / base) * 100).toFixed(1)),
      ghostedPct: Number(((c.ghosted_count / base) * 100).toFixed(1)),
      avgMatchScore: Number(c.avg_match_score.toFixed(1)),
    };
  });

  const sourceAttribution: SourceAttributionSummary[] =
    attributionRows.length > 0 ? [...attributionRows] : buildFallbackSourceAttribution(apps);

  const responseScore = Math.min(35, (responseRatePct / 30) * 35);
  const interviewScore = Math.min(30, (interviewRatePct / 18) * 30);
  const offerScore = Math.min(20, (offerRatePct / 5) * 20);
  const slaPenalty = Math.min(
    15,
    stages.reduce((acc, s) => acc + s.slaBreachCount * 2, 0)
  );
  const healthScore = Math.max(0, Math.min(100, Math.round(responseScore + interviewScore + offerScore + (15 - slaPenalty))));

  const recommendations: string[] = [];
  if (responseRatePct < 18 && appliedCount >= 5) {
    recommendations.push(
      'Recruiter response rate is below the 22% mid-market baseline. Shift >=30% of volume toward referral-backed or direct outreach applications.'
    );
  }
  if (ghostedRatePct > 35 && appliedCount >= 5) {
    recommendations.push(
      `Ghosting rate reached ${ghostedRatePct}%. Trigger 10-day post-application follow-ups and archive stale leads older than 28 days.`
    );
  }
  if (worstStage) {
    const st = stages.find((s) => s.stageKey === worstStage);
    if (st) {
      recommendations.push(
        `Primary conversion bottleneck is "${st.label}" (${st.stepConversionPct}% vs ${st.benchmarkPct}% benchmark, ${st.slaBreachCount} SLA breaches).`
      );
    }
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Pipeline conversion and SLA velocity are tracking within healthy benchmark bounds. Maintain current weekly submission cadence.'
    );
  }

  return {
    generatedAt: nowIsoStr,
    windowStart,
    windowEnd,
    roleFamily,
    workMode,
    totalApplications: totalApps,
    activePipelineCount,
    responseRatePct,
    interviewRatePct,
    offerRatePct,
    acceptanceRatePct,
    ghostedRatePct,
    medianDaysToResponse,
    p90DaysToResponse,
    healthScore,
    bottleneckStage: worstStage,
    stages,
    velocitySeries,
    sourceAttribution,
    cohorts: cohortRows,
    anomalies: [...anomalies],
    recommendations,
  };
}

function buildFallbackSourceAttribution(apps: readonly ApplicationTelemetryRecord[]): SourceAttributionSummary[] {
  const bySource = new Map<string, { total: number; outcomes: number; matchSum: number }>();
  for (const app of apps) {
    const key = app.source || 'direct';
    const cur = bySource.get(key) ?? { total: 0, outcomes: 0, matchSum: 0 };
    cur.total += 1;
    const rank = STAGE_RANK_MAP[normalizeStageKey(app.stageKey)] ?? 0;
    if (rank >= 2) cur.outcomes += 1;
    cur.matchSum += app.matchScore;
    bySource.set(key, cur);
  }
  return [...bySource.entries()]
    .map(([channel, agg]) => ({
      channel,
      applicationsCount: agg.total,
      outcomesCount: agg.outcomes,
      firstTouchCredit: agg.outcomes,
      lastTouchCredit: agg.outcomes,
      linearCredit: agg.outcomes,
      timeDecayCredit: agg.outcomes,
      uShapedCredit: agg.outcomes,
      conversionPct: agg.total > 0 ? Number(((agg.outcomes / agg.total) * 100).toFixed(2)) : 0,
      avgMatchScore: agg.total > 0 ? Number((agg.matchSum / agg.total).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.outcomesCount - a.outcomesCount || b.applicationsCount - a.applicationsCount);
}

export function serializeOverviewToCsv(overview: FunnelAnalyticsOverview): string {
  const lines: string[] = [
    'stage_key,label,current_count,cumulative_reached,step_conversion_pct,wilson_lower_pct,wilson_upper_pct,benchmark_pct,avg_days_in_stage,p90_days_in_stage,sla_target_days,sla_breaches,hazard_rate_pct',
  ];
  for (const s of overview.stages) {
    const escapedLabel = `"${s.label.replace(/"/g, '""')}"`;
    lines.push(
      [
        s.stageKey,
        escapedLabel,
        s.count,
        s.cumulativeReached,
        s.stepConversionPct,
        s.wilsonLowerPct,
        s.wilsonUpperPct,
        s.benchmarkPct,
        s.avgDaysInStage,
        s.p90DaysInStage,
        s.slaTargetDays,
        s.slaBreachCount,
        s.hazardRatePct,
      ].join(',')
    );
  }
  return lines.join('\n');
}

export function serializeOverviewToMarkdown(overview: FunnelAnalyticsOverview): string {
  const lines: string[] = [
    `# Application Funnel Analytics Report`,
    ``,
    `- **Generated:** ${overview.generatedAt}`,
    `- **Window:** ${overview.windowStart} to ${overview.windowEnd}`,
    `- **Role Family:** ${overview.roleFamily} | **Work Mode:** ${overview.workMode}`,
    `- **Total Applications:** ${overview.totalApplications} (Active: ${overview.activePipelineCount})`,
    `- **Response Rate:** ${overview.responseRatePct}% | **Interview Rate:** ${overview.interviewRatePct}% | **Offer Rate:** ${overview.offerRatePct}%`,
    `- **Health Score:** ${overview.healthScore}/100 | **Bottleneck:** ${overview.bottleneckStage ?? 'None'}`,
    ``,
    `## Stage Conversion Matrix`,
    `| Stage | Reached | Step Conv % | Wilson 95% CI | Benchmark % | Avg Days | SLA Breaches |`,
    `|---|---:|---:|---:|---:|---:|---:|`,
  ];
  for (const s of overview.stages) {
    lines.push(
      `| ${s.label} | ${s.cumulativeReached} | ${s.stepConversionPct}% | [${s.wilsonLowerPct}%, ${s.wilsonUpperPct}%] | ${s.benchmarkPct}% | ${s.avgDaysInStage}d | ${s.slaBreachCount} |`
    );
  }
  lines.push('', '## Strategic Recommendations');
  for (const rec of overview.recommendations) {
    lines.push(`- ${rec}`);
  }
  return lines.join('\n');
}
