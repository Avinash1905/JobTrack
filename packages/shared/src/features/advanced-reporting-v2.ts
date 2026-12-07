import { z } from 'zod';

export const REPORT_DATASETS_V2 = [
  'applications_funnel',
  'interview_loops',
  'compensation_offers',
  'source_attribution',
  'career_velocity',
  'cohort_retention',
] as const;
export type ReportDatasetV2 = (typeof REPORT_DATASETS_V2)[number];

export const REPORT_CHART_TYPES_V2 = ['bar', 'line', 'funnel', 'table', 'area', 'kpi_grid'] as const;
export type ReportChartTypeV2 = (typeof REPORT_CHART_TYPES_V2)[number];

export const REPORT_EXPORT_FORMATS_V2 = ['csv', 'json', 'markdown', 'html'] as const;
export type ReportExportFormatV2 = (typeof REPORT_EXPORT_FORMATS_V2)[number];

export const REPORT_CADENCES_V2 = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;
export type ReportCadenceV2 = (typeof REPORT_CADENCES_V2)[number];

export interface ReportTemplateCatalogEntryV2 {
  templateKey: string;
  name: string;
  description: string;
  dataset: ReportDatasetV2;
  chartType: ReportChartTypeV2;
  defaultMetrics: readonly string[];
  defaultDimensions: readonly string[];
}

export const EXECUTIVE_REPORT_TEMPLATES_V2: readonly ReportTemplateCatalogEntryV2[] = [
  {
    templateKey: 'funnel_conversion_audit',
    name: 'Executive Application Funnel Audit',
    description: 'End-to-end conversion from application submission to screen, onsite, and offer.',
    dataset: 'applications_funnel',
    chartType: 'funnel',
    defaultMetrics: ['applications_count', 'responses_count', 'interviews_count', 'offers_count', 'response_rate_pct'],
    defaultDimensions: ['period_label'],
  },
  {
    templateKey: 'source_roi_attribution',
    name: 'Channel & Referral ROI Attribution',
    description: 'Compares referral, direct career site, recruiter, and job board offer yield.',
    dataset: 'source_attribution',
    chartType: 'bar',
    defaultMetrics: ['applications_count', 'interviews_count', 'offers_count', 'interview_to_offer_pct'],
    defaultDimensions: ['dimension_key'],
  },
  {
    templateKey: 'compensation_benchmark_brief',
    name: 'Compensation Band & Offer Progression',
    description: 'Tracks median base & total compensation across interview loops and offers.',
    dataset: 'compensation_offers',
    chartType: 'line',
    defaultMetrics: ['offers_count', 'median_comp_usd', 'avg_cycle_days'],
    defaultDimensions: ['period_label'],
  },
  {
    templateKey: 'cohort_velocity_sla',
    name: 'Cycle Time & Response SLA Monitor',
    description: 'Measures recruiter turnaround latency and flags stage bottlenecks via Z-score anomalies.',
    dataset: 'cohort_retention',
    chartType: 'area',
    defaultMetrics: ['avg_cycle_days', 'response_rate_pct', 'satisfaction_score'],
    defaultDimensions: ['period_label'],
  },
];

export interface KpiFormulaSpecV2 {
  key: string;
  label: string;
  unit: 'percent' | 'count' | 'days' | 'usd' | 'score';
  formulaDescription: string;
  higherIsBetter: boolean;
}

export const KPI_FORMULA_CATALOG_V2: readonly KpiFormulaSpecV2[] = [
  {
    key: 'response_rate_pct',
    label: 'Recruiter Response Rate',
    unit: 'percent',
    formulaDescription: '(responses_count / applications_count) * 100',
    higherIsBetter: true,
  },
  {
    key: 'interview_to_offer_pct',
    label: 'Interview-to-Offer Yield',
    unit: 'percent',
    formulaDescription: '(offers_count / interviews_count) * 100',
    higherIsBetter: true,
  },
  {
    key: 'avg_cycle_days',
    label: 'Median Decision Cycle Time',
    unit: 'days',
    formulaDescription: 'Mean days from application submission to terminal stage decision',
    higherIsBetter: false,
  },
  {
    key: 'median_comp_usd',
    label: 'Median Total Compensation',
    unit: 'usd',
    formulaDescription: '50th percentile annualized total compensation across active offers',
    higherIsBetter: true,
  },
];

