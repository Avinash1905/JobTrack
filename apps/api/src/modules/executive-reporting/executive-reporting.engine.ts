import { createHash } from 'node:crypto';
import type {
  ReportCadence,
  ReportDefinitionRow,
  ReportExportFormat,
  ReportMetricSnapshotRow,
} from './executive-reporting.types.js';

export interface CompiledReportRow {
  periodLabel: string;
  periodStart: string;
  dimensionKey: string;
  applicationsCount: number;
  responsesCount: number;
  interviewsCount: number;
  offersCount: number;
  responseRatePct: number;
  interviewToOfferPct: number;
  avgCycleDays: number;
  medianCompUsd: number;
  satisfactionScore: number;
}

export interface ReportAnomaly {
  metric: string;
  periodLabel: string;
  value: number;
  zScore: number;
  direction: 'spike' | 'drop';
}

export interface CompiledReportOutput {
  rows: CompiledReportRow[];
  summaryKpis: {
    totalApplications: number;
    totalResponses: number;
    totalInterviews: number;
    totalOffers: number;
    responseRatePct: number;
    interviewToOfferPct: number;
    meanCycleDays: number;
    meanMedianCompUsd: number;
    responseTrendSlope: number;
    nextPeriodForecastResponsePct: number;
  };
  anomalies: ReportAnomaly[];
  renderedArtifact: string;
  checksum: string;
}

export class ExecutiveReportingEngine {
  compileReport(
    definition: ReportDefinitionRow,
    snapshots: readonly ReportMetricSnapshotRow[],
    format: ReportExportFormat
  ): CompiledReportOutput {
    const rows: CompiledReportRow[] = snapshots.map((s) => ({
      periodLabel: s.period_label,
      periodStart: s.period_start,
      dimensionKey: s.dimension_key,
      applicationsCount: s.applications_count,
      responsesCount: s.responses_count,
      interviewsCount: s.interviews_count,
      offersCount: s.offers_count,
      responseRatePct:
        s.applications_count > 0
          ? Number(((s.responses_count / s.applications_count) * 100).toFixed(1))
          : 0,
      interviewToOfferPct:
        s.interviews_count > 0
          ? Number(((s.offers_count / s.interviews_count) * 100).toFixed(1))
          : 0,
      avgCycleDays: Number(s.avg_cycle_days.toFixed(1)),
      medianCompUsd: s.median_comp_usd,
      satisfactionScore: Number(s.satisfaction_score.toFixed(2)),
    }));

    if (definition.sort_dir === 'desc') {
      rows.sort((a, b) => b.periodStart.localeCompare(a.periodStart));
    } else {
      rows.sort((a, b) => a.periodStart.localeCompare(b.periodStart));
    }

    let totalApplications = 0;
    let totalResponses = 0;
    let totalInterviews = 0;
    let totalOffers = 0;
    let cycleSum = 0;
    let compSum = 0;
    let compCount = 0;

    for (const r of rows) {
      totalApplications += r.applicationsCount;
      totalResponses += r.responsesCount;
      totalInterviews += r.interviewsCount;
      totalOffers += r.offersCount;
      cycleSum += r.avgCycleDays;
      if (r.medianCompUsd > 0) {
        compSum += r.medianCompUsd;
        compCount += 1;
      }
    }

    const responseRatePct =
      totalApplications > 0 ? Number(((totalResponses / totalApplications) * 100).toFixed(1)) : 0;
    const interviewToOfferPct =
      totalInterviews > 0 ? Number(((totalOffers / totalInterviews) * 100).toFixed(1)) : 0;
    const meanCycleDays = rows.length > 0 ? Number((cycleSum / rows.length).toFixed(1)) : 0;
    const meanMedianCompUsd = compCount > 0 ? Math.round(compSum / compCount) : 0;

    const chronological = [...rows].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
    const responseRates = chronological.map((r) => r.responseRatePct);
    const trend = this.computeLinearTrend(responseRates);

    const anomalies = [
      ...this.detectAnomalies(
        'responseRatePct',
        chronological.map((r) => ({ label: r.periodLabel, value: r.responseRatePct }))
      ),
      ...this.detectAnomalies(
        'avgCycleDays',
        chronological.map((r) => ({ label: r.periodLabel, value: r.avgCycleDays }))
      ),
    ];

    const summaryKpis = {
      totalApplications,
      totalResponses,
      totalInterviews,
      totalOffers,
      responseRatePct,
      interviewToOfferPct,
      meanCycleDays,
      meanMedianCompUsd,
      responseTrendSlope: trend.slope,
      nextPeriodForecastResponsePct: trend.nextForecast,
    };

    const renderedArtifact = this.renderArtifact(definition.name, rows, summaryKpis, anomalies, format);
    const checksum = createHash('sha256').update(renderedArtifact).digest('hex').slice(0, 16);

    return {
      rows,
      summaryKpis,
      anomalies,
      renderedArtifact,
      checksum,
    };
  }

