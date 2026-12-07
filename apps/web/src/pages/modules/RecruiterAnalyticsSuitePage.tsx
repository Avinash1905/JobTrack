import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  Filter,
  Plus,
  RefreshCw,
  Sliders,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type TabKey = 'funnel' | 'sources' | 'requisitions' | 'capacity';
type AttributionModel = 'first_touch' | 'last_touch' | 'linear' | 'time_decay' | 'u_shaped';

interface RequisitionItem {
  id: string;
  reqCode: string;
  title: string;
  department: string;
  roleFamily: string;
  seniority: string;
  priority: 'p0_critical' | 'p1_high' | 'p2' | 'p3_low';
  status: 'open' | 'on_hold' | 'filled';
  headcountTarget: number;
  headcountFilled: number;
  elapsedDays: number;
  targetSlaDays: number;
  projectedP50Days: number;
  complexityWeight: number;
  sourced: number;
  screened: number;
  assessment: number;
  onsite: number;
  offerExtended: number;
  offerAccepted: number;
  bottleneckStage: string | null;
}

interface SourceChannelRow {
  channel: string;
  label: string;
  sourced: number;
  screens: number;
  onsites: number;
  offers: number;
  hires: number;
  spendUsd: number;
  qualityAvg: number;
  retention90dPct: number;
}

interface RecruiterLoadItem {
  id: string;
  name: string;
  pod: string;
  activeReqs: number;
  loadPoints: number;
  maxLoadPoints: number;
  turnaroundHours: number;
}

const INITIAL_REQUISITIONS: RequisitionItem[] = [
  {
    id: 'rec_01',
    reqCode: 'ENG-412',
    title: 'Staff Distributed Systems Engineer',
    department: 'Platform Infra',
    roleFamily: 'engineering',
    seniority: 'staff',
    priority: 'p0_critical',
    status: 'open',
    headcountTarget: 2,
    headcountFilled: 1,
    elapsedDays: 54,
    targetSlaDays: 60,
    projectedP50Days: 69,
    complexityWeight: 1.75,
    sourced: 142,
    screened: 28,
    assessment: 13,
    onsite: 6,
    offerExtended: 2,
    offerAccepted: 1,
    bottleneckStage: 'onsite',
  },
  {
    id: 'rec_02',
    reqCode: 'ML-208',
    title: 'Senior ML Inference Engineer',
    department: 'Applied AI',
    roleFamily: 'data_ml',
    seniority: 'senior',
    priority: 'p0_critical',
    status: 'open',
    headcountTarget: 3,
    headcountFilled: 1,
    elapsedDays: 62,
    targetSlaDays: 55,
    projectedP50Days: 78,
    complexityWeight: 1.55,
    sourced: 196,
    screened: 34,
    assessment: 15,
    onsite: 7,
    offerExtended: 2,
    offerAccepted: 1,
    bottleneckStage: 'assessment',
  },
  {
    id: 'rec_03',
    reqCode: 'ENG-519',
    title: 'Senior Full-Stack Product Engineer',
    department: 'Core Product',
    roleFamily: 'engineering',
    seniority: 'senior',
    priority: 'p1_high',
    status: 'open',
    headcountTarget: 2,
    headcountFilled: 1,
    elapsedDays: 31,
    targetSlaDays: 48,
    projectedP50Days: 44,
    complexityWeight: 1.25,
    sourced: 164,
    screened: 38,
    assessment: 20,
    onsite: 9,
    offerExtended: 3,
    offerAccepted: 1,
    bottleneckStage: null,
  },
  {
    id: 'rec_04',
    reqCode: 'PM-104',
    title: 'Principal Product Manager, Growth',
    department: 'Product',
    roleFamily: 'product',
    seniority: 'director',
    priority: 'p1_high',
    status: 'open',
    headcountTarget: 1,
    headcountFilled: 0,
    elapsedDays: 47,
    targetSlaDays: 65,
    projectedP50Days: 63,
    complexityWeight: 1.85,
    sourced: 95,
    screened: 19,
    assessment: 9,
    onsite: 4,
    offerExtended: 1,
    offerAccepted: 0,
    bottleneckStage: 'screened',
  },
  {
    id: 'rec_05',
    reqCode: 'DES-087',
    title: 'Senior Design Systems Designer',
    department: 'Design',
    roleFamily: 'design',
    seniority: 'senior',
    priority: 'p2',
    status: 'filled',
    headcountTarget: 1,
    headcountFilled: 1,
    elapsedDays: 39,
    targetSlaDays: 45,
    projectedP50Days: 39,
    complexityWeight: 1.15,
    sourced: 88,
    screened: 22,
    assessment: 11,
    onsite: 5,
    offerExtended: 1,
    offerAccepted: 1,
    bottleneckStage: null,
  },
  {
    id: 'rec_06',
    reqCode: 'GTM-301',
    title: 'Enterprise Account Executive',
    department: 'Revenue',
    roleFamily: 'gtm_sales',
    seniority: 'senior',
    priority: 'p2',
    status: 'open',
    headcountTarget: 4,
    headcountFilled: 2,
    elapsedDays: 29,
    targetSlaDays: 42,
    projectedP50Days: 41,
    complexityWeight: 1.05,
    sourced: 210,
    screened: 56,
    assessment: 27,
    onsite: 12,
    offerExtended: 4,
    offerAccepted: 2,
    bottleneckStage: null,
  },
];