export const CreateReportDefinitionSchemaV2 = z.object({
  name: z.string().min(3).max(120),
  description: z.string().max(400).default(''),
  templateKey: z.string().max(80).default('custom'),
  dataset: z.enum(REPORT_DATASETS_V2),
  metrics: z.array(z.string().min(2).max(60)).min(1).max(12),
  dimensions: z.array(z.string().min(2).max(60)).min(1).max(6),
  chartType: z.enum(REPORT_CHART_TYPES_V2).default('bar'),
});
export type CreateReportDefinitionInputV2 = z.infer<typeof CreateReportDefinitionSchemaV2>;

export interface AnomalyPointV2 {
  index: number;
  label: string;
  value: number;
  zScore: number;
  direction: 'spike' | 'drop';
}

export function detectZScoreAnomaliesV2(
  points: readonly { label: string; value: number }[],
  threshold = 1.65
): AnomalyPointV2[] {
  if (points.length < 3) return [];
  let sum = 0;
  for (const pt of points) {
    sum += pt.value;
  }
  const mean = sum / points.length;
  let sqDiffSum = 0;
  for (const pt of points) {
    const d = pt.value - mean;
    sqDiffSum += d * d;
  }
  const stdDev = Math.sqrt(sqDiffSum / points.length);
  if (stdDev <= 1e-6) return [];

  const anomalies: AnomalyPointV2[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (!pt) continue;
    const z = (pt.value - mean) / stdDev;
    if (Math.abs(z) >= threshold) {
      anomalies.push({
        index: i,
        label: pt.label,
        value: pt.value,
        zScore: Number(z.toFixed(2)),
        direction: z >= 0 ? 'spike' : 'drop',
      });
    }
  }
  return anomalies;
}

export function computeLinearTrendSlopeV2(values: readonly number[]): {
  slope: number;
  intercept: number;
  nextForecast: number;
} {
  const n = values.length;
  if (n === 0) return { slope: 0, intercept: 0, nextForecast: 0 };
  if (n === 1) {
    const first = values[0] ?? 0;
    return { slope: 0, intercept: first, nextForecast: first };
  }
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i += 1) {
    const y = values[i] ?? 0;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-9) {
    const mean = sumY / n;
    return { slope: 0, intercept: mean, nextForecast: mean };
  }
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const nextForecast = slope * n + intercept;
  return {
    slope: Number(slope.toFixed(3)),
    intercept: Number(intercept.toFixed(2)),
    nextForecast: Number(Math.max(0, nextForecast).toFixed(2)),
  };
}

export interface FunnelDropoffStepV2 {
  stageFrom: string;
  stageTo: string;
  fromCount: number;
  toCount: number;
  conversionPct: number;
  dropoffPct: number;
  severity: 'healthy' | 'watch' | 'bottleneck';
}

export interface ExecutiveBenchmarkTargetV2 {
  segment: string;
  targetResponseRatePct: number;
  targetInterviewToOfferPct: number;
  targetCycleDays: number;
}

export const EXECUTIVE_KPI_BENCHMARKS_V2: Record<string, ExecutiveBenchmarkTargetV2> = {
  junior_market: {
    segment: 'Early Career (L3)',
    targetResponseRatePct: 22,
    targetInterviewToOfferPct: 18,
    targetCycleDays: 26,
  },
  mid_market: {
    segment: 'Mid-Level (L4)',
    targetResponseRatePct: 32,
    targetInterviewToOfferPct: 24,
    targetCycleDays: 22,
  },
  senior_market: {
    segment: 'Senior (L5)',
    targetResponseRatePct: 40,
    targetInterviewToOfferPct: 28,
    targetCycleDays: 19,
  },
  staff_plus_market: {
    segment: 'Staff / Principal (L6+)',
    targetResponseRatePct: 46,
    targetInterviewToOfferPct: 32,
    targetCycleDays: 24,
  },
};

