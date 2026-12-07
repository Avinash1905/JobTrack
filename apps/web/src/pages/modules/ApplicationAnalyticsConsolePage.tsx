import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  FlaskConical,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type AnalyticsTab = 'funnel' | 'velocity' | 'cohorts' | 'attribution' | 'experiments' | 'goals';
type AttributionModelKey = 'firstTouch' | 'lastTouch' | 'linear' | 'timeDecay' | 'uShaped';

interface StageMetric {
  stageKey: string;
  label: string;
  count: number;
  cumulativeReached: number;
  stepConversionPct: number;
  wilsonLowerPct: number;
  wilsonUpperPct: number;
  benchmarkPct: number;
  avgDaysInStage: number;
  p90DaysInStage: number;
  slaTargetDays: number;
  slaBreachCount: number;
  hazardRatePct: number;
}

interface VelocityPoint {
  weekStart: string;
  submitted: number;
  responses: number;
  interviews: number;
  offers: number;
  rollingAvg: number;
  forecast: number;
}

interface CohortRow {
  id: string;
  cohortLabel: string;
  applicationsCount: number;
  w1Pct: number;
  w2Pct: number;
  w4Pct: number;
  w8Pct: number;
  w12Pct: number;
  offerPct: number;
  ghostedPct: number;
  avgMatchScore: number;
}

interface AttributionChannel {
  channel: string;
  applicationsCount: number;
  outcomesCount: number;
  firstTouch: number;
  lastTouch: number;
  linear: number;
  timeDecay: number;
  uShaped: number;
  avgMatchScore: number;
}

interface ExperimentItem {
  id: string;
  title: string;
  dimension: string;
  controlLabel: string;
  variantLabel: string;
  controlTrials: number;
  controlSuccesses: number;
  variantTrials: number;
  variantSuccesses: number;
  pValue: number;
  upliftPct: number;
  status: 'running' | 'concluded' | 'paused';
  winner: 'control' | 'variant' | 'inconclusive';
}

interface GoalItem {
  id: string;
  metricKey: string;
  label: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  period: 'weekly' | 'monthly' | 'quarterly';
  status: 'on_track' | 'at_risk' | 'behind' | 'achieved';
  dueAt: string;
}