  computeNextRunIso(cadence: ReportCadence, hourUtc: number, fromDate = new Date()): string {
    const next = new Date(fromDate.getTime());
    next.setUTCHours(hourUtc, 0, 0, 0);
    if (next.getTime() <= fromDate.getTime()) {
      const daysToAdd =
        cadence === 'daily'
          ? 1
          : cadence === 'weekly'
            ? 7
            : cadence === 'biweekly'
              ? 14
              : cadence === 'monthly'
                ? 30
                : 90;
      next.setUTCDate(next.getUTCDate() + daysToAdd);
    }
    return next.toISOString();
  }

  private detectAnomalies(
    metric: string,
    points: readonly { label: string; value: number }[],
    threshold = 1.6
  ): ReportAnomaly[] {
    if (points.length < 3) return [];
    const mean = points.reduce((s, p) => s + p.value, 0) / points.length;
    const variance = points.reduce((s, p) => s + (p.value - mean) ** 2, 0) / points.length;
    const std = Math.sqrt(variance);
    if (std <= 1e-6) return [];

    const out: ReportAnomaly[] = [];
    for (const pt of points) {
      const z = (pt.value - mean) / std;
      if (Math.abs(z) >= threshold) {
        out.push({
          metric,
          periodLabel: pt.label,
          value: pt.value,
          zScore: Number(z.toFixed(2)),
          direction: z >= 0 ? 'spike' : 'drop',
        });
      }
    }
    return out;
  }

  private computeLinearTrend(values: readonly number[]): { slope: number; nextForecast: number } {
    const n = values.length;
    if (n <= 1) {
      return { slope: 0, nextForecast: values[0] ?? 0 };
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
      return { slope: 0, nextForecast: Number((sumY / n).toFixed(1)) };
    }
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    return {
      slope: Number(slope.toFixed(2)),
      nextForecast: Number(Math.max(0, Math.min(100, slope * n + intercept)).toFixed(1)),
    };
  }

  private renderArtifact(
    title: string,
    rows: readonly CompiledReportRow[],
    kpis: CompiledReportOutput['summaryKpis'],
    anomalies: readonly ReportAnomaly[],
    format: ReportExportFormat
  ): string {
    if (format === 'csv') {
      const header =
        'period_label,period_start,dimension,applications,responses,interviews,offers,response_rate_pct,offer_yield_pct,avg_cycle_days,median_comp_usd';
      const body = rows.map((r) =>
        [
          r.periodLabel,
          r.periodStart,
          `"${r.dimensionKey.replaceAll('"', '""')}"`,
          r.applicationsCount,
          r.responsesCount,
          r.interviewsCount,
          r.offersCount,
          r.responseRatePct,
          r.interviewToOfferPct,
          r.avgCycleDays,
          r.medianCompUsd,
        ].join(',')
      );
      return [header, ...body].join('\n');
    }

    if (format === 'markdown') {
      const lines = [
        `# ${title}`,
        `- **Applications**: ${kpis.totalApplications} | **Responses**: ${kpis.totalResponses} (${kpis.responseRatePct}%)`,
        `- **Interviews**: ${kpis.totalInterviews} | **Offers**: ${kpis.totalOffers} (${kpis.interviewToOfferPct}% yield)`,
        `- **Mean Cycle Time**: ${kpis.meanCycleDays} days | **Mean Median Comp**: $${kpis.meanMedianCompUsd.toLocaleString()}`,
        '',
        '| Period | Segment | Apps | Responses | Interviews | Offers | Response % | Cycle Days |',
        '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
        ...rows.map(
          (r) =>
            `| ${r.periodLabel} | ${r.dimensionKey} | ${r.applicationsCount} | ${r.responsesCount} | ${r.interviewsCount} | ${r.offersCount} | ${r.responseRatePct}% | ${r.avgCycleDays}d |`
        ),
      ];
      if (anomalies.length > 0) {
        lines.push('', '## Detected Statistical Anomalies');
        for (const a of anomalies) {
          lines.push(`- **${a.periodLabel}** (${a.metric}): ${a.value} (${a.direction}, Z=${a.zScore})`);
        }
      }
      return lines.join('\n');
    }

    if (format === 'html') {
      const tableRows = rows
        .map(
          (r) =>
            `<tr><td>${this.escapeHtml(r.periodLabel)}</td><td>${this.escapeHtml(r.dimensionKey)}</td><td>${r.applicationsCount}</td><td>${r.responsesCount}</td><td>${r.interviewsCount}</td><td>${r.offersCount}</td><td>${r.responseRatePct}%</td></tr>`
        )
        .join('');
      return [
        '<!doctype html><html><head><meta charset="utf-8"><title>',
        this.escapeHtml(title),
        '</title><style>body{font-family:system-ui,sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}</style></head><body>',
        `<h1>${this.escapeHtml(title)}</h1>`,
        `<p>Response Rate: <strong>${kpis.responseRatePct}%</strong> | Offer Yield: <strong>${kpis.interviewToOfferPct}%</strong> | Mean Cycle: <strong>${kpis.meanCycleDays}d</strong></p>`,
        `<table><thead><tr><th>Period</th><th>Segment</th><th>Apps</th><th>Responses</th><th>Interviews</th><th>Offers</th><th>Response %</th></tr></thead><tbody>${tableRows}</tbody></table>`,
        '</body></html>',
      ].join('');
    }

    return JSON.stringify({ title, summaryKpis: kpis, anomalies, rows }, null, 2);
  }

