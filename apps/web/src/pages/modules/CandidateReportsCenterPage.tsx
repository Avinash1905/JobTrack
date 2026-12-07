import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type ReportType =
  | 'executive_funnel'
  | 'interview_conversion'
  | 'compensation_benchmark'
  | 'skill_gap_readiness'
  | 'weekly_digest';

interface ReportSnapshotItem {
  id: string;
  title: string;
  reportType: ReportType;
  periodDays: number;
  createdAt: string;
  readinessIndex: number;
  applications: number;
  screens: number;
  interviews: number;
  offers: number;
  referralSharePct: number;
  avgExpectedSalary: number;
  avgOfferedSalary: number;
  shareEnabled: boolean;
}

interface ReportScheduleItem {
  id: string;
  reportType: ReportType;
  cadence: 'weekly' | 'biweekly' | 'monthly';
  channel: 'in_app' | 'email';
  nextRun: string;
  enabled: boolean;
}

const INITIAL_REPORTS: ReportSnapshotItem[] = [
  {
    id: 'drv_01',
    title: 'Executive Career Funnel Report (30d)',
    reportType: 'executive_funnel',
    periodDays: 30,
    createdAt: '2026-12-07',
    readinessIndex: 84,
    applications: 24,
    screens: 8,
    interviews: 5,
    offers: 2,
    referralSharePct: 37.5,
    avgExpectedSalary: 185000,
    avgOfferedSalary: 194000,
    shareEnabled: true,
  },
  {
    id: 'drv_02',
    title: 'Interview Loop Conversion Diagnostic (60d)',
    reportType: 'interview_conversion',
    periodDays: 60,
    createdAt: '2026-12-04',
    readinessIndex: 79,
    applications: 42,
    screens: 12,
    interviews: 7,
    offers: 2,
    referralSharePct: 28.6,
    avgExpectedSalary: 180000,
    avgOfferedSalary: 188000,
    shareEnabled: false,
  },
  {
    id: 'drv_03',
    title: 'Compensation Positioning & Offer Benchmark',
    reportType: 'compensation_benchmark',
    periodDays: 90,
    createdAt: '2026-11-28',
    readinessIndex: 88,
    applications: 56,
    screens: 17,
    interviews: 10,
    offers: 3,
    referralSharePct: 33.9,
    avgExpectedSalary: 178000,
    avgOfferedSalary: 196000,
    shareEnabled: true,
  },
];

const INITIAL_SCHEDULES: ReportScheduleItem[] = [
  { id: 'sch_r1', reportType: 'weekly_digest', cadence: 'weekly', channel: 'email', nextRun: '2026-12-14', enabled: true },
  { id: 'sch_r2', reportType: 'executive_funnel', cadence: 'monthly', channel: 'in_app', nextRun: '2027-01-01', enabled: true },
];

const SOURCE_ATTRIBUTION = [
  { source: 'Employee Referral', apps: 9, interviews: 5, offers: 2, ratePct: 55.6 },
  { source: 'Direct Company Portal', apps: 8, interviews: 2, offers: 0, ratePct: 25.0 },
  { source: 'Recruiter Inbound', apps: 4, interviews: 3, offers: 1, ratePct: 75.0 },
  { source: 'Job Board Quick Apply', apps: 3, interviews: 0, offers: 0, ratePct: 0.0 },
];