const INITIAL_STAGES: StageMetric[] = [
  {
    stageKey: 'saved',
    label: 'Saved / Triaging',
    count: 14,
    cumulativeReached: 128,
    stepConversionPct: 89.1,
    wilsonLowerPct: 82.5,
    wilsonUpperPct: 93.4,
    benchmarkPct: 72.0,
    avgDaysInStage: 1.8,
    p90DaysInStage: 4.1,
    slaTargetDays: 2,
    slaBreachCount: 1,
    hazardRatePct: 10.9,
  },
  {
    stageKey: 'applied',
    label: 'Applied',
    count: 42,
    cumulativeReached: 114,
    stepConversionPct: 31.6,
    wilsonLowerPct: 23.8,
    wilsonUpperPct: 40.6,
    benchmarkPct: 24.0,
    avgDaysInStage: 8.4,
    p90DaysInStage: 19.2,
    slaTargetDays: 7,
    slaBreachCount: 6,
    hazardRatePct: 68.4,
  },
  {
    stageKey: 'screening',
    label: 'Recruiter Screen',
    count: 9,
    cumulativeReached: 36,
    stepConversionPct: 61.1,
    wilsonLowerPct: 44.9,
    wilsonUpperPct: 75.2,
    benchmarkPct: 58.0,
    avgDaysInStage: 4.9,
    p90DaysInStage: 9.0,
    slaTargetDays: 5,
    slaBreachCount: 2,
    hazardRatePct: 38.9,
  },
  {
    stageKey: 'technical_assessment',
    label: 'Technical / Take-Home',
    count: 6,
    cumulativeReached: 22,
    stepConversionPct: 54.5,
    wilsonLowerPct: 34.7,
    wilsonUpperPct: 73.1,
    benchmarkPct: 50.0,
    avgDaysInStage: 6.2,
    p90DaysInStage: 11.4,
    slaTargetDays: 6,
    slaBreachCount: 1,
    hazardRatePct: 45.5,
  },
  {
    stageKey: 'onsite_interview',
    label: 'Loop / Onsite',
    count: 4,
    cumulativeReached: 12,
    stepConversionPct: 58.3,
    wilsonLowerPct: 31.9,
    wilsonUpperPct: 80.7,
    benchmarkPct: 39.0,
    avgDaysInStage: 5.5,
    p90DaysInStage: 10.2,
    slaTargetDays: 6,
    slaBreachCount: 0,
    hazardRatePct: 41.7,
  },
  {
    stageKey: 'final_round',
    label: 'Executive / HM Final',
    count: 2,
    cumulativeReached: 7,
    stepConversionPct: 71.4,
    wilsonLowerPct: 35.9,
    wilsonUpperPct: 91.8,
    benchmarkPct: 60.0,
    avgDaysInStage: 3.9,
    p90DaysInStage: 7.5,
    slaTargetDays: 4,
    slaBreachCount: 0,
    hazardRatePct: 28.6,
  },
  {
    stageKey: 'offer_received',
    label: 'Offer Extended',
    count: 2,
    cumulativeReached: 5,
    stepConversionPct: 80.0,
    wilsonLowerPct: 37.6,
    wilsonUpperPct: 96.4,
    benchmarkPct: 74.0,
    avgDaysInStage: 4.2,
    p90DaysInStage: 6.8,
    slaTargetDays: 5,
    slaBreachCount: 0,
    hazardRatePct: 20.0,
  },
  {
    stageKey: 'offer_accepted',
    label: 'Offer Accepted',
    count: 4,
    cumulativeReached: 4,
    stepConversionPct: 100.0,
    wilsonLowerPct: 51.0,
    wilsonUpperPct: 100.0,
    benchmarkPct: 100.0,
    avgDaysInStage: 0,
    p90DaysInStage: 0,
    slaTargetDays: 0,
    slaBreachCount: 0,
    hazardRatePct: 0,
  },
];

const INITIAL_VELOCITY: VelocityPoint[] = [
  { weekStart: '2026-09-21', submitted: 10, responses: 3, interviews: 1, offers: 0, rollingAvg: 10.0, forecast: 10.0 },
  { weekStart: '2026-09-28', submitted: 14, responses: 4, interviews: 2, offers: 0, rollingAvg: 12.0, forecast: 18.0 },
  { weekStart: '2026-10-05', submitted: 13, responses: 5, interviews: 2, offers: 1, rollingAvg: 12.3, forecast: 15.3 },
  { weekStart: '2026-10-12', submitted: 16, responses: 6, interviews: 3, offers: 0, rollingAvg: 13.3, forecast: 17.5 },
  { weekStart: '2026-10-19', submitted: 15, responses: 5, interviews: 3, offers: 1, rollingAvg: 14.5, forecast: 17.4 },
  { weekStart: '2026-10-26', submitted: 18, responses: 6, interviews: 4, offers: 1, rollingAvg: 15.5, forecast: 19.3 },
  { weekStart: '2026-11-02', submitted: 19, responses: 7, interviews: 4, offers: 1, rollingAvg: 17.0, forecast: 20.6 },
  { weekStart: '2026-11-09', submitted: 23, responses: 8, interviews: 5, offers: 1, rollingAvg: 18.8, forecast: 23.6 },
];

