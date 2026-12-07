import type {
  CandidateReportMetricsPayload,
  CandidateReportSnapshotDto,
  CandidateReportSnapshotRow,
  CandidateReportType,
  FunnelStageMetric,
  ReportActionRecommendation,
  ReportApplicationRow,
  ReportInterviewRow,
  SourceAttributionMetric,
} from './candidate-reports.types.js';

function classifyBenchmark(
  observedPct: number,
  median: number,
  p75: number,
  p25: number
): FunnelStageMetric['benchmarkStatus'] {
  if (observedPct >= p75) return 'top_quartile';
  if (observedPct >= median) return 'above_median';
  if (observedPct >= p25) return 'below_median';
  return 'needs_attention';
}

export function synthesizeCandidateReport(params: {
  reportType: CandidateReportType;
  periodStart: string;
  periodEnd: string;
  applications: readonly ReportApplicationRow[];
  interviews: readonly ReportInterviewRow[];
  prepHours: number;
}): {
  metrics: CandidateReportMetricsPayload;
  funnelStages: FunnelStageMetric[];
  recommendations: ReportActionRecommendation[];
  readinessIndex: number;
  narrativeMarkdown: string;
} {
  const apps = params.applications;
  const totalApps = apps.length;

  const terminalStatuses = new Set(['rejected', 'withdrawn', 'archived']);
  const activeApps = apps.filter((a) => !terminalStatuses.has(a.status)).length;

  const screenedOrBeyond = apps.filter((a) =>
    ['screening', 'interviewing', 'technical', 'onsite', 'offer_received', 'offer_accepted'].includes(
      a.status
    ) ||
    ['screening', 'interviewing', 'technical', 'onsite', 'offer'].includes(a.stage_key)
  ).length;

  const interviewingOrBeyond = apps.filter((a) =>
    ['interviewing', 'technical', 'onsite', 'offer_received', 'offer_accepted'].includes(a.status) ||
    ['interviewing', 'technical', 'onsite', 'offer'].includes(a.stage_key)
  ).length;

  const offerApps = apps.filter(
    (a) =>
      a.status === 'offer_received' ||
      a.status === 'offer_accepted' ||
      a.stage_key === 'offer' ||
      (a.offered_salary !== null && a.offered_salary > 0)
  );
  const offersReceived = offerApps.length;

  const interviewsScheduled = params.interviews.length;
  const interviewsCompleted = params.interviews.filter((i) => i.status === 'completed').length;

  const matchScores = apps
    .map((a) => a.match_score)
    .filter((m): m is number => m !== null && Number.isFinite(m));
  const avgMatchScore =
    matchScores.length > 0
      ? Math.round((matchScores.reduce((s, m) => s + m, 0) / matchScores.length) * 10) / 10
      : 0;

  const referralApps = apps.filter((a) => a.source.toLowerCase().includes('referral')).length;
  const referralSharePct = totalApps > 0 ? Math.round((referralApps / totalApps) * 1000) / 10 : 0;

  const screenCallbackRatePct =
    totalApps > 0 ? Math.round((screenedOrBeyond / totalApps) * 1000) / 10 : 0;
  const interviewToOfferPct =
    interviewingOrBeyond > 0 ? Math.round((offersReceived / interviewingOrBeyond) * 1000) / 10 : 0;

  const sourceBuckets = new Map<
    string,
    { applications: number; interviews: number; offers: number }
  >();
  for (const app of apps) {
    const src = app.source || 'direct';
    const cur = sourceBuckets.get(src) ?? { applications: 0, interviews: 0, offers: 0 };
    cur.applications += 1;
    if (
      ['screening', 'interviewing', 'technical', 'onsite', 'offer_received', 'offer_accepted'].includes(
        app.status
      )
    ) {
      cur.interviews += 1;
    }
    if (app.status === 'offer_received' || app.status === 'offer_accepted') {
      cur.offers += 1;
    }
    sourceBuckets.set(src, cur);
  }

  const sourceAttribution: SourceAttributionMetric[] = [...sourceBuckets.entries()]
    .sort((a, b) => b[1].applications - a[1].applications)
    .map(([source, s]) => ({
      source,
      applications: s.applications,
      interviews: s.interviews,
      offers: s.offers,
      callbackRatePct:
        s.applications > 0 ? Math.round((s.interviews / s.applications) * 1000) / 10 : 0,
    }));

  const expectedSalaries = apps
    .map((a) => a.expected_salary)
    .filter((v): v is number => v !== null && v > 0);
  const offeredSalaries = apps
    .map((a) => a.offered_salary)
    .filter((v): v is number => v !== null && v > 0);

  const avgExpectedSalary =
    expectedSalaries.length > 0
      ? Math.round(expectedSalaries.reduce((s, v) => s + v, 0) / expectedSalaries.length)
      : 0;
  const maxExpectedSalary = expectedSalaries.length > 0 ? Math.max(...expectedSalaries) : 0;
  const avgOfferedSalary =
    offeredSalaries.length > 0
      ? Math.round(offeredSalaries.reduce((s, v) => s + v, 0) / offeredSalaries.length)
      : 0;
  const maxOfferedSalary = offeredSalaries.length > 0 ? Math.max(...offeredSalaries) : 0;
  const deltaVsTargetPct =
    avgExpectedSalary > 0 && avgOfferedSalary > 0
      ? Math.round(((avgOfferedSalary - avgExpectedSalary) / avgExpectedSalary) * 1000) / 10
      : 0;

  const baseCount = Math.max(1, totalApps);
  const screenPrevPct = totalApps > 0 ? Math.round((screenedOrBeyond / baseCount) * 1000) / 10 : 0;
  const interviewPrevPct =
    screenedOrBeyond > 0 ? Math.round((interviewingOrBeyond / screenedOrBeyond) * 1000) / 10 : 0;
  const offerPrevPct =
    interviewingOrBeyond > 0
      ? Math.round((offersReceived / interviewingOrBeyond) * 1000) / 10
      : 0;

  const funnelStages: FunnelStageMetric[] = [
    {
      stage: 'applied',
      label: 'Applications Submitted',
      count: totalApps,
      conversionFromPrevPct: 100,
      conversionFromStartPct: 100,
      benchmarkStatus: totalApps >= 12 ? 'top_quartile' : totalApps >= 6 ? 'above_median' : 'below_median',
    },
    {
      stage: 'screening',
      label: 'Recruiter / Initial Screen',
      count: screenedOrBeyond,
      conversionFromPrevPct: screenPrevPct,
      conversionFromStartPct: screenPrevPct,
      benchmarkStatus: classifyBenchmark(screenPrevPct, 16, 28, 8),
    },
    {
      stage: 'interviewing',
      label: 'Technical & Onsite Loops',
      count: interviewingOrBeyond,
      conversionFromPrevPct: interviewPrevPct,
      conversionFromStartPct:
        totalApps > 0 ? Math.round((interviewingOrBeyond / baseCount) * 1000) / 10 : 0,
      benchmarkStatus: classifyBenchmark(interviewPrevPct, 52, 68, 35),
    },
    {
      stage: 'offer',
      label: 'Written Offers',
      count: offersReceived,
      conversionFromPrevPct: offerPrevPct,
      conversionFromStartPct:
        totalApps > 0 ? Math.round((offersReceived / baseCount) * 1000) / 10 : 0,
      benchmarkStatus: classifyBenchmark(offerPrevPct, 33, 50, 20),
    },
  ];

  const recommendations: ReportActionRecommendation[] = [];
  if (totalApps < 5) {
    recommendations.push({
      priority: 'high',
      area: 'top_of_funnel',
      title: 'Expand weekly targeted application volume',
      rationale: `Only ${totalApps} applications recorded in the selected window.`,
      expectedImpact: '+2 to +4 screen invites over next 14 days',
    });
  }
  if (totalApps >= 5 && screenCallbackRatePct < 15) {
    recommendations.push({
      priority: 'high',
      area: 'referrals',
      title: 'Increase referral-backed applications & ATS keyword alignment',
      rationale: `Screen callback rate (${screenCallbackRatePct}%) trails the 16% market median.`,
      expectedImpact: '+8% to +15% improvement in recruiter screen conversion',
    });
  }
  if (referralSharePct < 20 && totalApps > 0) {
    recommendations.push({
      priority: 'medium',
      area: 'referrals',
      title: 'Shift outreach ratio toward 1st/2nd-degree referrals',
      rationale: `Referral share is currently ${referralSharePct}% of total submissions.`,
      expectedImpact: '2.3x higher interview callback probability',
    });
  }
  if (interviewingOrBeyond >= 2 && offersReceived === 0) {
    recommendations.push({
      priority: 'high',
      area: 'interview_prep',
      title: 'Run targeted system design & behavioral STAR mock loops',
      rationale: `${interviewingOrBeyond} active interview loops with 0 offers converted yet.`,
      expectedImpact: 'Improves final-round conversion toward 33%+ benchmark',
    });
  }
  if (offersReceived > 0 && deltaVsTargetPct < 0) {
    recommendations.push({
      priority: 'medium',
      area: 'compensation',
      title: 'Prepare data-backed counter-offer anchoring',
      rationale: `Average offer trails target expected comp by ${Math.abs(deltaVsTargetPct)}%.`,
      expectedImpact: '+6% to +12% total compensation uplift',
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      priority: 'low',
      area: 'follow_up',
      title: 'Maintain current cadence and schedule 7-day recruiter check-ins',
      rationale: 'Pipeline velocity and conversion rates meet or exceed benchmarks.',
      expectedImpact: 'Sustains momentum through offer negotiation',
    });
  }

  const readinessIndex = Math.round(
    Math.min(
      100,
      Math.max(
        10,
        Math.min(30, (screenCallbackRatePct / 28) * 30) +
          Math.min(25, (interviewToOfferPct / 45) * 25) +
          Math.min(25, (avgMatchScore / 100) * 25) +
          Math.min(10, (referralSharePct / 40) * 10) +
          Math.min(10, (params.prepHours / 12) * 10)
      )
    )
  );

  const metrics: CandidateReportMetricsPayload = {
    totalApplications: totalApps,
    activeApplications: activeApps,
    interviewsScheduled,
    interviewsCompleted,
    offersReceived,
    avgMatchScore,
    screenCallbackRatePct,
    interviewToOfferPct,
    referralSharePct,
    sourceAttribution,
    compensation: {
      avgExpectedSalary,
      maxExpectedSalary,
      avgOfferedSalary,
      maxOfferedSalary,
      offerCount: offersReceived,
      deltaVsTargetPct,
    },
  };

  const narrativeMarkdown = [
    `# Candidate Performance Report (${params.reportType.replace(/_/g, ' ')})`,
    `Window: **${params.periodStart.slice(0, 10)}** to **${params.periodEnd.slice(0, 10)}** · Readiness Index: **${readinessIndex}/100**`,
    '',
    '## Funnel Summary',
    ...funnelStages.map(
      (st) =>
        `- **${st.label}**: ${st.count} (${st.conversionFromPrevPct}% step conversion, status: \`${st.benchmarkStatus}\`)`
    ),
    '',
    '## Key Metrics',
    `- Total Applications: ${totalApps} (Active: ${activeApps})`,
    `- Screen Callback Rate: ${screenCallbackRatePct}%`,
    `- Interviews Scheduled / Completed: ${interviewsScheduled} / ${interviewsCompleted}`,
    `- Offers Received: ${offersReceived}`,
    `- Referral Share: ${referralSharePct}%`,
    '',
    '## Recommended Actions',
    ...recommendations.map(
      (rec) => `- **[${rec.priority.toUpperCase()}] ${rec.title}** — ${rec.rationale} (_${rec.expectedImpact}_)`
    ),
  ].join('\n');

  return {
    metrics,
    funnelStages,
    recommendations,
    readinessIndex,
    narrativeMarkdown,
  };
}

