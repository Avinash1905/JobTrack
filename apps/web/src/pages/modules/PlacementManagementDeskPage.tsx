import { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Plus,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type PlacementTab = 'campaigns' | 'scheduler' | 'eligibility' | 'offers' | 'analytics';

interface OfferLedgerRow {
  id: string;
  studentName: string;
  rollNumber: string;
  branch: string;
  companyName: string;
  tier: 'standard' | 'dream' | 'super_dream' | 'internship_ppo';
  offeredLakhs: number;
  isPpo: boolean;
  status: 'extended' | 'accepted' | 'declined';
  deadline: string;
}

const INITIAL_OFFERS: OfferLedgerRow[] = [
  {
    id: 'off_1',
    studentName: 'Kabir Mehta',
    rollNumber: '22IT041',
    branch: 'IT',
    companyName: 'Atlassian India',
    tier: 'super_dream',
    offeredLakhs: 36.5,
    isPpo: false,
    status: 'accepted',
    deadline: '2026-12-18',
  },
  {
    id: 'off_2',
    studentName: 'Ananya Verma',
    rollNumber: '22CSE014',
    branch: 'CSE',
    companyName: 'Razorpay',
    tier: 'internship_ppo',
    offeredLakhs: 24.0,
    isPpo: true,
    status: 'extended',
    deadline: '2026-12-20',
  },
  {
    id: 'off_3',
    studentName: 'Meera Iyer',
    rollNumber: '22ECE022',
    branch: 'ECE',
    companyName: 'Schneider Electric Digital',
    tier: 'dream',
    offeredLakhs: 14.5,
    isPpo: false,
    status: 'accepted',
    deadline: '2026-12-12',
  },
  {
    id: 'off_4',
    studentName: 'Arjun Nair',
    rollNumber: '22CSE102',
    branch: 'CSE',
    companyName: 'Accenture Technology Labs',
    tier: 'standard',
    offeredLakhs: 8.5,
    isPpo: false,
    status: 'declined',
    deadline: '2026-12-08',
  },
];

interface DriveCampaign {
  id: string;
  companyName: string;
  roleTitle: string;
  tier: 'standard' | 'dream' | 'super_dream' | 'internship_ppo';
  ctcLakhs: number;
  minCgpa: number;
  maxBacklogs: number;
  allowedBranches: string[];
  registeredCount: number;
  eligibleCount: number;
  offeredCount: number;
  driveDate: string;
  status: 'open' | 'interviewing' | 'completed';
}

interface InterviewSlotRow {
  id: string;
  studentName: string;
  rollNumber: string;
  branch: string;
  cgpa: number;
  roomCode: string;
  panelLead: string;
  slotWindow: string;
  round: string;
  status: 'scheduled' | 'completed' | 'offer_received';
}

interface BranchOutcome {
  branch: string;
  totalStudents: number;
  placedStudents: number;
  avgLakhs: number;
  highestLakhs: number;
}

const INITIAL_CAMPAIGNS: DriveCampaign[] = [
  {
    id: 'cam_1',
    companyName: 'Atlassian India',
    roleTitle: 'Software Engineer I (Backend)',
    tier: 'super_dream',
    ctcLakhs: 36.5,
    minCgpa: 7.5,
    maxBacklogs: 0,
    allowedBranches: ['CSE', 'IT', 'AIML'],
    registeredCount: 142,
    eligibleCount: 118,
    offeredCount: 7,
    driveDate: '2026-12-14',
    status: 'interviewing',
  },
  {
    id: 'cam_2',
    companyName: 'Razorpay',
    roleTitle: 'Platform Engineering Intern + PPO',
    tier: 'internship_ppo',
    ctcLakhs: 24.0,
    minCgpa: 7.0,
    maxBacklogs: 0,
    allowedBranches: ['CSE', 'IT', 'ECE', 'DATA'],
    registeredCount: 186,
    eligibleCount: 159,
    offeredCount: 11,
    driveDate: '2026-12-18',
    status: 'open',
  },
  {
    id: 'cam_3',
    companyName: 'Schneider Electric Digital',
    roleTitle: 'Embedded & Cloud Graduate Engineer',
    tier: 'dream',
    ctcLakhs: 14.5,
    minCgpa: 6.5,
    maxBacklogs: 1,
    allowedBranches: ['CSE', 'ECE', 'EEE'],
    registeredCount: 210,
    eligibleCount: 174,
    offeredCount: 16,
    driveDate: '2026-12-09',
    status: 'completed',
  },
  {
    id: 'cam_4',
    companyName: 'Accenture Technology Labs',
    roleTitle: 'Associate Software Engineer',
    tier: 'standard',
    ctcLakhs: 8.5,
    minCgpa: 6.0,
    maxBacklogs: 1,
    allowedBranches: ['CSE', 'IT', 'ECE', 'EEE', 'MECH'],
    registeredCount: 318,
    eligibleCount: 289,
    offeredCount: 44,
    driveDate: '2026-12-04',
    status: 'completed',
  },
];

const INITIAL_SLOTS: InterviewSlotRow[] = [
  {
    id: 'slt_1',
    studentName: 'Ananya Verma',
    rollNumber: '22CSE014',
    branch: 'CSE',
    cgpa: 9.34,
    roomCode: 'PB-201',
    panelLead: 'R. Deshmukh (Staff Eng)',
    slotWindow: '09:30–10:15',
    round: 'System Design',
    status: 'completed',
  },
  {
    id: 'slt_2',
    studentName: 'Kabir Mehta',
    rollNumber: '22IT041',
    branch: 'IT',
    cgpa: 9.08,
    roomCode: 'PB-202',
    panelLead: 'S. Nair (EM)',
    slotWindow: '09:30–10:15',
    round: 'System Design',
    status: 'offer_received',
  },
  {
    id: 'slt_3',
    studentName: 'Divya Krishnan',
    rollNumber: '22AIML009',
    branch: 'AIML',
    cgpa: 8.87,
    roomCode: 'PB-201',
    panelLead: 'R. Deshmukh (Staff Eng)',
    slotWindow: '10:20–11:05',
    round: 'Technical Loop',
    status: 'scheduled',
  },
  {
    id: 'slt_4',
    studentName: 'Rohan Kulkarni',
    rollNumber: '22CSE088',
    branch: 'CSE',
    cgpa: 8.64,
    roomCode: 'PB-202',
    panelLead: 'S. Nair (EM)',
    slotWindow: '10:20–11:05',
    round: 'Technical Loop',
    status: 'scheduled',
  },
];

const BRANCH_OUTCOMES: BranchOutcome[] = [
  { branch: 'CSE', totalStudents: 180, placedStudents: 162, avgLakhs: 17.8, highestLakhs: 44.0 },
  { branch: 'IT', totalStudents: 120, placedStudents: 104, avgLakhs: 15.2, highestLakhs: 36.5 },
  { branch: 'AIML', totalStudents: 90, placedStudents: 79, avgLakhs: 16.9, highestLakhs: 38.0 },
  { branch: 'ECE', totalStudents: 120, placedStudents: 91, avgLakhs: 11.4, highestLakhs: 26.0 },
  { branch: 'EEE', totalStudents: 60, placedStudents: 43, avgLakhs: 9.6, highestLakhs: 18.5 },
];

export function PlacementManagementDeskPage() {
  const [activeTab, setActiveTab] = useState<PlacementTab>('campaigns');
  const [campaigns, setCampaigns] = useState<DriveCampaign[]>(INITIAL_CAMPAIGNS);
  const [slots, setSlots] = useState<InterviewSlotRow[]>(INITIAL_SLOTS);
  const [offers, setOffers] = useState<OfferLedgerRow[]>(INITIAL_OFFERS);
  const [offerFilter, setOfferFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');

  const [simBranch, setSimBranch] = useState('CSE');
  const [simCgpa, setSimCgpa] = useState(8.1);
  const [simBacklogs, setSimBacklogs] = useState(0);
  const [simPriorOffers, setSimPriorOffers] = useState(0);
  const [simPriorCtc, setSimPriorCtc] = useState(0);

  const [newCompany, setNewCompany] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newCtc, setNewCtc] = useState('18');

  const filteredCampaigns = useMemo(
    () => (tierFilter === 'all' ? campaigns : campaigns.filter((c) => c.tier === tierFilter)),
    [campaigns, tierFilter]
  );

  const cycleMetrics = useMemo(() => {
    const totalPlaced = BRANCH_OUTCOMES.reduce((acc, b) => acc + b.placedStudents, 0);
    const totalStudents = BRANCH_OUTCOMES.reduce((acc, b) => acc + b.totalStudents, 0);
    const totalOffers = campaigns.reduce((acc, c) => acc + c.offeredCount, 0);
    const placementRate = Number(((totalPlaced / totalStudents) * 100).toFixed(1));
    return { totalPlaced, totalStudents, totalOffers, placementRate };
  }, [campaigns]);

  const eligibilityMatrix = useMemo(
    () =>
      campaigns.map((c) => {
        const reasons: string[] = [];
        if (simCgpa < c.minCgpa) reasons.push(`CGPA < ${c.minCgpa}`);
        if (simBacklogs > c.maxBacklogs) reasons.push(`Backlogs > ${c.maxBacklogs}`);
        if (!c.allowedBranches.includes(simBranch)) reasons.push(`Branch ${simBranch} excluded`);
        if (simPriorOffers >= 2) reasons.push('Max 2-offer cycle cap reached');
        else if (simPriorOffers > 0 && c.ctcLakhs < simPriorCtc * 1.3) {
          reasons.push(`Needs >=1.3x prior CTC (${(simPriorCtc * 1.3).toFixed(1)}L)`);
        }
        return { campaign: c, eligible: reasons.length === 0, reasons };
      }),
    [campaigns, simBranch, simCgpa, simBacklogs, simPriorOffers, simPriorCtc]
  );

  const handleAddCampaign = () => {
    if (!newCompany.trim() || !newRole.trim()) return;
    const ctcNum = Math.max(4, Number(newCtc) || 12);
    const tier: DriveCampaign['tier'] =
      ctcNum >= 22 ? 'super_dream' : ctcNum >= 12 ? 'dream' : 'standard';
    setCampaigns((prev) => [
      {
        id: `cam_${Date.now()}`,
        companyName: newCompany.trim(),
        roleTitle: newRole.trim(),
        tier,
        ctcLakhs: ctcNum,
        minCgpa: 7.0,
        maxBacklogs: 0,
        allowedBranches: ['CSE', 'IT', 'AIML', 'ECE'],
        registeredCount: 0,
        eligibleCount: 0,
        offeredCount: 0,
        driveDate: '2026-12-22',
        status: 'open',
      },
      ...prev,
    ]);
    setNewCompany('');
    setNewRole('');
  };

  const handleAutoShiftSlot = (slotId: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slotId ? { ...s, slotWindow: '11:15–12:00', roomCode: 'PB-203' } : s
      )
    );
  };

  const handleExportPlacementCsv = () => {
    const csv = [
      'branch,total_students,placed_students,avg_ctc_lakhs,highest_ctc_lakhs',
      ...BRANCH_OUTCOMES.map(
        (b) => `${b.branch},${b.totalStudents},${b.placedStudents},${b.avgLakhs},${b.highestLakhs}`
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'placement-cycle-2026-outcomes.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const campaignColumns: TableColumn<DriveCampaign>[] = [
    {
      key: 'companyName',
      header: 'Employer & Role',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.companyName}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.roleTitle}</div>
        </div>
      ),
    },
    {
      key: 'tier',
      header: 'Tier & CTC',
      render: (r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Badge tone={r.tier === 'super_dream' ? 'success' : r.tier === 'dream' ? 'info' : 'neutral'}>
            {r.tier.replace('_', ' ')}
          </Badge>
          <span style={{ fontWeight: 600 }}>{r.ctcLakhs} LPA</span>
        </div>
      ),
    },
    {
      key: 'minCgpa',
      header: 'Policy Cutoff',
      render: (r) => (
        <span style={{ fontSize: 12.5 }}>
          CGPA ≥ {r.minCgpa} · Backlogs ≤ {r.maxBacklogs} · {r.allowedBranches.join('/')}
        </span>
      ),
    },
    {
      key: 'registeredCount',
      header: 'Funnel (Reg / Elig / Offers)',
      render: (r) => (
        <span>
          {r.registeredCount} / <strong>{r.eligibleCount}</strong> /{' '}
          <strong style={{ color: 'var(--success-text)' }}>{r.offeredCount}</strong>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusPill status={r.status === 'open' ? 'active' : r.status} />,
    },
  ];

  const slotColumns: TableColumn<InterviewSlotRow>[] = [
    {
      key: 'studentName',
      header: 'Candidate',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.studentName}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.rollNumber} · {r.branch} · CGPA {r.cgpa}
          </div>
        </div>
      ),
    },
    {
      key: 'roomCode',
      header: 'Room & Panel',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.roomCode}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.panelLead}</div>
        </div>
      ),
    },
    { key: 'slotWindow', header: 'Slot Window', render: (r) => <span>{r.slotWindow}</span> },
    { key: 'round', header: 'Round', render: (r) => <Badge tone="info">{r.round}</Badge> },
    {
      key: 'status',
      header: 'Action',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <StatusPill status={r.status} />
          <Button size="sm" variant="ghost" onClick={() => handleAutoShiftSlot(r.id)}>
            Reassign Room
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Campus Placement Management Desk</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Cycle 2026–27 drive orchestration, automated eligibility policy verification, room scheduling, and CTC analytics.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Download size={14} />} onClick={handleExportPlacementCsv}>
          Export Department Report
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="Cohort Placement Rate"
          value={`${cycleMetrics.placementRate}%`}
          delta={`${cycleMetrics.totalPlaced} / ${cycleMetrics.totalStudents} placed`}
          icon={<CheckCircle2 size={18} />}
        />
        <StatCard
          label="Active Employer Drives"
          value={campaigns.length}
          delta="2 super-dream / dream open"
          icon={<Building2 size={18} />}
        />
        <StatCard
          label="Total Offers Extended"
          value={cycleMetrics.totalOffers}
          delta="11 PPO conversions"
          icon={<Award size={18} />}
        />
        <StatCard
          label="Median CTC Package"
          value="15.8 LPA"
          delta="P90: 36.5 LPA · Gini 0.24"
          icon={<Users size={18} />}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            ['campaigns', 'Employer Drives & Cutoffs'],
            ['scheduler', 'Interview Room Scheduler'],
            ['eligibility', 'Student Eligibility Simulator'],
            ['offers', 'Offers & Compliance Ledger'],
            ['analytics', 'Department & Package Analytics'],
          ] as Array<[PlacementTab, string]>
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

      {activeTab === 'campaigns' && (
        <Card>
          <CardHeader
            title="Employer Placement Campaigns"
            subtitle="Manage drive tiers, branch cutoffs, and live registration conversion."
            actions={
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                aria-label="Filter tier"
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              >
                <option value="all">All Tiers</option>
                <option value="super_dream">Super Dream (≥22L)</option>
                <option value="dream">Dream (≥12L)</option>
                <option value="internship_ppo">Intern + PPO</option>
                <option value="standard">Standard</option>
              </select>
            }
          />
          <CardBody>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: 10,
                marginBottom: 14,
                padding: 12,
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <input
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Company name"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="Role title"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                value={newCtc}
                onChange={(e) => setNewCtc(e.target.value)}
                placeholder="CTC (LPA)"
                type="number"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={handleAddCampaign}>
                Launch Drive
              </Button>
            </div>
            <DataTable columns={campaignColumns} rows={filteredCampaigns} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'scheduler' && (
        <Card>
          <CardHeader
            title="Conflict-Free Room & Panel Slot Allocation"
            subtitle="Round-robin wave allocation across available placement block rooms."
          />
          <CardBody>
            <DataTable columns={slotColumns} rows={slots} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'eligibility' && (
        <Card>
          <CardHeader
            title="Student Eligibility & Upgrade Policy Simulator"
            subtitle="Test CGPA, backlog, branch, and 1.3x dream-upgrade rules against active drives."
          />
          <CardBody>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
                marginBottom: 16,
                padding: 12,
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <select
                value={simBranch}
                onChange={(e) => setSimBranch(e.target.value)}
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                {['CSE', 'IT', 'AIML', 'ECE', 'EEE', 'MECH'].map((b) => (
                  <option key={b} value={b}>
                    Branch: {b}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.1"
                value={simCgpa}
                onChange={(e) => setSimCgpa(Number(e.target.value))}
                placeholder="CGPA"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                type="number"
                value={simBacklogs}
                onChange={(e) => setSimBacklogs(Number(e.target.value))}
                placeholder="Backlogs"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                type="number"
                value={simPriorOffers}
                onChange={(e) => setSimPriorOffers(Number(e.target.value))}
                placeholder="Prior Offers"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                type="number"
                value={simPriorCtc}
                onChange={(e) => setSimPriorCtc(Number(e.target.value))}
                placeholder="Prior CTC (LPA)"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {eligibilityMatrix.map(({ campaign, eligible, reasons }) => (
                <div
                  key={campaign.id}
                  style={{
                    padding: 12,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {campaign.companyName} — {campaign.roleTitle} ({campaign.ctcLakhs} LPA)
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {eligible ? 'Meets all academic and cycle upgrade criteria.' : reasons.join(' · ')}
                    </div>
                  </div>
                  <Badge tone={eligible ? 'success' : 'danger'}>{eligible ? 'Eligible' : 'Blocked'}</Badge>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'offers' && (
        <Card>
          <CardHeader
            title="Offer Ledger & Cycle Compliance Audit"
            subtitle="Track extended offers, PPO conversions, decision deadlines, and one-click acceptance state."
            actions={
              <select
                value={offerFilter}
                onChange={(e) => setOfferFilter(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              >
                <option value="all">All Offers</option>
                <option value="extended">Pending Decision</option>
                <option value="accepted">Accepted</option>
                <option value="declined">Declined</option>
              </select>
            }
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {offers
                .filter((o) => offerFilter === 'all' || o.status === offerFilter)
                .map((offer) => (
                  <div
                    key={offer.id}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-default)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {offer.studentName} ({offer.rollNumber} · {offer.branch}) — {offer.companyName}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {offer.offeredLakhs} LPA · {offer.tier.replace('_', ' ')} · Deadline {offer.deadline}
                        {offer.isPpo ? ' · PPO Conversion' : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <StatusPill
                        status={
                          offer.status === 'accepted'
                            ? 'offer_accepted'
                            : offer.status === 'extended'
                              ? 'offer_received'
                              : 'rejected'
                        }
                      />
                      {offer.status === 'extended' && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              setOffers((prev) =>
                                prev.map((x) => (x.id === offer.id ? { ...x, status: 'accepted' } : x))
                              )
                            }
                          >
                            Mark Accepted
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setOffers((prev) =>
                                prev.map((x) => (x.id === offer.id ? { ...x, status: 'declined' } : x))
                              )
                            }
                          >
                            Decline
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'analytics' && (
        <Card>
          <CardHeader
            title="Department Placement Rate & Average Package Comparison"
            subtitle="Real-time department conversion rate alongside average and peak CTC (LPA)."
          />
          <CardBody>
            <svg viewBox="0 0 760 220" style={{ width: '100%', height: 'auto', display: 'block', marginBottom: 14 }}>
              {BRANCH_OUTCOMES.map((b, i) => {
                const y = 16 + i * 38;
                const pct = Math.round((b.placedStudents / b.totalStudents) * 100);
                const w = Math.round((pct / 100) * 380);
                return (
                  <g key={b.branch}>
                    <text x="12" y={y + 18} fontSize="12.5" fontWeight="600" fill="var(--text-primary)">
                      {b.branch}
                    </text>
                    <rect x="85" y={y + 4} width="380" height="20" rx="5" fill="var(--bg-subtle)" />
                    <rect x="85" y={y + 4} width={w} height="20" rx="5" fill="var(--brand-500)" />
                    <text x="480" y={y + 18} fontSize="12" fontWeight="600" fill="var(--text-primary)">
                      {pct}% ({b.placedStudents}/{b.totalStudents}) · Avg {b.avgLakhs}L · Max {b.highestLakhs}L
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