const INITIAL_COHORTS: CohortRow[] = [
  {
    id: 'coh_1',
    cohortLabel: 'Sep W3-W4 (Baseline Resume)',
    applicationsCount: 24,
    w1Pct: 87.5,
    w2Pct: 58.3,
    w4Pct: 33.3,
    w8Pct: 16.7,
    w12Pct: 8.3,
    offerPct: 4.2,
    ghostedPct: 41.7,
    avgMatchScore: 71.4,
  },
  {
    id: 'coh_2',
    cohortLabel: 'Oct W1-W2 (Quantified Bullets)',
    applicationsCount: 29,
    w1Pct: 93.1,
    w2Pct: 65.5,
    w4Pct: 41.4,
    w8Pct: 24.1,
    w12Pct: 13.8,
    offerPct: 6.9,
    ghostedPct: 31.0,
    avgMatchScore: 78.9,
  },
  {
    id: 'coh_3',
    cohortLabel: 'Oct W3-W4 (Referral + Tailored)',
    applicationsCount: 33,
    w1Pct: 97.0,
    w2Pct: 75.8,
    w4Pct: 51.5,
    w8Pct: 30.3,
    w12Pct: 18.2,
    offerPct: 9.1,
    ghostedPct: 21.2,
    avgMatchScore: 84.5,
  },
  {
    id: 'coh_4',
    cohortLabel: 'Nov W1-W2 (Staff Systems Track)',
    applicationsCount: 28,
    w1Pct: 96.4,
    w2Pct: 78.6,
    w4Pct: 53.6,
    w8Pct: 32.1,
    w12Pct: 0,
    offerPct: 7.1,
    ghostedPct: 17.9,
    avgMatchScore: 86.2,
  },
];

const INITIAL_ATTRIBUTION: AttributionChannel[] = [
  {
    channel: 'Employee Referral',
    applicationsCount: 22,
    outcomesCount: 13,
    firstTouch: 11.2,
    lastTouch: 12.6,
    linear: 11.9,
    timeDecay: 12.4,
    uShaped: 12.1,
    avgMatchScore: 87.3,
  },
  {
    channel: 'Direct Company Career Site',
    applicationsCount: 41,
    outcomesCount: 12,
    firstTouch: 10.4,
    lastTouch: 11.8,
    linear: 11.0,
    timeDecay: 11.5,
    uShaped: 11.2,
    avgMatchScore: 81.1,
  },
  {
    channel: 'Recruiter Inbound / LinkedIn',
    applicationsCount: 19,
    outcomesCount: 9,
    firstTouch: 8.6,
    lastTouch: 7.9,
    linear: 8.2,
    timeDecay: 8.0,
    uShaped: 8.3,
    avgMatchScore: 83.4,
  },
  {
    channel: 'Wellfound / Niche Boards',
    applicationsCount: 20,
    outcomesCount: 5,
    firstTouch: 4.8,
    lastTouch: 4.1,
    linear: 4.4,
    timeDecay: 4.2,
    uShaped: 4.5,
    avgMatchScore: 76.8,
  },
  {
    channel: 'Cold Aggregator Quick-Apply',
    applicationsCount: 26,
    outcomesCount: 2,
    firstTouch: 2.0,
    lastTouch: 1.6,
    linear: 1.8,
    timeDecay: 1.7,
    uShaped: 1.9,
    avgMatchScore: 68.5,
  },
];

const INITIAL_EXPERIMENTS: ExperimentItem[] = [
  {
    id: 'exp_1',
    title: 'Quantified System Latency Bullets vs Responsibility Summary',
    dimension: 'resume_variant',
    controlLabel: 'Standard Responsibilities',
    variantLabel: 'Metrics-First Architecture',
    controlTrials: 44,
    controlSuccesses: 8,
    variantTrials: 46,
    variantSuccesses: 18,
    pValue: 0.0241,
    upliftPct: 115.2,
    status: 'concluded',
    winner: 'variant',
  },
  {
    id: 'exp_2',
    title: 'Warm Alumni Outreach Before Portal Submission',
    dimension: 'referral_strategy',
    controlLabel: 'Cold Portal Apply',
    variantLabel: 'Alumni Coffee + Referral',
    controlTrials: 38,
    controlSuccesses: 7,
    variantTrials: 32,
    variantSuccesses: 15,
    pValue: 0.0086,
    upliftPct: 154.5,
    status: 'concluded',
    winner: 'variant',
  },
  {
    id: 'exp_3',
    title: 'Tuesday 08:30 Local Send vs Friday Afternoon Apply',
    dimension: 'apply_timing',
    controlLabel: 'Friday Afternoon',
    variantLabel: 'Tuesday Morning',
    controlTrials: 26,
    controlSuccesses: 6,
    variantTrials: 27,
    variantSuccesses: 9,
    pValue: 0.3912,
    upliftPct: 44.4,
    status: 'running',
    winner: 'inconclusive',
  },
];