export function mapReportSnapshotRow(row: CandidateReportSnapshotRow): CandidateReportSnapshotDto {
  const safeJson = <T>(raw: string, fallback: T): T => {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  return {
    id: row.id,
    userId: row.user_id,
    templateId: row.template_id,
    title: row.title,
    reportType: row.report_type,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    metrics: safeJson<CandidateReportMetricsPayload>(row.metrics_json, {
      totalApplications: 0,
      activeApplications: 0,
      interviewsScheduled: 0,
      interviewsCompleted: 0,
      offersReceived: 0,
      avgMatchScore: 0,
      screenCallbackRatePct: 0,
      interviewToOfferPct: 0,
      referralSharePct: 0,
      sourceAttribution: [],
      compensation: {
        avgExpectedSalary: 0,
        maxExpectedSalary: 0,
        avgOfferedSalary: 0,
        maxOfferedSalary: 0,
        offerCount: 0,
        deltaVsTargetPct: 0,
      },
    }),
    funnelStages: safeJson<FunnelStageMetric[]>(row.funnel_stages_json, []),
    recommendations: safeJson<ReportActionRecommendation[]>(row.recommendations_json, []),
    narrativeMarkdown: row.narrative_markdown,
    readinessIndex: row.readiness_index,
    generationStatus: row.generation_status,
    shareToken: row.share_token,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface SnapshotDiffResult {
  baselineReportId: string;
  comparisonReportId: string;
  baselineTitle: string;
  comparisonTitle: string;
  readinessDelta: number;
  applicationsDelta: number;
  screenCallbackDeltaPct: number;
  interviewToOfferDeltaPct: number;
  offersDelta: number;
  referralShareDeltaPct: number;
  verdict: 'improved' | 'regressed' | 'unchanged';
  summaryBullets: string[];
}

export function compareReportSnapshots(
  baseline: CandidateReportSnapshotDto,
  comparison: CandidateReportSnapshotDto
): SnapshotDiffResult {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const readinessDelta = round1(comparison.readinessIndex - baseline.readinessIndex);
  const applicationsDelta =
    comparison.metrics.totalApplications - baseline.metrics.totalApplications;
  const screenCallbackDeltaPct = round1(
    comparison.metrics.screenCallbackRatePct - baseline.metrics.screenCallbackRatePct
  );
  const interviewToOfferDeltaPct = round1(
    comparison.metrics.interviewToOfferPct - baseline.metrics.interviewToOfferPct
  );
  const offersDelta = comparison.metrics.offersReceived - baseline.metrics.offersReceived;
  const referralShareDeltaPct = round1(
    comparison.metrics.referralSharePct - baseline.metrics.referralSharePct
  );

  const verdict: SnapshotDiffResult['verdict'] =
    readinessDelta > 2 || offersDelta > 0
      ? 'improved'
      : readinessDelta < -2
        ? 'regressed'
        : 'unchanged';

  const summaryBullets: string[] = [
    `Readiness Index shifted by ${readinessDelta >= 0 ? '+' : ''}${readinessDelta} pts (${baseline.readinessIndex} → ${comparison.readinessIndex}).`,
    `Screen callback rate changed by ${screenCallbackDeltaPct >= 0 ? '+' : ''}${screenCallbackDeltaPct}%.`,
    `Referral-backed submission share moved by ${referralShareDeltaPct >= 0 ? '+' : ''}${referralShareDeltaPct}%.`,
  ];
  if (offersDelta !== 0) {
    summaryBullets.push(
      `Offer count changed by ${offersDelta > 0 ? `+${offersDelta}` : String(offersDelta)}.`
    );
  }

  return {
    baselineReportId: baseline.id,
    comparisonReportId: comparison.id,
    baselineTitle: baseline.title,
    comparisonTitle: comparison.title,
    readinessDelta,
    applicationsDelta,
    screenCallbackDeltaPct,
    interviewToOfferDeltaPct,
    offersDelta,
    referralShareDeltaPct,
    verdict,
    summaryBullets,
  };
}

export interface BenchmarkAlignmentEntry {
  stage: string;
  observedPct: number;
  marketP25: number;
  marketMedian: number;
  marketP75: number;
  percentileBand: 'top_quartile' | 'above_median' | 'below_median' | 'needs_attention';
  gapToMedianPct: number;
}

export function buildMarketBenchmarkAlignment(
  snapshot: CandidateReportSnapshotDto
): BenchmarkAlignmentEntry[] {
  const screenPct = snapshot.metrics.screenCallbackRatePct;
  const interviewStage = snapshot.funnelStages.find((s) => s.stage === 'interviewing');
  const offerStage = snapshot.funnelStages.find((s) => s.stage === 'offer');
  const techPct = interviewStage?.conversionFromPrevPct ?? 0;
  const offerPct = offerStage?.conversionFromPrevPct ?? 0;

  const specs = [
    { stage: 'Application → Screen', observed: screenPct, p25: 8, median: 16, p75: 28 },
    { stage: 'Screen → Technical/Onsite', observed: techPct, p25: 35, median: 52, p75: 68 },
    { stage: 'Technical/Onsite → Offer', observed: offerPct, p25: 20, median: 33, p75: 50 },
  ];

  return specs.map((sp) => ({
    stage: sp.stage,
    observedPct: sp.observed,
    marketP25: sp.p25,
    marketMedian: sp.median,
    marketP75: sp.p75,
    percentileBand: classifyBenchmark(sp.observed, sp.median, sp.p75, sp.p25),
    gapToMedianPct: Math.round((sp.observed - sp.median) * 10) / 10,
  }));
}

export interface InterviewRoundBreakdown {
  roundType: string;
  total: number;
  completed: number;
  positiveOutcomes: number;
  passRatePct: number;
}

export function buildInterviewRoundBreakdown(
  interviews: readonly ReportInterviewRow[]
): InterviewRoundBreakdown[] {
  const buckets = new Map<string, { total: number; completed: number; positive: number }>();
  for (const iv of interviews) {
    const cur = buckets.get(iv.round_type) ?? { total: 0, completed: 0, positive: 0 };
    cur.total += 1;
    if (iv.status === 'completed') cur.completed += 1;
    if (iv.outcome === 'strong_yes' || iv.outcome === 'yes') cur.positive += 1;
    buckets.set(iv.round_type, cur);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .map(([roundType, st]) => ({
      roundType,
      total: st.total,
      completed: st.completed,
      positiveOutcomes: st.positive,
      passRatePct: st.completed > 0 ? Math.round((st.positive / st.completed) * 1000) / 10 : 0,
    }));
}

export interface WeeklyApplicationCohortPoint {
  weekStart: string;
  submitted: number;
  reachedInterview: number;
  offers: number;
  avgMatchScore: number;
}

export function buildWeeklyApplicationCohorts(
  applications: readonly ReportApplicationRow[]
): WeeklyApplicationCohortPoint[] {
  const cohorts = new Map<
    string,
    { submitted: number; interviews: number; offers: number; matchSum: number; matchCount: number }
  >();

  for (const app of applications) {
    const refIso = app.applied_at ?? app.created_at;
    const ms = Date.parse(refIso);
    if (!Number.isFinite(ms)) continue;
    const d = new Date(ms);
    const day = d.getUTCDay();
    const diffToMon = (day + 6) % 7;
    const weekStart = new Date(ms - diffToMon * 86_400_000).toISOString().slice(0, 10);

    const bucket = cohorts.get(weekStart) ?? {
      submitted: 0,
      interviews: 0,
      offers: 0,
      matchSum: 0,
      matchCount: 0,
    };
    bucket.submitted += 1;
    if (
      ['screening', 'interviewing', 'technical', 'onsite', 'offer_received', 'offer_accepted'].includes(
        app.status
      )
    ) {
      bucket.interviews += 1;
    }
    if (app.status === 'offer_received' || app.status === 'offer_accepted') {
      bucket.offers += 1;
    }
    if (app.match_score !== null && Number.isFinite(app.match_score)) {
      bucket.matchSum += app.match_score;
      bucket.matchCount += 1;
    }
    cohorts.set(weekStart, bucket);
  }

  return [...cohorts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([weekStart, st]) => ({
      weekStart,
      submitted: st.submitted,
      reachedInterview: st.interviews,
      offers: st.offers,
      avgMatchScore: st.matchCount > 0 ? Math.round((st.matchSum / st.matchCount) * 10) / 10 : 0,
    }));
}

export function buildExecutiveRecommendationMatrix(
  snapshot: CandidateReportSnapshotDto
): Array<{
  area: string;
  currentValue: string;
  targetValue: string;
  status: 'on_track' | 'watch' | 'action_required';
  nextStep: string;
}> {
  return [
    {
      area: 'Application Volume',
      currentValue: `${snapshot.metrics.totalApplications} submitted`,
      targetValue: '12+ per 30d',
      status: snapshot.metrics.totalApplications >= 12 ? 'on_track' : snapshot.metrics.totalApplications >= 6 ? 'watch' : 'action_required',
      nextStep: 'Prioritize Ready-to-Apply saved jobs in high-conviction folders.',
    },
    {
      area: 'Screen Callback Rate',
      currentValue: `${snapshot.metrics.screenCallbackRatePct}%`,
      targetValue: '20%+ target',
      status: snapshot.metrics.screenCallbackRatePct >= 20 ? 'on_track' : snapshot.metrics.screenCallbackRatePct >= 12 ? 'watch' : 'action_required',
      nextStep: 'Align top 3 resume summary bullets with target JD keywords.',
    },
    {
      area: 'Referral Backing',
      currentValue: `${snapshot.metrics.referralSharePct}%`,
      targetValue: '30%+ target',
      status: snapshot.metrics.referralSharePct >= 30 ? 'on_track' : snapshot.metrics.referralSharePct >= 15 ? 'watch' : 'action_required',
      nextStep: 'Request warm alumni or 2nd-degree referrals before cold applying.',
    },
    {
      area: 'Readiness Index',
      currentValue: `${snapshot.readinessIndex}/100`,
      targetValue: '80+/100',
      status: snapshot.readinessIndex >= 80 ? 'on_track' : snapshot.readinessIndex >= 65 ? 'watch' : 'action_required',
      nextStep: 'Complete 2 timed technical/system-design mock loops this week.',
    },
  ];
}