export const CandidateReportsCenterPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'benchmarks' | 'snapshots' | 'schedules' | 'preview'>('overview');
  const [reports, setReports] = useState<ReportSnapshotItem[]>(INITIAL_REPORTS);
  const [selectedReportId, setSelectedReportId] = useState<string>('drv_01');
  const [compareBaselineId, setCompareBaselineId] = useState<string>('drv_02');
  const [newReportType, setNewReportType] = useState<ReportType>('executive_funnel');
  const [newPeriodDays, setNewPeriodDays] = useState<number>(30);
  const [schedules, setSchedules] = useState<ReportScheduleItem[]>(INITIAL_SCHEDULES);
  const [copiedShare, setCopiedShare] = useState(false);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? reports[0],
    [reports, selectedReportId]
  );

  const funnelStages = useMemo(() => {
    if (!selectedReport) return [];
    const apps = Math.max(1, selectedReport.applications);
    return [
      { label: 'Submitted', count: selectedReport.applications, pct: 100, color: '#4f46e5' },
      {
        label: 'Screens',
        count: selectedReport.screens,
        pct: Math.round((selectedReport.screens / apps) * 100),
        color: '#0284c7',
      },
      {
        label: 'Technical / Onsite',
        count: selectedReport.interviews,
        pct: Math.round((selectedReport.interviews / apps) * 100),
        color: '#059669',
      },
      {
        label: 'Offers',
        count: selectedReport.offers,
        pct: Math.round((selectedReport.offers / apps) * 100),
        color: '#d97706',
      },
    ];
  }, [selectedReport]);

  const markdownPreview = useMemo(() => {
    if (!selectedReport) return '';
    const screenRate =
      selectedReport.applications > 0
        ? Math.round((selectedReport.screens / selectedReport.applications) * 1000) / 10
        : 0;
    const offerRate =
      selectedReport.interviews > 0
        ? Math.round((selectedReport.offers / selectedReport.interviews) * 1000) / 10
        : 0;
    return [
      `# ${selectedReport.title}`,
      `Generated: ${selectedReport.createdAt} | Window: ${selectedReport.periodDays} days | Readiness Index: ${selectedReport.readinessIndex}/100`,
      '',
      '## Conversion Funnel',
      `- Applications: ${selectedReport.applications}`,
      `- Recruiter Screens: ${selectedReport.screens} (${screenRate}% callback rate)`,
      `- Technical & Onsite Loops: ${selectedReport.interviews}`,
      `- Offers Received: ${selectedReport.offers} (${offerRate}% loop-to-offer)`,
      '',
      '## Compensation & Sourcing',
      `- Referral-Backed Share: ${selectedReport.referralSharePct}%`,
      `- Avg Target Comp: $${selectedReport.avgExpectedSalary.toLocaleString()}`,
      `- Avg Offered Comp: $${selectedReport.avgOfferedSalary.toLocaleString()}`,
    ].join('\n');
  }, [selectedReport]);

  const handleGenerateReport = () => {
    const scale = Math.max(0.4, newPeriodDays / 30);
    const apps = Math.round(22 * scale);
    const screens = Math.max(1, Math.round(apps * 0.34));
    const interviews = Math.max(1, Math.round(screens * 0.62));
    const offers = Math.max(0, Math.round(interviews * 0.35));
    const created: ReportSnapshotItem = {
      id: `drv_${Date.now()}`,
      title: `${newReportType.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())} (${newPeriodDays}d)`,
      reportType: newReportType,
      periodDays: newPeriodDays,
      createdAt: '2026-12-07',
      readinessIndex: Math.min(96, 76 + offers * 4),
      applications: apps,
      screens,
      interviews,
      offers,
      referralSharePct: 35.0,
      avgExpectedSalary: 185000,
      avgOfferedSalary: offers > 0 ? 195000 : 0,
      shareEnabled: false,
    };
    setReports((prev) => [created, ...prev]);
    setSelectedReportId(created.id);
  };

  const snapshotColumns: TableColumn<ReportSnapshotItem>[] = [
    {
      key: 'title',
      header: 'Report Title',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.createdAt} · {r.periodDays}d window
          </div>
        </div>
      ),
    },
    {
      key: 'readinessIndex',
      header: 'Readiness',
      render: (r) => (
        <Badge tone={r.readinessIndex >= 85 ? 'success' : r.readinessIndex >= 70 ? 'info' : 'warning'}>
          {r.readinessIndex}/100
        </Badge>
      ),
    },
    {
      key: 'funnel',
      header: 'Funnel (App → Screen → Offer)',
      render: (r) => (
        <span>
          {r.applications} → {r.screens} → {r.offers}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button size="sm" variant="primary" onClick={() => { setSelectedReportId(r.id); setActiveTab('overview'); }}>
            Inspect
          </Button>
          <Button size="sm" variant="secondary" onClick={() => { setSelectedReportId(r.id); setActiveTab('preview'); }}>
            Markdown
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Candidate Reports & Analytics Center</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Generate executive funnel diagnostics, compare conversion benchmarks, and schedule mentor-ready packets
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['overview', 'benchmarks', 'snapshots', 'schedules', 'preview'] as const).map((tab) => (
            <Button key={tab} size="sm" variant={activeTab === tab ? 'primary' : 'secondary'} onClick={() => setActiveTab(tab)}>
              {tab === 'overview'
                ? 'Executive View'
                : tab === 'benchmarks'
                  ? 'Benchmarks & Diff'
                  : tab === 'snapshots'
                    ? `Snapshots (${reports.length})`
                    : tab === 'schedules'
                      ? `Schedules (${schedules.length})`
                      : 'Export Preview'}
            </Button>
          ))}
        </div>
      </div>

      {selectedReport && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <StatCard label="Readiness Index" value={`${selectedReport.readinessIndex}/100`} delta="Top quartile benchmark posture" icon={<Sparkles size={18} />} />
          <StatCard
            label="Screen Callback Rate"
            value={`${selectedReport.applications > 0 ? Math.round((selectedReport.screens / selectedReport.applications) * 1000) / 10 : 0}%`}
            delta="Market median: 16.0%"
            icon={<TrendingUp size={18} />}
          />
          <StatCard
            label="Loop-to-Offer Rate"
            value={`${selectedReport.interviews > 0 ? Math.round((selectedReport.offers / selectedReport.interviews) * 1000) / 10 : 0}%`}
            delta={`${selectedReport.offers} written offers`}
            icon={<BarChart3 size={18} />}
          />
          <StatCard
            label="Offered vs Target Comp"
            value={selectedReport.avgOfferedSalary > 0 ? `$${Math.round(selectedReport.avgOfferedSalary / 1000)}k` : '—'}
            delta={`Target $${Math.round(selectedReport.avgExpectedSalary / 1000)}k`}
            icon={<FileText size={18} />}
          />
        </div>
      )}

      <Card>
        <CardHeader title="Generate New Candidate Report" subtitle="Synthesize live metrics over any rolling lookback window" />
        <CardBody>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={newReportType}
              onChange={(e) => setNewReportType(e.target.value as ReportType)}
              style={{ padding: '7px 10px', borderRadius: 6 }}
            >
              <option value="executive_funnel">Executive Career Funnel</option>
              <option value="interview_conversion">Interview Loop Conversion</option>
              <option value="compensation_benchmark">Compensation Benchmark</option>
              <option value="skill_gap_readiness">Skill Readiness Audit</option>
              <option value="weekly_digest">Weekly Progress Digest</option>
            </select>
            <select
              value={newPeriodDays}
              onChange={(e) => setNewPeriodDays(Number(e.target.value))}
              style={{ padding: '7px 10px', borderRadius: 6 }}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={60}>Last 60 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <Button size="sm" onClick={handleGenerateReport} leftIcon={<Plus size={14} />}>
              Generate Snapshot
            </Button>
          </div>
        </CardBody>
      </Card>

      {activeTab === 'overview' && selectedReport && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Pipeline Conversion Funnel" subtitle={selectedReport.title} />
            <CardBody>
              <svg width="100%" height={175} role="img" aria-label="Candidate conversion funnel">
                {funnelStages.map((st, idx) => {
                  const y = idx * 40 + 8;
                  const barPct = Math.max(8, Math.round((st.pct / 100) * 58));
                  return (
                    <g key={st.label} transform={`translate(0, ${y})`}>
                      <text x={4} y={18} fontSize={12.5} fill="currentColor">
                        {st.label}
                      </text>
                      <rect x={145} y={5} width={`${barPct}%`} height={18} rx={4} fill={st.color} />
                      <text x="80%" y={18} fontSize={12} fill="currentColor">
                        {st.count} ({st.pct}%)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Channel & Source Attribution" subtitle="Callback yield by sourcing channel" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {SOURCE_ATTRIBUTION.map((src) => (
                  <div
                    key={src.source}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 8,
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <strong>{src.source}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {src.apps} apps · {src.interviews} interviews · {src.offers} offers
                      </div>
                    </div>
                    <Badge tone={src.ratePct >= 40 ? 'success' : src.ratePct >= 20 ? 'info' : 'neutral'}>
                      {src.ratePct}% yield
                    </Badge>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'benchmarks' && selectedReport && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="Market Funnel Benchmark Alignment"
              subtitle="Your observed conversion rates plotted against industry P25 / Median / P75"
            />
            <CardBody>
              {(() => {
                const screenRate =
                  selectedReport.applications > 0
                    ? Math.round((selectedReport.screens / selectedReport.applications) * 1000) / 10
                    : 0;
                const techRate =
                  selectedReport.screens > 0
                    ? Math.round((selectedReport.interviews / selectedReport.screens) * 1000) / 10
                    : 0;
                const offerRate =
                  selectedReport.interviews > 0
                    ? Math.round((selectedReport.offers / selectedReport.interviews) * 1000) / 10
                    : 0;
                const rows = [
                  { label: 'App → Screen', yours: screenRate, median: 16, p75: 28 },
                  { label: 'Screen → Loop', yours: techRate, median: 52, p75: 68 },
                  { label: 'Loop → Offer', yours: offerRate, median: 33, p75: 50 },
                ];
                return (
                  <svg width="100%" height={155} role="img" aria-label="Market benchmark comparison">
                    {rows.map((r, idx) => {
                      const y = idx * 46 + 10;
                      const yourW = Math.min(55, Math.round((r.yours / 100) * 55));
                      const medX = Math.round((r.median / 100) * 55);
                      return (
                        <g key={r.label} transform={`translate(0, ${y})`}>
                          <text x={4} y={18} fontSize={12.5} fill="currentColor">{r.label}</text>
                          <rect x={125} y={6} width="55%" height={14} rx={4} fill="#e2e8f0" />
                          <rect x={125} y={6} width={`${yourW}%`} height={14} rx={4} fill={r.yours >= r.median ? '#059669' : '#d97706'} />
                          <line x1={`${25 + medX}%`} y1={2} x2={`${25 + medX}%`} y2={24} stroke="#1e293b" strokeWidth={2} />
                          <text x="82%" y={18} fontSize={12} fill="currentColor">
                            {r.yours}% (med {r.median}%)
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Snapshot Period-over-Period Diff"
              subtitle="Compare active snapshot against an earlier baseline report"
            />
            <CardBody>
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13 }}>Baseline Snapshot:</span>
                  <select
                    value={compareBaselineId}
                    onChange={(e) => setCompareBaselineId(e.target.value)}
                    style={{ padding: '6px 10px', borderRadius: 6 }}
                  >
                    {reports.map((r) => (
                      <option key={r.id} value={r.id}>{r.title}</option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const base = reports.find((r) => r.id === compareBaselineId) ?? selectedReport;
                  const deltaReady = selectedReport.readinessIndex - base.readinessIndex;
                  const deltaApps = selectedReport.applications - base.applications;
                  const deltaOffers = selectedReport.offers - base.offers;
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                    <div style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Readiness Delta</div>
                      <strong style={{ fontSize: 18 }}>{deltaReady >= 0 ? `+${deltaReady}` : deltaReady} pts</strong>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Applications Delta</div>
                      <strong style={{ fontSize: 18 }}>{deltaApps >= 0 ? `+${deltaApps}` : deltaApps}</strong>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Offers Delta</div>
                      <strong style={{ fontSize: 18 }}>{deltaOffers >= 0 ? `+${deltaOffers}` : deltaOffers}</strong>
                    </div>
                  </div>
                );
              })()}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Executive Action Readiness Matrix"
            subtitle="Priority interventions derived from conversion thresholds and referral leverage"
          />
          <CardBody>
            <div style={{ display: 'grid', gap: 8 }}>
              {[
                {
                  area: 'Application Cadence',
                  observed: `${selectedReport.applications} apps`,
                  target: '12+ per 30d',
                  healthy: selectedReport.applications >= 12,
                  action: 'Convert high-fit Ready-to-Apply bookmarks into submissions.',
                },
                {
                  area: 'Referral Share',
                  observed: `${selectedReport.referralSharePct}%`,
                  target: '30%+ target',
                  healthy: selectedReport.referralSharePct >= 30,
                  action: 'Pair cold submissions with 2nd-degree alumni or hiring manager intros.',
                },
                {
                  area: 'Compensation Positioning',
                  observed:
                    selectedReport.avgOfferedSalary > 0
                      ? `$${Math.round(selectedReport.avgOfferedSalary / 1000)}k avg`
                      : 'Pending offer',
                  target: `$${Math.round(selectedReport.avgExpectedSalary / 1000)}k target`,
                  healthy: selectedReport.avgOfferedSalary >= selectedReport.avgExpectedSalary,
                  action: 'Prepare P75 compensation anchor and equity vesting comparison.',
                },
                {
                  area: 'Readiness Score',
                  observed: `${selectedReport.readinessIndex}/100`,
                  target: '80+/100',
                  healthy: selectedReport.readinessIndex >= 80,
                  action: 'Complete two timed system design & STAR behavioral mock sessions.',
                },
              ].map((row) => (
                <div
                  key={row.area}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{row.area}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Current: {row.observed} · Target: {row.target} — {row.action}
                    </div>
                  </div>
                  <Badge tone={row.healthy ? 'success' : 'warning'}>
                    {row.healthy ? 'On Track' : 'Action Needed'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
      )}

      {activeTab === 'snapshots' && (
        <Card>
          <CardHeader title="Generated Report Archive" subtitle="Historical snapshots ready for mentor review or export" />
          <CardBody>
            <DataTable columns={snapshotColumns} rows={reports} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'schedules' && (
        <Card>
          <CardHeader
            title="Automated Report Delivery Schedules"
            subtitle="Recurring weekly or monthly digests"
            actions={
              <Button
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={() =>
                  setSchedules((prev) => [
                    ...prev,
                    {
                      id: `sch_${Date.now()}`,
                      reportType: newReportType,
                      cadence: 'biweekly',
                      channel: 'in_app',
                      nextRun: '2026-12-21',
                      enabled: true,
                    },
                  ])
                }
              >
                Add Schedule
              </Button>
            }
          />
          <CardBody>
            <div style={{ display: 'grid', gap: 10 }}>
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <strong style={{ textTransform: 'capitalize' }}>{sch.reportType.replace(/_/g, ' ')}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {sch.cadence} via {sch.channel} · Next run: {sch.nextRun}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <StatusPill status={sch.enabled ? 'active' : 'cancelled'} />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setSchedules((prev) =>
                          prev.map((item) => (item.id === sch.id ? { ...item, enabled: !item.enabled } : item))
                        )
                      }
                    >
                      {sch.enabled ? 'Pause' : 'Resume'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'preview' && selectedReport && (
        <Card>
          <CardHeader
            title="Portable Report Export (Markdown / JSON)"
            actions={
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={copiedShare ? <Check size={14} /> : <Copy size={14} />}
                  onClick={() => {
                    navigator.clipboard?.writeText(markdownPreview);
                    setCopiedShare(true);
                    setTimeout(() => setCopiedShare(false), 1800);
                  }}
                >
                  {copiedShare ? 'Copied' : 'Copy Markdown'}
                </Button>
                <Button
                  size="sm"
                  leftIcon={<Download size={14} />}
                  onClick={() => {
                    const blob = new Blob([markdownPreview], { type: 'text/markdown' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${selectedReport.reportType}.md`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  Download .md
                </Button>
              </div>
            }
          />
          <CardBody>
            <pre style={{ margin: 0, padding: 14, borderRadius: 8, background: 'var(--surface-muted)', whiteSpace: 'pre-wrap', fontSize: 12.5 }}>
              {markdownPreview}
            </pre>
          </CardBody>
        </Card>
      )}
    </div>
  );
};