const INITIAL_SOURCES: SourceChannelRow[] = [
  { channel: 'employee_referral', label: 'Employee Referrals', sourced: 145, screens: 68, onsites: 28, offers: 8, hires: 6, spendUsd: 18000, qualityAvg: 4.55, retention90dPct: 98 },
  { channel: 'github_sourcing', label: 'GitHub & OSS Sourcing', sourced: 132, screens: 41, onsites: 16, offers: 4, hires: 3, spendUsd: 9500, qualityAvg: 4.35, retention90dPct: 96 },
  { channel: 'linkedin_outbound', label: 'LinkedIn Outbound', sourced: 360, screens: 72, onsites: 22, offers: 5, hires: 3, spendUsd: 26400, qualityAvg: 3.9, retention90dPct: 92 },
  { channel: 'inbound_career_site', label: 'Career Site Inbound', sourced: 420, screens: 54, onsites: 14, offers: 3, hires: 2, spendUsd: 7800, qualityAvg: 3.45, retention90dPct: 90 },
  { channel: 'agency_partner', label: 'Executive Agency', sourced: 48, screens: 21, onsites: 9, offers: 3, hires: 2, spendUsd: 44000, qualityAvg: 4.1, retention90dPct: 95 },
  { channel: 'job_board', label: 'External Job Boards', sourced: 290, screens: 31, onsites: 6, offers: 1, hires: 0, spendUsd: 14500, qualityAvg: 3.05, retention90dPct: 86 },
];

const INITIAL_RECRUITERS: RecruiterLoadItem[] = [
  { id: 'r1', name: 'Hannah Cho', pod: 'Platform & AI', activeReqs: 6, loadPoints: 21.4, maxLoadPoints: 18, turnaroundHours: 34 },
  { id: 'r2', name: 'Devon Brooks', pod: 'Core Product', activeReqs: 5, loadPoints: 16.2, maxLoadPoints: 18, turnaroundHours: 19 },
  { id: 'r3', name: 'Priya Nair', pod: 'Platform & AI', activeReqs: 4, loadPoints: 11.5, maxLoadPoints: 18, turnaroundHours: 15 },
  { id: 'r4', name: 'Mateo Silva', pod: 'GTM & Design', activeReqs: 6, loadPoints: 19.6, maxLoadPoints: 18, turnaroundHours: 29 },
  { id: 'r5', name: 'Claire Bennett', pod: 'GTM & Design', activeReqs: 3, loadPoints: 10.2, maxLoadPoints: 18, turnaroundHours: 14 },
];

const WEEKLY_VELOCITY = [
  { week: 'W-6', screens: 28, onsites: 9, offers: 2, targetScreens: 30 },
  { week: 'W-5', screens: 32, onsites: 11, offers: 3, targetScreens: 30 },
  { week: 'W-4', screens: 29, onsites: 10, offers: 2, targetScreens: 32 },
  { week: 'W-3', screens: 36, onsites: 13, offers: 4, targetScreens: 32 },
  { week: 'W-2', screens: 41, onsites: 15, offers: 4, targetScreens: 35 },
  { week: 'W-1', screens: 44, onsites: 17, offers: 5, targetScreens: 35 },
];