const INITIAL_GOALS: GoalItem[] = [
  {
    id: 'gol_1',
    metricKey: 'weekly_applications',
    label: 'Weekly High-Fit Applications',
    currentValue: 18,
    targetValue: 15,
    unit: 'apps/wk',
    period: 'weekly',
    status: 'achieved',
    dueAt: '2026-12-14',
  },
  {
    id: 'gol_2',
    metricKey: 'response_rate_pct',
    label: 'Recruiter Screen Response Rate',
    currentValue: 31.6,
    targetValue: 30.0,
    unit: '%',
    period: 'monthly',
    status: 'achieved',
    dueAt: '2026-12-31',
  },
  {
    id: 'gol_3',
    metricKey: 'referral_share_pct',
    label: 'Referral-Backed Share',
    currentValue: 19.3,
    targetValue: 30.0,
    unit: '%',
    period: 'monthly',
    status: 'at_risk',
    dueAt: '2026-12-31',
  },
  {
    id: 'gol_4',
    metricKey: 'max_ghosted_pct',
    label: 'Max Ghosted Pipeline Cap',
    currentValue: 26.8,
    targetValue: 22.0,
    unit: '%',
    period: 'monthly',
    status: 'behind',
    dueAt: '2026-12-31',
  },
];

function heatmapColor(pct: number): string {
  if (pct >= 75) return 'rgba(16, 185, 129, 0.28)';
  if (pct >= 50) return 'rgba(79, 70, 229, 0.24)';
  if (pct >= 25) return 'rgba(245, 158, 11, 0.22)';
  if (pct > 0) return 'rgba(239, 68, 68, 0.16)';
  return 'var(--bg-subtle)';
}