  private escapeHtml(val: string): string {
    return val
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  diagnoseFunnelBottlenecks(kpis: CompiledReportOutput['summaryKpis']) {
    const steps = [
      {
        stageFrom: 'Applications',
        stageTo: 'Recruiter Responses',
        fromCount: kpis.totalApplications,
        toCount: kpis.totalResponses,
        minHealthy: 30,
      },
      {
        stageFrom: 'Recruiter Responses',
        stageTo: 'Interview Loops',
        fromCount: kpis.totalResponses,
        toCount: kpis.totalInterviews,
        minHealthy: 45,
      },
      {
        stageFrom: 'Interview Loops',
        stageTo: 'Written Offers',
        fromCount: kpis.totalInterviews,
        toCount: kpis.totalOffers,
        minHealthy: 20,
      },
    ];

    return steps.map((step) => {
      const conversionPct =
        step.fromCount > 0 ? Number(((step.toCount / step.fromCount) * 100).toFixed(1)) : 0;
      const dropoffPct = Number(Math.max(0, 100 - conversionPct).toFixed(1));
      const status =
        conversionPct >= step.minHealthy
          ? 'healthy'
          : conversionPct >= step.minHealthy * 0.65
            ? 'watch'
            : 'bottleneck';
      return {
        stageFrom: step.stageFrom,
        stageTo: step.stageTo,
        fromCount: step.fromCount,
        toCount: step.toCount,
        conversionPct,
        dropoffPct,
        status,
      };
    });
  }

  comparePeriodCohorts(
    earlier: readonly CompiledReportRow[],
    recent: readonly CompiledReportRow[]
  ) {
    const summarize = (list: readonly CompiledReportRow[]) => {
      const apps = list.reduce((s, r) => s + r.applicationsCount, 0);
      const resp = list.reduce((s, r) => s + r.responsesCount, 0);
      const ints = list.reduce((s, r) => s + r.interviewsCount, 0);
      const offs = list.reduce((s, r) => s + r.offersCount, 0);
      const avgCycle =
        list.length > 0
          ? Number((list.reduce((s, r) => s + r.avgCycleDays, 0) / list.length).toFixed(1))
          : 0;
      return {
        applications: apps,
        responses: resp,
        interviews: ints,
        offers: offs,
        responseRatePct: apps > 0 ? Number(((resp / apps) * 100).toFixed(1)) : 0,
        offerYieldPct: ints > 0 ? Number(((offs / ints) * 100).toFixed(1)) : 0,
        avgCycleDays: avgCycle,
      };
    };

    const prev = summarize(earlier);
    const curr = summarize(recent);
    return {
      earlier: prev,
      recent: curr,
      deltas: {
        responseRatePp: Number((curr.responseRatePct - prev.responseRatePct).toFixed(1)),
        offerYieldPp: Number((curr.offerYieldPct - prev.offerYieldPct).toFixed(1)),
        cycleDaysDelta: Number((curr.avgCycleDays - prev.avgCycleDays).toFixed(1)),
      },
    };
  }

  evaluateKpiThresholds(
    kpis: CompiledReportOutput['summaryKpis'],
    rules: readonly {
      metric: 'response_rate_pct' | 'interview_to_offer_pct' | 'avg_cycle_days' | 'median_comp_usd';
      operator: 'lt' | 'lte' | 'gt' | 'gte';
      threshold: number;
      severity: 'info' | 'warning' | 'critical';
    }[]
  ) {
    const metricLookup: Record<string, number> = {
      response_rate_pct: kpis.responseRatePct,
      interview_to_offer_pct: kpis.interviewToOfferPct,
      avg_cycle_days: kpis.meanCycleDays,
      median_comp_usd: kpis.meanMedianCompUsd,
    };

    const triggered: Array<{
      metric: string;
      actualValue: number;
      threshold: number;
      operator: string;
      severity: string;
    }> = [];

    for (const rule of rules) {
      const actual = metricLookup[rule.metric] ?? 0;
      const hit =
        rule.operator === 'lt'
          ? actual < rule.threshold
          : rule.operator === 'lte'
            ? actual <= rule.threshold
            : rule.operator === 'gt'
              ? actual > rule.threshold
              : actual >= rule.threshold;
      if (hit) {
        triggered.push({
          metric: rule.metric,
          actualValue: actual,
          threshold: rule.threshold,
          operator: rule.operator,
          severity: rule.severity,
        });
      }
    }
    return triggered;
  }
}
