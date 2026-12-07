import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Download,
  FileSpreadsheet,
  Play,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type StudioTabId = 'pulse' | 'builder' | 'schedules' | 'attribution';

interface PeriodSeriesRow {
  period: string;
  segment: string;
  applications: number;
  responses: number;
  interviews: number;
  offers: number;
  avgCycleDays: number;
  medianCompUsd: number;
}

interface ReportDefinitionItem {
  id: string;
  name: string;
  dataset: string;
  chartType: 'bar' | 'line' | 'funnel' | 'table';
  runCount: number;
  lastRunAt: string;
  starred: boolean;
}

interface ReportScheduleItem {
  id: string;
  reportName: string;
  cadence: 'daily' | 'weekly' | 'monthly';
  format: 'csv' | 'markdown' | 'html' | 'json';
  nextRunAt: string;
  enabled: boolean;
  recipients: string;
}

const WEEKLY_FUNNEL_SERIES: PeriodSeriesRow[] = [
  { period: '2026-W43', segment: 'All Channels', applications: 22, responses: 7, interviews: 4, offers: 0, avgCycleDays: 21, medianCompUsd: 192000 },
  { period: '2026-W44', segment: 'All Channels', applications: 26, responses: 10, interviews: 5, offers: 1, avgCycleDays: 19, medianCompUsd: 205000 },
  { period: '2026-W45', segment: 'All Channels', applications: 18, responses: 6, interviews: 3, offers: 0, avgCycleDays: 24, medianCompUsd: 198000 },
  { period: '2026-W46', segment: 'All Channels', applications: 30, responses: 15, interviews: 8, offers: 1, avgCycleDays: 17, medianCompUsd: 224000 },
  { period: '2026-W47', segment: 'All Channels', applications: 24, responses: 11, interviews: 6, offers: 1, avgCycleDays: 16, medianCompUsd: 235000 },
  { period: '2026-W48', segment: 'All Channels', applications: 28, responses: 16, interviews: 9, offers: 2, avgCycleDays: 15, medianCompUsd: 246000 },
];

const SOURCE_ATTRIBUTION_ROWS: PeriodSeriesRow[] = [
  { period: 'Q4 2026', segment: 'Employee Referral', applications: 24, responses: 19, interviews: 13, offers: 3, avgCycleDays: 14, medianCompUsd: 248000 },
  { period: 'Q4 2026', segment: 'Inbound Recruiter', applications: 18, responses: 14, interviews: 9, offers: 1, avgCycleDays: 16, medianCompUsd: 238000 },
  { period: 'Q4 2026', segment: 'Direct Career Site', applications: 62, responses: 21, interviews: 9, offers: 1, avgCycleDays: 22, medianCompUsd: 210000 },
  { period: 'Q4 2026', segment: 'Job Boards', applications: 44, responses: 11, interviews: 4, offers: 0, avgCycleDays: 27, medianCompUsd: 188000 },
];

const INITIAL_DEFINITIONS: ReportDefinitionItem[] = [
  {
    id: 'rep_funnel',
    name: 'Executive Application Funnel Audit',
    dataset: 'applications_funnel',
    chartType: 'funnel',
    runCount: 14,
    lastRunAt: '2026-12-07 08:00 UTC',
    starred: true,
  },
  {
    id: 'rep_source',
    name: 'Channel & Referral ROI Attribution',
    dataset: 'source_attribution',
    chartType: 'bar',
    runCount: 9,
    lastRunAt: '2026-12-05 12:30 UTC',
    starred: true,
  },
  {
    id: 'rep_comp',
    name: 'Compensation Band & Cycle Time Brief',
    dataset: 'compensation_offers',
    chartType: 'line',
    runCount: 5,
    lastRunAt: '2026-12-01 09:00 UTC',
    starred: false,
  },
];