export function ApplicationAnalyticsConsolePage() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('funnel');
  const [workModeFilter, setWorkModeFilter] = useState<'all' | 'remote' | 'hybrid' | 'onsite'>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [attributionModel, setAttributionModel] = useState<AttributionModelKey>('timeDecay');
  const [stages, setStages] = useState<StageMetric[]>(INITIAL_STAGES);
  const [experiments, setExperiments] = useState<ExperimentItem[]>(INITIAL_EXPERIMENTS);
  const [goals, setGoals] = useState<GoalItem[]>(INITIAL_GOALS);
  const [showExpForm, setShowExpForm] = useState(false);
  const [newExpTitle, setNewExpTitle] = useState('');
  const [newExpControl, setNewExpControl] = useState('Baseline');
  const [newExpVariant, setNewExpVariant] = useState('Challenger');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const scaleFactor = useMemo(() => {
    let f = 1;
    if (workModeFilter === 'remote') f *= 0.62;
    if (workModeFilter === 'hybrid') f *= 0.28;
    if (workModeFilter === 'onsite') f *= 0.14;
    if (roleFilter !== 'all') f *= 0.55;
    return f;
  }, [workModeFilter, roleFilter]);

  const filteredStages = useMemo(
    () =>
      stages.map((s) => ({
        ...s,
        cumulativeReached: Math.max(1, Math.round(s.cumulativeReached * scaleFactor)),
        count: Math.max(0, Math.round(s.count * scaleFactor)),
      })),
    [stages, scaleFactor]
  );

  const summary = useMemo(() => {
    const applied = filteredStages[1]?.cumulativeReached ?? 1;
    const screening = filteredStages[2]?.cumulativeReached ?? 0;
    const onsite = filteredStages[4]?.cumulativeReached ?? 0;
    const offers = filteredStages[6]?.cumulativeReached ?? 0;
    const totalBreaches = filteredStages.reduce((acc, s) => acc + s.slaBreachCount, 0);
    return {
      totalApps: filteredStages[0]?.cumulativeReached ?? 0,
      responseRate: Number(((screening / applied) * 100).toFixed(1)),
      interviewRate: Number(((onsite / applied) * 100).toFixed(1)),
      offerRate: Number(((offers / applied) * 100).toFixed(1)),
      totalBreaches,
    };
  }, [filteredStages]);

  const handleExport = (format: 'csv' | 'json') => {
    const payload =
      format === 'json'
        ? JSON.stringify({ workModeFilter, roleFilter, summary, stages: filteredStages, experiments, goals }, null, 2)
        : [
            'stage,reached,conversion_pct,benchmark_pct,avg_days,sla_breaches',
            ...filteredStages.map(
              (s) =>
                `"${s.label}",${s.cumulativeReached},${s.stepConversionPct},${s.benchmarkPct},${s.avgDaysInStage},${s.slaBreachCount}`
            ),
          ].join('\n');
    const blob = new Blob([payload], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `application-analytics.${format}`;
    link.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${format.toUpperCase()} analytics snapshot (${filteredStages.length} stages).`);
  };

  const handleAddExperiment = () => {
    if (!newExpTitle.trim()) return;
    const item: ExperimentItem = {
      id: `exp_${Date.now()}`,
      title: newExpTitle.trim(),
      dimension: 'resume_variant',
      controlLabel: newExpControl.trim() || 'Control',
      variantLabel: newExpVariant.trim() || 'Variant',
      controlTrials: 12,
      controlSuccesses: 2,
      variantTrials: 14,
      variantSuccesses: 5,
      pValue: 0.248,
      upliftPct: 114.3,
      status: 'running',
      winner: 'inconclusive',
    };
    setExperiments((prev) => [item, ...prev]);
    setNewExpTitle('');
    setShowExpForm(false);
  };

  const handleNudgeSlaTarget = (stageKey: string, delta: number) => {
    setStages((prev) =>
      prev.map((s) =>
        s.stageKey === stageKey
          ? { ...s, slaTargetDays: Math.max(1, s.slaTargetDays + delta) }
          : s
      )
    );
  };

  const handleIncrementGoal = (goalId: string) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const nextVal = Number((g.currentValue + (g.unit === '%' ? 1.5 : 1)).toFixed(1));
        const achieved = g.metricKey === 'max_ghosted_pct' ? nextVal <= g.targetValue : nextVal >= g.targetValue;
        return { ...g, currentValue: nextVal, status: achieved ? 'achieved' : 'on_track' };
      })
    );
  };

  const stageColumns: TableColumn<StageMetric>[] = [
    {
      key: 'label',
      header: 'Stage',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.label}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.count} active in stage</div>
        </div>
      ),
    },
    {
      key: 'cumulativeReached',
      header: 'Reached',
      render: (r) => <span style={{ fontWeight: 600 }}>{r.cumulativeReached}</span>,
    },
    {
      key: 'stepConversionPct',
      header: 'Step Conv (95% CI)',
      render: (r) => (
        <div>
          <span style={{ fontWeight: 600 }}>{r.stepConversionPct}%</span>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 6 }}>
            [{r.wilsonLowerPct}%–{r.wilsonUpperPct}%]
          </span>
        </div>
      ),
    },
    {
      key: 'benchmarkPct',
      header: 'vs Benchmark',
      render: (r) => {
        const diff = Number((r.stepConversionPct - r.benchmarkPct).toFixed(1));
        return (
          <Badge tone={diff >= 0 ? 'success' : 'warning'}>
            {diff >= 0 ? `+${diff}%` : `${diff}%`} vs {r.benchmarkPct}%
          </Badge>
        );
      },
    },
    {
      key: 'avgDaysInStage',
      header: 'Latency (Avg / P90)',
      render: (r) => (
        <span>
          {r.avgDaysInStage}d / <span style={{ color: 'var(--text-muted)' }}>{r.p90DaysInStage}d</span>
        </span>
      ),
    },
    {
      key: 'slaBreachCount',
      header: 'SLA Target & Breaches',
      render: (r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Badge tone={r.slaBreachCount > 2 ? 'danger' : r.slaBreachCount > 0 ? 'warning' : 'success'}>
            {r.slaTargetDays}d SLA · {r.slaBreachCount} breached
          </Badge>
          {r.slaTargetDays > 0 && (
            <button
              type="button"
              className="jt-btn jt-btn-ghost jt-btn-sm"
              onClick={() => handleNudgeSlaTarget(r.stageKey, 1)}
              title="Relax SLA by 1 day"
            >
              +1d
            </button>
          )}
        </div>
      ),
    },
  ];

  const maxReached = Math.max(1, filteredStages[0]?.cumulativeReached ?? 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Application Funnel Analytics Console</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Wilson-bounded stage conversion, multi-touch source attribution, cohort survival, and A/B strategy telemetry.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter role family"
            style={{
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              fontSize: 13,
            }}
          >
            <option value="all">All Role Families</option>
            <option value="backend">Backend Engineering</option>
            <option value="fullstack">Frontend / Full-Stack</option>
            <option value="platform">Platform / SRE</option>
          </select>
          <select
            value={workModeFilter}
            onChange={(e) => setWorkModeFilter(e.target.value as typeof workModeFilter)}
            aria-label="Filter work mode"
            style={{
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              fontSize: 13,
            }}
          >
            <option value="all">All Work Modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">Onsite</option>
          </select>
          <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={() => handleExport('csv')}>
            Export CSV
          </Button>
          <Button variant="primary" size="sm" leftIcon={<Download size={14} />} onClick={() => handleExport('json')}>
            Export JSON
          </Button>
        </div>
      </div>

      {exportNotice && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--info-bg)',
            color: 'var(--info-text)',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{exportNotice}</span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 600 }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="Tracked Applications"
          value={summary.totalApps}
          delta="+14.2% vs prior 30d"
          icon={<BarChart3 size={18} />}
        />
        <StatCard
          label="Response Rate"
          value={`${summary.responseRate}%`}
          delta="Benchmark: 24.0%"
          icon={<TrendingUp size={18} />}
        />
        <StatCard
          label="Loop / Onsite Rate"
          value={`${summary.interviewRate}%`}
          delta="2.4x higher via referral"
          icon={<Activity size={18} />}
        />
        <StatCard
          label="Offer Conversion"
          value={`${summary.offerRate}%`}
          delta="Median 31d to offer"
          icon={<CheckCircle2 size={18} />}
        />
        <StatCard
          label="Active SLA Breaches"
          value={summary.totalBreaches}
          delta="6 in Applied stage (>7d)"
          icon={<AlertTriangle size={18} />}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            ['funnel', 'Stepped Funnel & SLAs'],
            ['velocity', 'Velocity & Regression Forecast'],
            ['cohorts', 'Cohort Survival Heatmap'],
            ['attribution', 'Multi-Touch Attribution'],
            ['experiments', 'A/B Strategy Lab'],
            ['goals', 'Goal Targets'],
          ] as Array<[AnalyticsTab, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={activeTab === key ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'funnel' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader
              title="Stepped Funnel Conversion & Hazard Waterfall"
              subtitle="Bar widths reflect cumulative volume reaching each stage with Wilson 95% confidence bounds."
            />
            <CardBody>
              <svg viewBox="0 0 820 290" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {filteredStages.map((stage, idx) => {
                  const y = 12 + idx * 34;
                  const barWidth = Math.max(18, Math.round((stage.cumulativeReached / maxReached) * 460));
                  const fill =
                    stage.stepConversionPct >= stage.benchmarkPct
                      ? 'var(--brand-500)'
                      : '#f59e0b';
                  return (
                    <g key={stage.stageKey}>
                      <text x="8" y={y + 18} fontSize="12" fontWeight="600" fill="var(--text-primary)">
                        {stage.label}
                      </text>
                      <rect
                        x="185"
                        y={y + 3}
                        width={460}
                        height={22}
                        rx="5"
                        fill="var(--bg-subtle)"
                      />
                      <rect x="185" y={y + 3} width={barWidth} height={22} rx="5" fill={fill} opacity="0.9" />
                      <text x="660" y={y + 18} fontSize="12" fontWeight="600" fill="var(--text-primary)">
                        {stage.cumulativeReached} ({stage.stepConversionPct}%)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Stage SLA & Bottleneck Diagnostics"
              subtitle="Adjust SLA targets inline to calibrate overdue pipeline nudges."
            />
            <CardBody>
              <DataTable columns={stageColumns} rows={filteredStages} rowKey={(r) => r.stageKey} />
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'velocity' && (
        <Card>
          <CardHeader
            title="Weekly Submission Velocity & Linear Regression Forecast"
            subtitle="Compares weekly applications submitted, rolling 4-week average, and next-week OLS projection."
          />
          <CardBody>
            <svg viewBox="0 0 820 260" style={{ width: '100%', height: 'auto', display: 'block' }}>
              <line x1="50" y1="210" x2="790" y2="210" stroke="var(--border-strong)" strokeWidth="1" />
              <line x1="50" y1="20" x2="50" y2="210" stroke="var(--border-strong)" strokeWidth="1" />
              {INITIAL_VELOCITY.map((pt, i) => {
                const x = 85 + i * 92;
                const hSub = Math.round((pt.submitted / 26) * 165);
                const hResp = Math.round((pt.responses / 26) * 165);
                return (
                  <g key={pt.weekStart}>
                    <rect x={x - 16} y={210 - hSub} width="16" height={hSub} rx="3" fill="var(--brand-500)" />
                    <rect x={x + 2} y={210 - hResp} width="14" height={hResp} rx="3" fill="#10b981" />
                    <text x={x - 22} y="228" fontSize="10.5" fill="var(--text-muted)">
                      {pt.weekStart.slice(5)}
                    </text>
                    <text x={x - 12} y={204 - hSub} fontSize="10.5" fontWeight="600" fill="var(--text-primary)">
                      {pt.submitted}
                    </text>
                  </g>
                );
              })}
              <polyline
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                points={INITIAL_VELOCITY.map((pt, i) => `${85 + i * 92},${210 - Math.round((pt.forecast / 26) * 165)}`).join(' ')}
              />
            </svg>
            <div style={{ display: 'flex', gap: 18, fontSize: 12.5, marginTop: 10, color: 'var(--text-secondary)' }}>
              <span>
                <strong style={{ color: 'var(--brand-500)' }}>Blue Bars:</strong> Weekly Submitted
              </span>
              <span>
                <strong style={{ color: '#10b981' }}>Green Bars:</strong> Recruiter Responses
              </span>
              <span>
                <strong style={{ color: '#f59e0b' }}>Amber Line:</strong> OLS Forecast
              </span>
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'cohorts' && (
        <Card>
          <CardHeader
            title="Bi-Weekly Cohort Survival & Ghosting Heatmap"
            subtitle="Tracks how each application batch retains active pipeline momentum from Week 1 through Week 12."
          />
          <CardBody>
            <div className="jt-table-wrap">
              <table className="jt-table">
                <thead>
                  <tr>
                    <th>Cohort</th>
                    <th>Apps</th>
                    <th>W1 Active</th>
                    <th>W2 Active</th>
                    <th>W4 Active</th>
                    <th>W8 Active</th>
                    <th>W12 Active</th>
                    <th>Offer %</th>
                    <th>Ghosted %</th>
                  </tr>
                </thead>
                <tbody>
                  {INITIAL_COHORTS.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{c.cohortLabel}</td>
                      <td>{c.applicationsCount}</td>
                      {[c.w1Pct, c.w2Pct, c.w4Pct, c.w8Pct, c.w12Pct].map((val, idx) => (
                        <td
                          key={idx}
                          style={{
                            background: heatmapColor(val),
                            fontWeight: 600,
                            textAlign: 'center',
                          }}
                        >
                          {val}%
                        </td>
                      ))}
                      <td>
                        <Badge tone="success">{c.offerPct}%</Badge>
                      </td>
                      <td>
                        <Badge tone={c.ghostedPct > 30 ? 'danger' : 'neutral'}>{c.ghostedPct}%</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'attribution' && (
        <Card>
          <CardHeader
            title="Multi-Touch Source Attribution Engine"
            subtitle="Compare credit across First-Touch, Last-Touch, Linear, Time-Decay, and U-Shaped models."
            actions={
              <select
                value={attributionModel}
                onChange={(e) => setAttributionModel(e.target.value as AttributionModelKey)}
                aria-label="Attribution model"
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              >
                <option value="timeDecay">Time-Decay (Recommended)</option>
                <option value="uShaped">U-Shaped (40/20/40)</option>
                <option value="firstTouch">First-Touch</option>
                <option value="lastTouch">Last-Touch</option>
                <option value="linear">Linear Equal</option>
              </select>
            }
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {INITIAL_ATTRIBUTION.map((ch) => {
                const credit = ch[attributionModel];
                const pct = Math.min(100, Math.round((credit / 14) * 100));
                return (
                  <div key={ch.channel} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>{ch.channel}</span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {credit.toFixed(1)} attributed outcomes · {ch.applicationsCount} apps · Match {ch.avgMatchScore}%
                      </span>
                    </div>
                    <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand-500)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'experiments' && (
        <Card>
          <CardHeader
            title="A/B Application Strategy Experiments"
            subtitle="Two-proportion z-test evaluation across resume variants, outreach channels, and timing."
            actions={
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={() => setShowExpForm((v) => !v)}
              >
                New Experiment
              </Button>
            }
          />
          <CardBody>
            {showExpForm && (
              <div
                style={{
                  padding: 14,
                  marginBottom: 14,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-subtle)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 10,
                }}
              >
                <input
                  value={newExpTitle}
                  onChange={(e) => setNewExpTitle(e.target.value)}
                  placeholder="Experiment hypothesis title"
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                />
                <input
                  value={newExpControl}
                  onChange={(e) => setNewExpControl(e.target.value)}
                  placeholder="Control arm label"
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                />
                <input
                  value={newExpVariant}
                  onChange={(e) => setNewExpVariant(e.target.value)}
                  placeholder="Variant arm label"
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                />
                <Button variant="primary" size="sm" leftIcon={<FlaskConical size={14} />} onClick={handleAddExperiment}>
                  Launch Test
                </Button>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {experiments.map((exp) => {
                const cPct = exp.controlTrials > 0 ? ((exp.controlSuccesses / exp.controlTrials) * 100).toFixed(1) : '0';
                const vPct = exp.variantTrials > 0 ? ((exp.variantSuccesses / exp.variantTrials) * 100).toFixed(1) : '0';
                return (
                  <div
                    key={exp.id}
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-default)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{exp.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                        {exp.controlLabel}: {cPct}% ({exp.controlSuccesses}/{exp.controlTrials}) vs {exp.variantLabel}:{' '}
                        {vPct}% ({exp.variantSuccesses}/{exp.variantTrials})
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Badge tone={exp.pValue <= 0.05 ? 'success' : 'neutral'}>p = {exp.pValue}</Badge>
                      <Badge tone={exp.upliftPct > 0 ? 'info' : 'warning'}>+{exp.upliftPct}% uplift</Badge>
                      <StatusPill status={exp.status === 'concluded' ? 'completed' : 'active'} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'goals' && (
        <Card>
          <CardHeader
            title="Pipeline Goal Targets & Pacing"
            subtitle="Track weekly volume, response rate, referral share, and ghosting caps."
          />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {goals.map((g) => (
                <div
                  key={g.id}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{g.label}</span>
                    <Badge
                      tone={
                        g.status === 'achieved'
                          ? 'success'
                          : g.status === 'at_risk'
                            ? 'warning'
                            : g.status === 'behind'
                              ? 'danger'
                              : 'info'
                      }
                    >
                      {g.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>
                    {g.currentValue} <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>/ {g.targetValue} {g.unit}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {g.period} · due {g.dueAt}
                    </span>
                    <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={() => handleIncrementGoal(g.id)}>
                      Log Progress
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