const ATTRIBUTION_MULTIPLIER: Record<AttributionModel, number> = {
  first_touch: 1.08,
  last_touch: 0.96,
  linear: 1.0,
  time_decay: 1.04,
  u_shaped: 1.06,
};

export function RecruiterAnalyticsSuitePage() {
  const [activeTab, setActiveTab] = useState<TabKey>('funnel');
  const [reqs, setReqs] = useState<RequisitionItem[]>(INITIAL_REQUISITIONS);
  const [recruiters, setRecruiters] = useState<RecruiterLoadItem[]>(INITIAL_RECRUITERS);
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [attributionModel, setAttributionModel] = useState<AttributionModel>('linear');
  const [sortBy, setSortBy] = useState<string>('projectedP50Days');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showNewReqForm, setShowNewReqForm] = useState(false);

  const [newCode, setNewCode] = useState('ENG-604');
  const [newTitle, setNewTitle] = useState('');
  const [newDept, setNewDept] = useState('Platform Infra');
  const [newSeniority, setNewSeniority] = useState('senior');
  const [newSla, setNewSla] = useState('48');

  const departments = useMemo(
    () => ['all', ...Array.from(new Set(reqs.map((r) => r.department)))],
    [reqs]
  );

  const filteredReqs = useMemo(() => {
    const list = reqs.filter((r) => {
      if (deptFilter !== 'all' && r.department !== deptFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'elapsedDays') return (a.elapsedDays - b.elapsedDays) * mul;
      if (sortBy === 'sourced') return (a.sourced - b.sourced) * mul;
      if (sortBy === 'reqCode') return a.reqCode.localeCompare(b.reqCode) * mul;
      return (a.projectedP50Days - b.projectedP50Days) * mul;
    });
  }, [reqs, deptFilter, statusFilter, sortBy, sortDir]);

  const funnelStages = useMemo(() => {
    const agg = filteredReqs.reduce(
      (acc, r) => {
        acc.sourced += r.sourced;
        acc.screened += r.screened;
        acc.assessment += r.assessment;
        acc.onsite += r.onsite;
        acc.offerExtended += r.offerExtended;
        acc.offerAccepted += r.offerAccepted;
        return acc;
      },
      { sourced: 0, screened: 0, assessment: 0, onsite: 0, offerExtended: 0, offerAccepted: 0 }
    );

    const top = Math.max(1, agg.sourced);
    const stages = [
      { key: 'sourced', label: 'Sourced & Applied', count: agg.sourced, prev: top, targetPct: 100 },
      { key: 'screened', label: 'Recruiter Screen', count: agg.screened, prev: top, targetPct: 22 },
      { key: 'assessment', label: 'Technical / Case', count: agg.assessment, prev: Math.max(1, agg.screened), targetPct: 50 },
      { key: 'onsite', label: 'Onsite Panel', count: agg.onsite, prev: Math.max(1, agg.assessment), targetPct: 35 },
      { key: 'offerExtended', label: 'Offer Extended', count: agg.offerExtended, prev: Math.max(1, agg.onsite), targetPct: 30 },
      { key: 'offerAccepted', label: 'Offer Accepted', count: agg.offerAccepted, prev: Math.max(1, agg.offerExtended), targetPct: 80 },
    ];

    return stages.map((st, idx) => {
      const convPct = idx === 0 ? 100 : Math.min(100, Math.round((st.count / st.prev) * 1000) / 10);
      const cumPct = Math.min(100, Math.round((st.count / top) * 1000) / 10);
      const variance = Math.round((convPct - st.targetPct) * 10) / 10;
      return { ...st, convPct, cumPct, variance };
    });
  }, [filteredReqs]);

  const sourceRoiRows = useMemo(() => {
    const mult = ATTRIBUTION_MULTIPLIER[attributionModel];
    return INITIAL_SOURCES.map((s) => {
      const attributedHires = Math.round(s.hires * mult * 100) / 100;
      const costPerHire = attributedHires > 0 ? Math.round(s.spendUsd / attributedHires) : s.spendUsd;
      const screenYield = s.sourced > 0 ? Math.round((s.screens / s.sourced) * 1000) / 10 : 0;
      const efficiency = costPerHire > 0 ? Math.min(35, (6500 / costPerHire) * 22) : 25;
      const roiScore = Math.round(
        Math.min(100, efficiency + (s.qualityAvg / 5) * 35 + (s.retention90dPct / 100) * 15 + Math.min(15, screenYield * 0.45)) * 10
      ) / 10;
      return { ...s, attributedHires, costPerHire, screenYield, roiScore };
    }).sort((a, b) => b.roiScore - a.roiScore);
  }, [attributionModel]);

  const capacitySummary = useMemo(() => {
    const members = recruiters.map((r) => {
      const util = Math.round((r.loadPoints / Math.max(1, r.maxLoadPoints)) * 1000) / 10;
      const band: 'underutilized' | 'balanced' | 'stretched' | 'overloaded' =
        util < 65 ? 'underutilized' : util <= 90 ? 'balanced' : util <= 105 ? 'stretched' : 'overloaded';
      return { ...r, util, band };
    });
    const overloaded = members.filter((m) => m.util > 100);
    const receivers = members.filter((m) => m.util < 78).sort((a, b) => a.util - b.util);
    const recommendations = overloaded.map((donor, idx) => {
      const target = receivers[idx] ?? receivers[0];
      return target
        ? {
            fromId: donor.id,
            toId: target.id,
            fromName: donor.name,
            toName: target.name,
            points: 3.0,
            reason: `${donor.name} (${donor.util}% load, ${donor.turnaroundHours}h SLA) -> ${target.name} (${target.util}% load)`,
          }
        : null;
    }).filter((x): x is NonNullable<typeof x> => x !== null);

    const avgUtil = members.length > 0 ? Math.round(members.reduce((s, m) => s + m.util, 0) / members.length) : 0;
    return { members, recommendations, avgUtil, overloadedCount: overloaded.length };
  }, [recruiters]);

  const kpis = useMemo(() => {
    const openCount = filteredReqs.filter((r) => r.status === 'open').length;
    const atRisk = filteredReqs.filter((r) => r.projectedP50Days > r.targetSlaDays && r.status === 'open').length;
    const avgP50 =
      filteredReqs.length > 0
        ? Math.round(filteredReqs.reduce((s, r) => s + r.projectedP50Days, 0) / filteredReqs.length)
        : 0;
    const offersExt = filteredReqs.reduce((s, r) => s + r.offerExtended, 0);
    const offersAcc = filteredReqs.reduce((s, r) => s + r.offerAccepted, 0);
    const acceptPct = offersExt > 0 ? Math.round((offersAcc / offersExt) * 1000) / 10 : 0;
    return { openCount, atRisk, avgP50, acceptPct };
  }, [filteredReqs]);

  function handleCreateRequisition(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created: RequisitionItem = {
      id: `rec_${Date.now()}`,
      reqCode: newCode.trim().toUpperCase() || `REQ-${reqs.length + 100}`,
      title: newTitle.trim(),
      department: newDept,
      roleFamily: 'engineering',
      seniority: newSeniority,
      priority: 'p1_high',
      status: 'open',
      headcountTarget: 1,
      headcountFilled: 0,
      elapsedDays: 1,
      targetSlaDays: Number(newSla) || 48,
      projectedP50Days: Number(newSla) || 48,
      complexityWeight: 1.25,
      sourced: 24,
      screened: 5,
      assessment: 2,
      onsite: 0,
      offerExtended: 0,
      offerAccepted: 0,
      bottleneckStage: null,
    };
    setReqs((prev) => [created, ...prev]);
    setNewTitle('');
    setShowNewReqForm(false);
  }

  function applyRebalance(fromId: string, toId: string, points: number) {
    setRecruiters((prev) =>
      prev.map((r) => {
        if (r.id === fromId) return { ...r, loadPoints: Math.max(0, Math.round((r.loadPoints - points) * 10) / 10), activeReqs: Math.max(1, r.activeReqs - 1) };
        if (r.id === toId) return { ...r, loadPoints: Math.round((r.loadPoints + points) * 10) / 10, activeReqs: r.activeReqs + 1 };
        return r;
      })
    );
  }

  function downloadCsv() {
    const header = 'req_code,title,department,seniority,status,elapsed_days,target_sla_days,projected_p50_days,filled,target';
    const lines = filteredReqs.map((r) =>
      [r.reqCode, `"${r.title}"`, r.department, r.seniority, r.status, r.elapsedDays, r.targetSlaDays, r.projectedP50Days, r.headcountFilled, r.headcountTarget].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recruiter-analytics-suite.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const reqColumns: TableColumn<RequisitionItem>[] = [
    {
      key: 'reqCode',
      header: 'Req Code',
      sortable: true,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 700 }}>{r.reqCode}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.department}</div>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Role & Seniority',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.title}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'capitalize' }}>
            {r.seniority} · {r.headcountFilled}/{r.headcountTarget} filled
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusPill status={r.status === 'filled' ? 'completed' : r.status === 'open' ? 'active' : 'preparing'} />,
    },
    {
      key: 'sourced',
      header: 'Funnel (S/Sc/On/Of)',
      sortable: true,
      render: (r) => (
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
          {r.sourced} → {r.screened} → {r.onsite} → {r.offerExtended}
        </span>
      ),
    },
    {
      key: 'projectedP50Days',
      header: 'TTF P50 vs SLA',
      sortable: true,
      render: (r) => {
        const breached = r.projectedP50Days > r.targetSlaDays && r.status === 'open';
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 600 }}>{r.projectedP50Days}d</span>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>/ {r.targetSlaDays}d</span>
            {breached && <Badge tone="danger">At Risk</Badge>}
          </div>
        );
      },
    },
    {
      key: 'bottleneck',
      header: 'Bottleneck',
      render: (r) =>
        r.bottleneckStage ? (
          <Badge tone="warning">{r.bottleneckStage}</Badge>
        ) : (
          <Badge tone="success">Healthy</Badge>
        ),
    },
  ];

  const sourceColumns: TableColumn<(typeof sourceRoiRows)[number]>[] = [
    { key: 'label', header: 'Channel', render: (s) => <span style={{ fontWeight: 600 }}>{s.label}</span> },
    { key: 'sourced', header: 'Sourced', render: (s) => s.sourced },
    { key: 'screens', header: 'Screen Yield', render: (s) => `${s.screens} (${s.screenYield}%)` },
    { key: 'hires', header: 'Attributed Hires', render: (s) => s.attributedHires.toFixed(1) },
    { key: 'costPerHire', header: 'Cost / Hire', render: (s) => `$${s.costPerHire.toLocaleString()}` },
    { key: 'qualityAvg', header: 'Quality / 5', render: (s) => s.qualityAvg.toFixed(2) },
    {
      key: 'roiScore',
      header: 'ROI Score',
      render: (s) => (
        <Badge tone={s.roiScore >= 72 ? 'success' : s.roiScore >= 50 ? 'info' : 'warning'}>
          {s.roiScore} / 100
        </Badge>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Recruiter Analytics & Funnel Intelligence Suite"
          subtitle="Track stage conversion anomalies, multi-touch source ROI, SLA bottlenecks, and recruiter capacity balance"
          actions={
            <>
              <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={downloadCsv}>
                Export CSV
              </Button>
              <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setShowNewReqForm((v) => !v)}>
                New Requisition
              </Button>
            </>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'funnel', label: 'Funnel & Velocity', icon: <BarChart3 size={14} /> },
                  { id: 'sources', label: 'Source ROI Matrix', icon: <TrendingUp size={14} /> },
                  { id: 'requisitions', label: 'Requisitions & SLAs', icon: <Filter size={14} /> },
                  { id: 'capacity', label: 'Capacity & Rebalance', icon: <Users size={14} /> },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  size="sm"
                  variant={activeTab === tab.id ? 'primary' : 'secondary'}
                  leftIcon={tab.icon}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by department"
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d === 'all' ? 'All Departments' : d}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="filled">Filled</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>
          </div>

          {showNewReqForm && (
            <form
              onSubmit={handleCreateRequisition}
              style={{
                marginTop: 16,
                padding: 14,
                borderRadius: 8,
                background: 'var(--bg-subtle)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 10,
                alignItems: 'end',
              }}
            >
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Req Code</label>
                <input value={newCode} onChange={(e) => setNewCode(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Role Title</label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Staff Security Engineer"
                  style={{ width: '100%', padding: 7 }}
                />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Department</label>
                <input value={newDept} onChange={(e) => setNewDept(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Seniority</label>
                <select value={newSeniority} onChange={(e) => setNewSeniority(e.target.value)} style={{ width: '100%', padding: 7 }}>
                  <option value="mid">Mid</option>
                  <option value="senior">Senior</option>
                  <option value="staff">Staff</option>
                  <option value="principal">Principal</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Target SLA (Days)</label>
                <input type="number" value={newSla} onChange={(e) => setNewSla(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <Button type="submit" size="sm">
                Create Requisition
              </Button>
            </form>
          )}
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard label="Open Requisitions" value={kpis.openCount} delta={`${filteredReqs.length} total matching`} />
        <StatCard label="Avg Projected TTF (P50)" value={`${kpis.avgP50} days`} delta="Weighted by pipeline coverage" />
        <StatCard label="SLA At-Risk Reqs" value={kpis.atRisk} delta={kpis.atRisk > 0 ? 'Debrief or sourcing escalation needed' : 'All within SLA'} />
        <StatCard label="Offer Acceptance Rate" value={`${kpis.acceptPct}%`} delta={`Org load: ${capacitySummary.avgUtil}%`} />
      </div>

      {activeTab === 'funnel' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Stage Conversion Funnel" subtitle="Cumulative volume & step-to-step yield vs benchmark" />
            <CardBody>
              <svg viewBox="0 0 540 270" style={{ width: '100%', height: 270 }} role="img" aria-label="Recruiter conversion funnel">
                {funnelStages.map((stage, idx) => {
                  const y = 14 + idx * 42;
                  const maxWidth = 310;
                  const width = Math.max(24, (stage.cumPct / 100) * maxWidth);
                  const barColor = stage.variance < -6 ? '#dc2626' : stage.variance >= 3 ? '#059669' : '#4f46e5';
                  return (
                    <g key={stage.key}>
                      <text x={4} y={y + 18} fontSize={11.5} fill="currentColor" fontWeight={600}>
                        {stage.label}
                      </text>
                      <rect x={145} y={y + 3} width={maxWidth} height={24} rx={5} fill="#e2e8f0" opacity={0.45} />
                      <rect x={145} y={y + 3} width={width} height={24} rx={5} fill={barColor} opacity={0.9} />
                      <text x={464} y={y + 19} fontSize={11.5} fill="currentColor" fontWeight={600}>
                        {stage.count} ({stage.convPct}%)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Weekly Screening Velocity vs Target" subtitle="6-week rolling throughput across active requisitions" />
            <CardBody>
              <svg viewBox="0 0 520 270" style={{ width: '100%', height: 270 }} role="img" aria-label="Weekly screening velocity">
                <line x1={42} y1={225} x2={495} y2={225} stroke="#94a3b8" strokeWidth={1} />
                {WEEKLY_VELOCITY.map((pt, idx) => {
                  const x = 60 + idx * 72;
                  const hScreens = (pt.screens / 50) * 175;
                  const hOnsites = (pt.onsites / 50) * 175;
                  const yTarget = 225 - (pt.targetScreens / 50) * 175;
                  return (
                    <g key={pt.week}>
                      <rect x={x} y={225 - hScreens} width={22} height={hScreens} rx={4} fill="#4f46e5" />
                      <rect x={x + 25} y={225 - hOnsites} width={22} height={hOnsites} rx={4} fill="#10b981" />
                      <circle cx={x + 23} cy={yTarget} r={3.5} fill="#f59e0b" />
                      <text x={x + 12} y={244} fontSize={11} fill="currentColor">
                        {pt.week}
                      </text>
                      <text x={x + 3} y={219 - hScreens} fontSize={10.5} fill="currentColor">
                        {pt.screens}
                      </text>
                    </g>
                  );
                })}
                <text x={50} y={20} fontSize={11} fill="#4f46e5">■ Screens</text>
                <text x={125} y={20} fontSize={11} fill="#10b981">■ Onsites</text>
                <text x={200} y={20} fontSize={11} fill="#f59e0b">● Weekly Target</text>
              </svg>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'sources' && (
        <Card>
          <CardHeader
            title="Multi-Touch Source Attribution & Cost-per-Hire Matrix"
            subtitle="Switch attribution model to evaluate channel ROI, quality-of-hire, and 90-day retention"
            actions={
              <select
                value={attributionModel}
                onChange={(e) => setAttributionModel(e.target.value as AttributionModel)}
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                <option value="linear">Linear Attribution</option>
                <option value="first_touch">First Touch</option>
                <option value="last_touch">Last Touch</option>
                <option value="time_decay">Time Decay</option>
                <option value="u_shaped">U-Shaped (40/20/40)</option>
              </select>
            }
          />
          <CardBody>
            <div style={{ marginBottom: 18 }}>
              <svg viewBox="0 0 640 190" style={{ width: '100%', height: 190 }} role="img" aria-label="Source ROI bubble chart">
                <line x1={55} y1={160} x2={610} y2={160} stroke="#cbd5e1" />
                <line x1={55} y1={18} x2={55} y2={160} stroke="#cbd5e1" />
                {sourceRoiRows.map((row) => {
                  const cx = 75 + Math.min(510, (row.costPerHire / 24000) * 500);
                  const cy = 152 - ((row.qualityAvg - 2.5) / 2.5) * 120;
                  const r = Math.max(8, Math.min(26, row.hires * 3.8 + 6));
                  const fill = row.roiScore >= 72 ? '#10b981' : row.roiScore >= 52 ? '#4f46e5' : '#f59e0b';
                  return (
                    <g key={row.channel}>
                      <circle cx={cx} cy={cy} r={r} fill={fill} opacity={0.78} />
                      <text x={cx + r + 5} y={cy + 4} fontSize={11} fill="currentColor">
                        {row.label.split(' ')[0]} ({row.roiScore})
                      </text>
                    </g>
                  );
                })}
                <text x={240} y={182} fontSize={11} fill="var(--text-muted)">Cost per Hire (USD) →</text>
                <text x={10} y={90} fontSize={11} fill="var(--text-muted)">Quality</text>
              </svg>
            </div>
            <DataTable columns={sourceColumns} rows={sourceRoiRows} rowKey={(r) => r.channel} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'requisitions' && (
        <Card>
          <CardHeader title="Requisition Health & SLA Forecast Ledger" subtitle="Click sortable columns to prioritize critical bottlenecks" />
          <CardBody>
            {kpis.atRisk > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  borderRadius: 8,
                  marginBottom: 14,
                  background: 'var(--warning-bg)',
                  color: 'var(--warning-text)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <AlertTriangle size={16} />
                {kpis.atRisk} open requisition(s) have projected P50 fill dates exceeding their SLA target.
              </div>
            )}
            <DataTable
              columns={reqColumns}
              rows={filteredReqs}
              rowKey={(r) => r.id}
              sortBy={sortBy}
              sortDir={sortDir}
              onSortChange={(key, dir) => {
                setSortBy(key);
                setSortDir(dir);
              }}
            />
          </CardBody>
        </Card>
      )}

      {activeTab === 'capacity' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader
              title="Recruiter Workload & Rebalance Simulator"
              subtitle="Complexity-weighted req load points against weekly pod capacity"
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<RefreshCw size={14} />}
                  onClick={() => setRecruiters(INITIAL_RECRUITERS)}
                >
                  Reset Load
                </Button>
              }
            />
            <CardBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 18 }}>
                {capacitySummary.members.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border-default)',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong>{m.name}</strong>
                      <Badge tone={m.band === 'overloaded' ? 'danger' : m.band === 'stretched' ? 'warning' : 'success'}>
                        {m.util}%
                      </Badge>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                      {m.pod} · {m.activeReqs} reqs · {m.loadPoints}/{m.maxLoadPoints} pts
                    </div>
                    <div style={{ height: 8, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, m.util)}%`,
                          height: '100%',
                          background: m.util > 100 ? '#dc2626' : m.util > 85 ? '#f59e0b' : '#10b981',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {capacitySummary.recommendations.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                    <Sliders size={15} /> Automated Rebalance Suggestions
                  </div>
                  {capacitySummary.recommendations.map((rec) => (
                    <div
                      key={`${rec.fromId}_${rec.toId}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--border-default)',
                      }}
                    >
                      <span style={{ fontSize: 13 }}>{rec.reason}</span>
                      <Button
                        size="sm"
                        onClick={() => applyRebalance(rec.fromId, rec.toId, rec.points)}
                      >
                        Transfer {rec.points} Load Pts
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--success-text)', fontWeight: 600 }}>
                  All recruiters are currently balanced within healthy SLA capacity limits.
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