export function analyzeFunnelDropoffsV2(totals: {
  applications: number;
  responses: number;
  interviews: number;
  offers: number;
}): FunnelDropoffStepV2[] {
  const transitions = [
    { stageFrom: 'Applications', stageTo: 'Recruiter Responses', fromCount: totals.applications, toCount: totals.responses, minHealthy: 30 },
    { stageFrom: 'Recruiter Responses', stageTo: 'Technical / Onsite Loops', fromCount: totals.responses, toCount: totals.interviews, minHealthy: 45 },
    { stageFrom: 'Technical / Onsite Loops', stageTo: 'Written Offers', fromCount: totals.interviews, toCount: totals.offers, minHealthy: 20 },
  ];

  return transitions.map((t) => {
    const conv = t.fromCount > 0 ? Number(((t.toCount / t.fromCount) * 100).toFixed(1)) : 0;
    const drop = Number(Math.max(0, 100 - conv).toFixed(1));
    const severity: FunnelDropoffStepV2['severity'] =
      conv >= t.minHealthy ? 'healthy' : conv >= t.minHealthy * 0.65 ? 'watch' : 'bottleneck';
    return {
      stageFrom: t.stageFrom,
      stageTo: t.stageTo,
      fromCount: t.fromCount,
      toCount: t.toCount,
      conversionPct: conv,
      dropoffPct: drop,
      severity,
    };
  });
}

export function buildExecutiveNarrativeV2(input: {
  reportTitle: string;
  responseRatePct: number;
  interviewToOfferPct: number;
  meanCycleDays: number;
  trendSlope: number;
  benchmarkKey: keyof typeof EXECUTIVE_KPI_BENCHMARKS_V2;
  anomalies: readonly AnomalyPointV2[];
}): {
  headline: string;
  bullets: string[];
  recommendedLever: string;
} {
  const bench = EXECUTIVE_KPI_BENCHMARKS_V2[input.benchmarkKey] ?? EXECUTIVE_KPI_BENCHMARKS_V2.senior_market!;
  const respDelta = Number((input.responseRatePct - bench.targetResponseRatePct).toFixed(1));
  const yieldDelta = Number((input.interviewToOfferPct - bench.targetInterviewToOfferPct).toFixed(1));
  const trendWord = input.trendSlope > 0.5 ? 'accelerating' : input.trendSlope < -0.5 ? 'softening' : 'steady';

  const headline = `${input.reportTitle}: Response conversion is ${trendWord} at ${input.responseRatePct}% (${respDelta >= 0 ? '+' : ''}${respDelta}pp vs ${bench.segment}).`;
  const bullets = [
    `Interview-to-offer yield stands at ${input.interviewToOfferPct}% (${yieldDelta >= 0 ? '+' : ''}${yieldDelta}pp vs ${bench.targetInterviewToOfferPct}% benchmark).`,
    `Mean cycle duration is ${input.meanCycleDays} days against a ${bench.targetCycleDays}-day target SLA.`,
    input.anomalies.length > 0
      ? `Detected ${input.anomalies.length} statistical anomaly window(s), led by ${input.anomalies[0]?.label ?? 'recent'} (${input.anomalies[0]?.direction ?? 'shift'}, Z=${input.anomalies[0]?.zScore ?? 0}).`
      : 'No statistically significant Z-score outliers detected in the active window.',
  ];

  const recommendedLever =
    respDelta < 0
      ? 'Shift outreach mix toward employee referrals and tailored resumes to lift top-of-funnel response rate.'
      : yieldDelta < 0
        ? 'Focus sprint hours on mock technical & system design calibration to convert onsite loops into offers.'
        : 'Pipeline health exceeds target benchmarks; prioritize offer negotiation and compensation band benchmarking.';

  return { headline, bullets, recommendedLever };
}