const INITIAL_SCHEDULES: ReportScheduleItem[] = [
  {
    id: 'sch_01',
    reportName: 'Executive Application Funnel Audit',
    cadence: 'weekly',
    format: 'markdown',
    nextRunAt: '2026-12-14 08:00 UTC',
    enabled: true,
    recipients: 'career-coach@jobtrack.dev',
  },
  {
    id: 'sch_02',
    reportName: 'Channel & Referral ROI Attribution',
    cadence: 'monthly',
    format: 'csv',
    nextRunAt: '2027-01-01 08:00 UTC',
    enabled: true,
    recipients: 'alex.chen@jobtrack.dev',
  },
];

export function AdvancedReportingStudioPage() {
  const [activeTab, setActiveTab] = useState<StudioTabId>('pulse');
  const [definitions, setDefinitions] = useState<ReportDefinitionItem[]>(INITIAL_DEFINITIONS);
  const [schedules, setSchedules] = useState<ReportScheduleItem[]>(INITIAL_SCHEDULES);
  const [selectedReportId, setSelectedReportId] = useState<string>('rep_funnel');
  const [exportFormat, setExportFormat] = useState<'csv' | 'markdown' | 'html' | 'json'>('markdown');

  const [newDefName, setNewDefName] = useState('');
  const [newDefDataset, setNewDefDataset] = useState('applications_funnel');
  const [newDefChart, setNewDefChart] = useState<ReportDefinitionItem['chartType']>('bar');
  const [anomalyThreshold, setAnomalyThreshold] = useState<number>(1.3);
  const [benchmarkSegment, setBenchmarkSegment] = useState<'mid' | 'senior' | 'staff'>('senior');
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totApps = WEEKLY_FUNNEL_SERIES.reduce((s, r) => s + r.applications, 0);
    const totResp = WEEKLY_FUNNEL_SERIES.reduce((s, r) => s + r.responses, 0);
    const totInt = WEEKLY_FUNNEL_SERIES.reduce((s, r) => s + r.interviews, 0);
    const totOff = WEEKLY_FUNNEL_SERIES.reduce((s, r) => s + r.offers, 0);
    const responseRate = Number(((totResp / Math.max(1, totApps)) * 100).toFixed(1));
    const offerYield = Number(((totOff / Math.max(1, totInt)) * 100).toFixed(1));
    const avgCycle = Number((WEEKLY_FUNNEL_SERIES.reduce((s, r) => s + r.avgCycleDays, 0) / WEEKLY_FUNNEL_SERIES.length).toFixed(1));

    const rates = WEEKLY_FUNNEL_SERIES.map((r) => (r.responses / Math.max(1, r.applications)) * 100);
    const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
    const std = Math.sqrt(rates.reduce((a, b) => a + (b - mean) ** 2, 0) / rates.length);
    const anomalies = WEEKLY_FUNNEL_SERIES.flatMap((r, i) => {
      const val = rates[i] ?? 0;
      const z = std > 0 ? (val - mean) / std : 0;
      if (Math.abs(z) >= anomalyThreshold) {
        return [
          {
            period: r.period,
            metric: 'Response Rate',
            value: Number(val.toFixed(1)),
            zScore: Number(z.toFixed(2)),
            direction: z >= 0 ? 'spike' : 'drop',
          },
        ];
      }
      return [];
    });

    const funnelStages = [
      { label: 'Applications', count: totApps, conversion: 100 },
      { label: 'Responses', count: totResp, conversion: responseRate },
      { label: 'Interviews', count: totInt, conversion: Number(((totInt / Math.max(1, totResp)) * 100).toFixed(1)) },
      { label: 'Offers', count: totOff, conversion: offerYield },
    ];

    const targets =
      benchmarkSegment === 'mid'
        ? { response: 32, offer: 24, cycle: 22 }
        : benchmarkSegment === 'staff'
          ? { response: 46, offer: 32, cycle: 24 }
          : { response: 40, offer: 28, cycle: 19 };

    return { totApps, totResp, totInt, totOff, responseRate, offerYield, avgCycle, anomalies, funnelStages, targets };
  }, [anomalyThreshold, benchmarkSegment]);

  const activeDefinition = definitions.find((d) => d.id === selectedReportId) ?? definitions[0];

  function handleRunReport(id: string) {
    setDefinitions((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, runCount: d.runCount + 1, lastRunAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC' }
          : d
      )
    );
    setPreviewNotice(`Executed report '${id}' and generated ${exportFormat.toUpperCase()} artifact.`);
  }

  function handleCreateDefinition(e: FormEvent) {
    e.preventDefault();
    if (!newDefName.trim()) return;
    const id = `rep_${Date.now()}`;
    setDefinitions((prev) => [
      {
        id,
        name: newDefName.trim(),
        dataset: newDefDataset,
        chartType: newDefChart,
        runCount: 1,
        lastRunAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
        starred: false,
      },
      ...prev,
    ]);
    setSelectedReportId(id);
    setNewDefName('');
    setPreviewNotice(`Created custom report definition '${newDefName.trim()}'.`);
  }

  function handleDownloadArtifact() {
    const rows = activeDefinition?.dataset === 'source_attribution' ? SOURCE_ATTRIBUTION_ROWS : WEEKLY_FUNNEL_SERIES;
    let content = '';
    let mime = 'text/plain;charset=utf-8';
    let ext = 'txt';

    if (exportFormat === 'csv') {
      const header = 'period,segment,applications,responses,interviews,offers,avg_cycle_days,median_comp_usd';
      const lines = rows.map((r) =>
        [r.period, `"${r.segment}"`, r.applications, r.responses, r.interviews, r.offers, r.avgCycleDays, r.medianCompUsd].join(',')
      );
      content = [header, ...lines].join('\n');
      mime = 'text/csv;charset=utf-8';
      ext = 'csv';
    } else if (exportFormat === 'markdown') {
      content = [
        `# ${activeDefinition?.name ?? 'Executive Report'}`,
        `Response Rate: ${summary.responseRate}% | Offer Yield: ${summary.offerYield}% | Mean Cycle: ${summary.avgCycle}d`,
        '',
        '| Period | Segment | Apps | Responses | Interviews | Offers | Cycle |',
        '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
        ...rows.map(
          (r) => `| ${r.period} | ${r.segment} | ${r.applications} | ${r.responses} | ${r.interviews} | ${r.offers} | ${r.avgCycleDays}d |`
        ),
      ].join('\n');
      mime = 'text/markdown;charset=utf-8';
      ext = 'md';
    } else if (exportFormat === 'html') {
      content = `<!doctype html><html><body><h1>${activeDefinition?.name ?? 'Executive Report'}</h1><p>Response Rate: ${summary.responseRate}%</p></body></html>`;
      mime = 'text/html;charset=utf-8';
      ext = 'html';
    } else {
      content = JSON.stringify({ report: activeDefinition, summary, rows }, null, 2);
      mime = 'application/json;charset=utf-8';
      ext = 'json';
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDefinition?.id ?? 'report'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const attributionColumns: TableColumn<PeriodSeriesRow>[] = [
    {
      key: 'segment',
      header: 'Channel / Source',
      render: (row) => <span style={{ fontWeight: 700 }}>{row.segment}</span>,
    },
    { key: 'applications', header: 'Apps', render: (row) => row.applications },
    {
      key: 'responsePct',
      header: 'Response Rate',
      render: (row) => (
        <Badge tone={row.responses / Math.max(1, row.applications) >= 0.5 ? 'success' : 'neutral'}>
          {((row.responses / Math.max(1, row.applications)) * 100).toFixed(1)}%
        </Badge>
      ),
    },
    { key: 'interviews', header: 'Interviews', render: (row) => row.interviews },
    {
      key: 'offers',
      header: 'Offers',
      render: (row) => <Badge tone={row.offers > 0 ? 'success' : 'neutral'}>{row.offers}</Badge>,
    },
    {
      key: 'cycle',
      header: 'Avg Cycle',
      render: (row) => `${row.avgCycleDays}d`,
    },
    {
      key: 'comp',
      header: 'Median TC',
      render: (row) => `$${row.medianCompUsd.toLocaleString()}`,
    },
  ];

  const scheduleColumns: TableColumn<ReportScheduleItem>[] = [
    {
      key: 'reportName',
      header: 'Report',
      render: (row) => <span style={{ fontWeight: 600 }}>{row.reportName}</span>,
    },
    {
      key: 'cadence',
      header: 'Cadence',
      render: (row) => <Badge tone="info">{row.cadence}</Badge>,
    },
    {
      key: 'format',
      header: 'Format',
      render: (row) => <span style={{ textTransform: 'uppercase', fontSize: 12, fontWeight: 600 }}>{row.format}</span>,
    },
    { key: 'nextRunAt', header: 'Next Run', render: (row) => row.nextRunAt },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusPill status={row.enabled ? 'active' : 'paused'} />,
    },
    {
      key: 'toggle',
      header: 'Control',
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            setSchedules((prev) =>
              prev.map((s) => (s.id === row.id ? { ...s, enabled: !s.enabled } : s))
            )
          }
        >
          {row.enabled ? 'Pause' : 'Resume'}
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 20, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Executive Reporting & Analytics Studio</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Build custom multi-metric career reports, detect statistical Z-score anomalies, schedule automated digests, and export audit-ready packets.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as typeof exportFormat)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            <option value="markdown">Markdown (.md)</option>
            <option value="csv">CSV (.csv)</option>
            <option value="html">HTML Brief (.html)</option>
            <option value="json">JSON (.json)</option>
          </select>
          <Button variant="primary" leftIcon={<Download size={15} />} onClick={handleDownloadArtifact}>
            Download Export
          </Button>
        </div>
      </div>

      {previewNotice && (
        <div style={{ padding: '10px 14px', borderRadius: 8, background: '#EEF2FF', color: '#3730A3', fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
          <span>{previewNotice}</span>
          <button type="button" onClick={() => setPreviewNotice(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
            Dismiss
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard
          label="Response Conversion Rate"
          value={`${summary.responseRate}%`}
          delta={`${summary.totResp} responses / ${summary.totApps} apps`}
          icon={<TrendingUp size={18} />}
        />
        <StatCard
          label="Interview-to-Offer Yield"
          value={`${summary.offerYield}%`}
          delta={`${summary.totOff} offers from ${summary.totInt} loops`}
          icon={<BarChart3 size={18} />}
        />
        <StatCard
          label="Mean Decision Cycle"
          value={`${summary.avgCycle} days`}
          delta="Down 28% from Q4 baseline"
          icon={<Activity size={18} />}
        />
        <StatCard
          label="Z-Score Anomalies"
          value={summary.anomalies.length}
          delta={summary.anomalies[0] ? `Latest: ${summary.anomalies[0].period} (${summary.anomalies[0].direction})` : 'No spikes'}
          icon={<AlertTriangle size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
        {[
          { id: 'pulse', label: 'Executive Pulse & Trends', icon: <Activity size={14} /> },
          { id: 'builder', label: 'Report Builder Studio', icon: <FileSpreadsheet size={14} /> },
          { id: 'schedules', label: 'Scheduled Deliveries', icon: <CalendarClock size={14} /> },
          { id: 'attribution', label: 'Channel ROI Attribution', icon: <BarChart3 size={14} /> },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            leftIcon={tab.icon}
            onClick={() => setActiveTab(tab.id as StudioTabId)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'pulse' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Weekly Pipeline Volume & Response Yield" subtitle="Applications vs Responses & Interviews across the trailing 6 weeks" />
            <CardBody>
              <svg width="100%" viewBox="0 0 540 210" aria-label="Weekly funnel bar chart">
                <line x1="36" y1="175" x2="520" y2="175" stroke="#cbd5e1" />
                {WEEKLY_FUNNEL_SERIES.map((row, idx) => {
                  const baseX = 55 + idx * 78;
                  const appH = (row.applications / 35) * 140;
                  const respH = (row.responses / 35) * 140;
                  const intH = (row.interviews / 35) * 140;
                  return (
                    <g key={row.period}>
                      <rect x={baseX} y={175 - appH} width="16" height={appH} rx="3" fill="#CBD5E1" />
                      <rect x={baseX + 18} y={175 - respH} width="16" height={respH} rx="3" fill="#4338CA" />
                      <rect x={baseX + 36} y={175 - intH} width="16" height={intH} rx="3" fill="#047857" />
                      <text x={baseX + 26} y="194" textAnchor="middle" fontSize="10.5" fill="#475569">
                        {row.period.slice(5)}
                      </text>
                    </g>
                  );
                })}
                <rect x="340" y="12" width="10" height="10" fill="#CBD5E1" rx="2" />
                <text x="355" y="21" fontSize="11" fill="#475569">Apps</text>
                <rect x="395" y="12" width="10" height="10" fill="#4338CA" rx="2" />
                <text x="410" y="21" fontSize="11" fill="#475569">Responses</text>
                <rect x="472" y="12" width="10" height="10" fill="#047857" rx="2" />
                <text x="487" y="21" fontSize="11" fill="#475569">Loops</text>
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Statistical Anomaly Signals & Executive Narrative" subtitle="Tune Z-score sensitivity and compare against market benchmark bands" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                    <span style={{ fontWeight: 600 }}>Z-Score Sensitivity ({anomalyThreshold.toFixed(1)}σ)</span>
                    <input
                      type="range"
                      min={0.8}
                      max={2.5}
                      step={0.1}
                      value={anomalyThreshold}
                      onChange={(e) => setAnomalyThreshold(Number(e.target.value))}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                    <span style={{ fontWeight: 600 }}>Benchmark Cohort</span>
                    <select
                      value={benchmarkSegment}
                      onChange={(e) => setBenchmarkSegment(e.target.value as typeof benchmarkSegment)}
                      style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    >
                      <option value="mid">Mid-Level (L4)</option>
                      <option value="senior">Senior (L5)</option>
                      <option value="staff">Staff / Principal (L6+)</option>
                    </select>
                  </label>
                </div>

                <div style={{ padding: 12, borderRadius: 8, background: '#F8FAFC', border: '1px solid #e2e8f0', fontSize: 12.5 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Executive Brief Synthesis</div>
                  <div>
                    Response rate ({summary.responseRate}%) vs {summary.targets.response}% target · Offer yield ({summary.offerYield}%) vs {summary.targets.offer}% target · Cycle SLA {summary.avgCycle}d vs {summary.targets.cycle}d.
                  </div>
                </div>

                {summary.anomalies.map((a) => (
                  <div
                    key={`${a.period}-${a.metric}`}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: a.direction === 'spike' ? '#ECFDF5' : '#FFF1F2',
                      border: `1px solid ${a.direction === 'spike' ? '#A7F3D0' : '#FECDD3'}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                        {a.period} · {a.metric} ({a.value}%)
                      </div>
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        Direction: {a.direction} · Z-Score {a.zScore}
                      </div>
                    </div>
                    <Badge tone={a.direction === 'spike' ? 'success' : 'danger'}>Z={a.zScore}</Badge>
                  </div>
                ))}
                {summary.anomalies.length === 0 && (
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No statistical anomalies detected at {anomalyThreshold.toFixed(1)}σ.</div>
                )}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Stage-by-Stage Funnel Drop-Off Waterfall" subtitle="Pinpoints conversion efficiency across every transition step" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {summary.funnelStages.map((st) => (
                  <div key={st.label}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>{st.label}</span>
                      <span>{st.count} ({st.conversion}% step conv)</span>
                    </div>
                    <div style={{ height: 10, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(4, Math.round((st.count / Math.max(1, summary.totApps)) * 100))}%`,
                          height: '100%',
                          background: st.label === 'Offers' ? '#047857' : '#4338CA',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'builder' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Create Custom Executive Report" subtitle="Define dataset, chart visualization, and save to your reporting library" />
            <CardBody>
              <form onSubmit={handleCreateDefinition} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  placeholder="Report name (e.g. Q1 Staff Pipeline Benchmark)"
                  value={newDefName}
                  onChange={(e) => setNewDefName(e.target.value)}
                  style={{ flex: 1, minWidth: 220, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <select
                  value={newDefDataset}
                  onChange={(e) => setNewDefDataset(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="applications_funnel">Applications Funnel</option>
                  <option value="source_attribution">Source Attribution</option>
                  <option value="compensation_offers">Compensation Offers</option>
                  <option value="cohort_retention">Cycle SLA & Cohort</option>
                </select>
                <select
                  value={newDefChart}
                  onChange={(e) => setNewDefChart(e.target.value as ReportDefinitionItem['chartType'])}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="bar">Bar Chart</option>
                  <option value="line">Line Trend</option>
                  <option value="funnel">Funnel</option>
                  <option value="table">Data Table</option>
                </select>
                <Button type="submit" leftIcon={<Plus size={14} />}>
                  Save Report
                </Button>
              </form>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {definitions.map((def) => (
              <Card key={def.id}>
                <CardBody>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{def.name}</span>
                    <Badge tone="info">{def.chartType}</Badge>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                    Dataset: {def.dataset} · Runs: {def.runCount}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>Last run: {def.lastRunAt}</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <Button
                      size="sm"
                      variant={selectedReportId === def.id ? 'primary' : 'secondary'}
                      leftIcon={<Play size={13} />}
                      onClick={() => {
                        setSelectedReportId(def.id);
                        handleRunReport(def.id);
                      }}
                    >
                      Run Now
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'schedules' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="Recurring Report Delivery Schedules"
              subtitle="Automated cron-like exports delivered to your inbox or webhook"
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Play size={13} />}
                  onClick={() => {
                    const activeCount = schedules.filter((s) => s.enabled).length;
                    setPreviewNotice(`Triggered immediate batch run across ${activeCount} active scheduled report(s).`);
                  }}
                >
                  Run All Active Now
                </Button>
              }
            />
            <CardBody>
              <DataTable columns={scheduleColumns} rows={schedules} rowKey={(r) => r.id} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`Live ${exportFormat.toUpperCase()} Artifact Preview (${activeDefinition?.name ?? 'Report'})`}
              subtitle="Inspect compiled output prior to download or automated email dispatch"
            />
            <CardBody>
              <pre
                style={{
                  margin: 0,
                  padding: 12,
                  borderRadius: 8,
                  background: '#0f172a',
                  color: '#e2e8f0',
                  fontSize: 12,
                  overflowX: 'auto',
                  maxHeight: 240,
                }}
              >
                {exportFormat === 'csv'
                  ? [
                      'period,segment,applications,responses,interviews,offers,avg_cycle_days,median_comp_usd',
                      ...WEEKLY_FUNNEL_SERIES.map((r) =>
                        [r.period, r.segment, r.applications, r.responses, r.interviews, r.offers, r.avgCycleDays, r.medianCompUsd].join(',')
                      ),
                    ].join('\n')
                  : exportFormat === 'json'
                    ? JSON.stringify({ report: activeDefinition?.name, summary, rows: WEEKLY_FUNNEL_SERIES }, null, 2)
                    : [
                        `# ${activeDefinition?.name ?? 'Executive Report'}`,
                        `Response Rate: ${summary.responseRate}% | Offer Yield: ${summary.offerYield}% | Mean Cycle: ${summary.avgCycle}d`,
                        '',
                        '| Period | Apps | Responses | Interviews | Offers | Cycle |',
                        '| --- | ---: | ---: | ---: | ---: | ---: |',
                        ...WEEKLY_FUNNEL_SERIES.map(
                          (r) => `| ${r.period} | ${r.applications} | ${r.responses} | ${r.interviews} | ${r.offers} | ${r.avgCycleDays}d |`
                        ),
                      ].join('\n')}
              </pre>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'attribution' && (
        <Card>
          <CardHeader title="Source & Referral ROI Attribution" subtitle="Compare response conversion, offer yield, and cycle velocity across acquisition channels" />
          <CardBody>
            <DataTable columns={attributionColumns} rows={SOURCE_ATTRIBUTION_ROWS} rowKey={(r) => r.segment} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}

export default AdvancedReportingStudioPage;
