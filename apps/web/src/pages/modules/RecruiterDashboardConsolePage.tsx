import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Plus,
  Scale,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type PipelineStage =
  | 'sourced'
  | 'applied'
  | 'recruiter_screen'
  | 'hiring_manager'
  | 'technical_loop'
  | 'final_panel'
  | 'offer'
  | 'hired'
  | 'rejected';

type SourceChannel =
  | 'referral'
  | 'github_sourcing'
  | 'linkedin_outbound'
  | 'direct'
  | 'talent_pool';

type PanelRecommendation = 'strong_hire' | 'hire' | 'lean_hire' | 'lean_no' | 'no_hire';

interface RequisitionItem {
  id: string;
  reqCode: string;
  title: string;
  department: string;
  hiringManager: string;
  levelBand: string;
  headcountTarget: number;
  headcountFilled: number;
  compBandMin: number;
  compBandMax: number;
  slaDaysTarget: number;
  priority: 'critical' | 'high' | 'medium';
  status: 'open' | 'on_hold' | 'filled';
}

interface CandidateItem {
  id: string;
  requisitionId: string;
  candidateName: string;
  currentRole: string;
  stage: PipelineStage;
  sourceChannel: SourceChannel;
  matchScore: number;
  expectedComp: number;
  hoursInStage: number;
  slaBudgetHours: number;
  priorityFlag: boolean;
}

interface PanelVoteItem {
  id: string;
  candidateId: string;
  panelistName: string;
  roundType: string;
  technical: number;
  problemSolving: number;
  communication: number;
  ownership: number;
  recommendation: PanelRecommendation;
  weight: number;
  notes: string;
}

interface OfferApprovalItem {
  id: string;
  candidateId: string;
  candidateName: string;
  reqCode: string;
  baseSalary: number;
  equityAnnual: number;
  signOn: number;
  compaRatio: number;
  approvalTier: 'recruiter' | 'hiring_manager' | 'vp_finance';
  status: 'pending_approval' | 'approved' | 'extended' | 'accepted';
}

const STAGE_ORDER: readonly PipelineStage[] = [
  'sourced',
  'applied',
  'recruiter_screen',
  'hiring_manager',
  'technical_loop',
  'final_panel',
  'offer',
  'hired',
  'rejected',
];

const STAGE_LABELS: Record<PipelineStage, string> = {
  sourced: 'Sourced',
  applied: 'Applied',
  recruiter_screen: 'Recruiter Screen',
  hiring_manager: 'HM Review',
  technical_loop: 'Tech Loop',
  final_panel: 'Final Panel',
  offer: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected',
};

const REC_WEIGHT: Record<PanelRecommendation, number> = {
  strong_hire: 5,
  hire: 4,
  lean_hire: 3.1,
  lean_no: 2,
  no_hire: 1,
};

const INITIAL_REQS: RequisitionItem[] = [
  {
    id: 'req_1',
    reqCode: 'REQ-ENG-412',
    title: 'Staff Distributed Systems Engineer',
    department: 'Core Infrastructure',
    hiringManager: 'Maya Lin',
    levelBand: 'L6',
    headcountTarget: 2,
    headcountFilled: 1,
    compBandMin: 215000,
    compBandMax: 255000,
    slaDaysTarget: 35,
    priority: 'critical',
    status: 'open',
  },
  {
    id: 'req_2',
    reqCode: 'REQ-AI-189',
    title: 'Senior Applied ML Engineer',
    department: 'Search & Ranking',
    hiringManager: 'Devon Patel',
    levelBand: 'L5',
    headcountTarget: 3,
    headcountFilled: 1,
    compBandMin: 185000,
    compBandMax: 225000,
    slaDaysTarget: 40,
    priority: 'high',
    status: 'open',
  },
  {
    id: 'req_3',
    reqCode: 'REQ-FE-204',
    title: 'Lead Product Design Systems Engineer',
    department: 'Frontend Platform',
    hiringManager: 'Clara Jensen',
    levelBand: 'L5',
    headcountTarget: 1,
    headcountFilled: 0,
    compBandMin: 175000,
    compBandMax: 210000,
    slaDaysTarget: 30,
    priority: 'high',
    status: 'open',
  },
];

const INITIAL_CANDIDATES: CandidateItem[] = [
  {
    id: 'c_1',
    requisitionId: 'req_1',
    candidateName: 'Aarav Kulkarni',
    currentRole: 'Senior Storage Engineer @ Stripe',
    stage: 'final_panel',
    sourceChannel: 'referral',
    matchScore: 93,
    expectedComp: 242000,
    hoursInStage: 82,
    slaBudgetHours: 72,
    priorityFlag: true,
  },
  {
    id: 'c_2',
    requisitionId: 'req_1',
    candidateName: 'Nadia Okafor',
    currentRole: 'Principal Backend @ Datadog',
    stage: 'technical_loop',
    sourceChannel: 'github_sourcing',
    matchScore: 89,
    expectedComp: 258000,
    hoursInStage: 64,
    slaBudgetHours: 120,
    priorityFlag: true,
  },
  {
    id: 'c_3',
    requisitionId: 'req_1',
    candidateName: 'Liam Gallagher',
    currentRole: 'Backend Tech Lead @ Plaid',
    stage: 'offer',
    sourceChannel: 'talent_pool',
    matchScore: 91,
    expectedComp: 238000,
    hoursInStage: 45,
    slaBudgetHours: 120,
    priorityFlag: false,
  },
  {
    id: 'c_4',
    requisitionId: 'req_1',
    candidateName: 'Sofia Alvarez',
    currentRole: 'Cloud Infra Engineer @ Cloudflare',
    stage: 'recruiter_screen',
    sourceChannel: 'linkedin_outbound',
    matchScore: 81,
    expectedComp: 220000,
    hoursInStage: 69,
    slaBudgetHours: 72,
    priorityFlag: false,
  },
  {
    id: 'c_5',
    requisitionId: 'req_2',
    candidateName: 'Kenji Watanabe',
    currentRole: 'ML Systems Engineer @ Cohere',
    stage: 'technical_loop',
    sourceChannel: 'referral',
    matchScore: 94,
    expectedComp: 215000,
    hoursInStage: 36,
    slaBudgetHours: 120,
    priorityFlag: true,
  },
  {
    id: 'c_6',
    requisitionId: 'req_2',
    candidateName: 'Hannah Brooks',
    currentRole: 'Search Engineer @ Elastic',
    stage: 'hiring_manager',
    sourceChannel: 'direct',
    matchScore: 78,
    expectedComp: 195000,
    hoursInStage: 84,
    slaBudgetHours: 72,
    priorityFlag: false,
  },
  {
    id: 'c_7',
    requisitionId: 'req_3',
    candidateName: 'Priya Nair',
    currentRole: 'Design Systems Lead @ Figma',
    stage: 'final_panel',
    sourceChannel: 'referral',
    matchScore: 96,
    expectedComp: 204000,
    hoursInStage: 24,
    slaBudgetHours: 72,
    priorityFlag: true,
  },
];

const INITIAL_VOTES: PanelVoteItem[] = [
  {
    id: 'v_1',
    candidateId: 'c_1',
    panelistName: 'Elena Vance (Staff Eng)',
    roundType: 'system_design',
    technical: 5,
    problemSolving: 5,
    communication: 4,
    ownership: 5,
    recommendation: 'strong_hire',
    weight: 1.25,
    notes: 'Deep mastery of Raft consensus,WAL compaction, and multi-region failover.',
  },
  {
    id: 'v_2',
    candidateId: 'c_1',
    panelistName: 'Marcus Chen (Senior Eng)',
    roundType: 'coding',
    technical: 3,
    problemSolving: 3,
    communication: 4,
    ownership: 4,
    recommendation: 'lean_no',
    weight: 1.0,
    notes: 'Clean concurrency primitives but missed a subtle lock-ordering edge case under time pressure.',
  },
  {
    id: 'v_3',
    candidateId: 'c_1',
    panelistName: 'Maya Lin (Hiring Manager)',
    roundType: 'hiring_manager',
    technical: 4,
    problemSolving: 4,
    communication: 5,
    ownership: 5,
    recommendation: 'hire',
    weight: 1.2,
    notes: 'Strong cross-team ownership track record and clear architectural roadmap communication.',
  },
];

const INITIAL_OFFERS: OfferApprovalItem[] = [
  {
    id: 'off_1',
    candidateId: 'c_3',
    candidateName: 'Liam Gallagher',
    reqCode: 'REQ-ENG-412',
    baseSalary: 238000,
    equityAnnual: 65000,
    signOn: 20000,
    compaRatio: 1.013,
    approvalTier: 'hiring_manager',
    status: 'extended',
  },
];

export function RecruiterDashboardConsolePage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'pipeline' | 'calibration' | 'offers' | 'forecast'>('overview');
  const [requisitions, setRequisitions] = useState<RequisitionItem[]>(INITIAL_REQS);
  const [selectedReqId, setSelectedReqId] = useState<string>('req_1');
  const [candidates, setCandidates] = useState<CandidateItem[]>(INITIAL_CANDIDATES);
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [panelVotes, setPanelVotes] = useState<PanelVoteItem[]>(INITIAL_VOTES);
  const [calibrationCandidateId, setCalibrationCandidateId] = useState<string>('c_1');
  const [offers, setOffers] = useState<OfferApprovalItem[]>(INITIAL_OFFERS);

  const [newCandName, setNewCandName] = useState('');
  const [newCandRole, setNewCandRole] = useState('');
  const [newCandSource, setNewCandSource] = useState<SourceChannel>('referral');
  const [newCandMatch, setNewCandMatch] = useState('86');

  const [votePanelist, setVotePanelist] = useState('');
  const [voteRound, setVoteRound] = useState('bar_raiser');
  const [voteTech, setVoteTech] = useState(4);
  const [votePs, setVotePs] = useState(4);
  const [voteComm, setVoteComm] = useState(4);
  const [voteOwn, setVoteOwn] = useState(4);
  const [voteRec, setVoteRec] = useState<PanelRecommendation>('hire');
  const [voteNotes, setVoteNotes] = useState('');

  const [simWeeklySourcing, setSimWeeklySourcing] = useState(18);
  const [simOnsitePassRate, setSimOnsitePassRate] = useState(48);

  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqDept, setNewReqDept] = useState('Platform Engineering');

  const selectedReq = useMemo(
    () => requisitions.find((r) => r.id === selectedReqId) ?? requisitions[0],
    [requisitions, selectedReqId]
  );

  const reqCandidates = useMemo(
    () => candidates.filter((c) => c.requisitionId === selectedReqId),
    [candidates, selectedReqId]
  );

  const filteredCandidates = useMemo(() => {
    if (stageFilter === 'all') return reqCandidates;
    if (stageFilter === 'sla_breach') return reqCandidates.filter((c) => c.hoursInStage > c.slaBudgetHours);
    return reqCandidates.filter((c) => c.stage === stageFilter);
  }, [reqCandidates, stageFilter]);

  const slaBreaches = useMemo(
    () => candidates.filter((c) => c.stage !== 'hired' && c.stage !== 'rejected' && c.hoursInStage > c.slaBudgetHours),
    [candidates]
  );

  const stageDistribution = useMemo(() => {
    const flow: readonly PipelineStage[] = [
      'sourced',
      'applied',
      'recruiter_screen',
      'hiring_manager',
      'technical_loop',
      'final_panel',
      'offer',
      'hired',
    ];
    return flow.map((stage) => {
      const subset = reqCandidates.filter((c) => c.stage === stage);
      const avgHours =
        subset.length > 0
          ? Math.round(subset.reduce((s, c) => s + c.hoursInStage, 0) / subset.length)
          : 0;
      return {
        stage,
        label: STAGE_LABELS[stage],
        count: subset.length,
        avgHours,
      };
    });
  }, [reqCandidates]);

  const sourceYieldRows = useMemo(() => {
    const channels: readonly SourceChannel[] = ['referral', 'github_sourcing', 'talent_pool', 'linkedin_outbound', 'direct'];
    return channels.map((ch) => {
      const subset = candidates.filter((c) => c.sourceChannel === ch);
      const loopOrLater = subset.filter((c) =>
        c.stage === 'technical_loop' || c.stage === 'final_panel' || c.stage === 'offer' || c.stage === 'hired'
      ).length;
      const avgMatch =
        subset.length > 0 ? Math.round(subset.reduce((s, c) => s + c.matchScore, 0) / subset.length) : 0;
      const yieldPct = subset.length > 0 ? Math.round((loopOrLater / subset.length) * 100) : 0;
      return {
        channel: ch,
        applicants: subset.length,
        loopOrLater,
        avgMatch,
        yieldPct,
      };
    });
  }, [candidates]);

  const calibrationSummary = useMemo(() => {
    const votes = panelVotes.filter((v) => v.candidateId === calibrationCandidateId);
    if (votes.length === 0) {
      return {
        votes,
        weightedScore: 0,
        variance: 0,
        splitDetected: false,
        decision: 'Pending Scorecards',
      };
    }
    let wSum = 0;
    let compSum = 0;
    let recSum = 0;
    const composites: number[] = [];
    for (const v of votes) {
      const comp = v.technical * 0.35 + v.problemSolving * 0.3 + v.ownership * 0.2 + v.communication * 0.15;
      wSum += v.weight;
      compSum += comp * v.weight;
      recSum += REC_WEIGHT[v.recommendation] * v.weight;
      composites.push(comp);
    }
    const mean = compSum / wSum;
    const recMean = recSum / wSum;
    const variance = Math.sqrt(composites.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / composites.length);
    const hasStrong = votes.some((v) => v.recommendation === 'strong_hire');
    const hasNo = votes.some((v) => v.recommendation === 'no_hire' || v.recommendation === 'lean_no');
    const splitDetected = (hasStrong && hasNo) || variance >= 0.9;
    let decision = 'Hold for Debrief';
    if (splitDetected) decision = 'Debrief Required (Split Vote)';
    else if (recMean >= 4.4) decision = 'Strong Hire';
    else if (recMean >= 3.55) decision = 'Hire Consensus';
    else if (recMean < 2.6) decision = 'No Hire';

    return {
      votes,
      weightedScore: Number(mean.toFixed(2)),
      variance: Number(variance.toFixed(2)),
      splitDetected,
      decision,
    };
  }, [panelVotes, calibrationCandidateId]);

  const projectedDaysToFill = useMemo(() => {
    const openSlots = selectedReq ? Math.max(1, selectedReq.headcountTarget - selectedReq.headcountFilled) : 1;
    const expectedWeeklyOffers = Math.max(0.25, (simWeeklySourcing * 0.28 * (simOnsitePassRate / 100) * 0.65));
    const weeks = Math.ceil(openSlots / expectedWeeklyOffers);
    return Math.min(90, Math.max(10, weeks * 7));
  }, [selectedReq, simWeeklySourcing, simOnsitePassRate]);

  function handleMoveStage(candidateId: string, nextStage: PipelineStage) {
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, stage: nextStage, hoursInStage: 0 } : c))
    );
  }

  function handleBatchAdvance() {
    if (selectedCandidateIds.length === 0) return;
    setCandidates((prev) =>
      prev.map((c) => {
        if (!selectedCandidateIds.includes(c.id)) return c;
        const idx = STAGE_ORDER.indexOf(c.stage);
        const next = idx >= 0 && idx < 7 ? STAGE_ORDER[idx + 1] : c.stage;
        return { ...c, stage: next ?? c.stage, hoursInStage: 0 };
      })
    );
    setSelectedCandidateIds([]);
  }

  function handleAddCandidate(e: FormEvent) {
    e.preventDefault();
    if (!newCandName.trim()) return;
    const score = Math.max(10, Math.min(100, Number(newCandMatch) || 80));
    setCandidates((prev) => [
      {
        id: `c_${Date.now()}`,
        requisitionId: selectedReqId,
        candidateName: newCandName.trim(),
        currentRole: newCandRole.trim() || 'Senior Engineer',
        stage: 'recruiter_screen',
        sourceChannel: newCandSource,
        matchScore: score,
        expectedComp: selectedReq ? Math.round((selectedReq.compBandMin + selectedReq.compBandMax) / 2) : 200000,
        hoursInStage: 2,
        slaBudgetHours: 72,
        priorityFlag: score >= 90,
      },
      ...prev,
    ]);
    setNewCandName('');
    setNewCandRole('');
  }

  function handleCreateRequisition(e: FormEvent) {
    e.preventDefault();
    if (!newReqTitle.trim()) return;
    const id = `req_${Date.now()}`;
    setRequisitions((prev) => [
      {
        id,
        reqCode: `REQ-NEW-${prev.length + 501}`,
        title: newReqTitle.trim(),
        department: newReqDept.trim() || 'Engineering',
        hiringManager: 'Assigned Lead',
        levelBand: 'L5',
        headcountTarget: 1,
        headcountFilled: 0,
        compBandMin: 180000,
        compBandMax: 220000,
        slaDaysTarget: 35,
        priority: 'high',
        status: 'open',
      },
      ...prev,
    ]);
    setSelectedReqId(id);
    setNewReqTitle('');
  }

  function handleAddPanelVote(e: FormEvent) {
    e.preventDefault();
    if (!votePanelist.trim() || !voteNotes.trim()) return;
    setPanelVotes((prev) => [
      ...prev,
      {
        id: `v_${Date.now()}`,
        candidateId: calibrationCandidateId,
        panelistName: votePanelist.trim(),
        roundType: voteRound,
        technical: voteTech,
        problemSolving: votePs,
        communication: voteComm,
        ownership: voteOwn,
        recommendation: voteRec,
        weight: 1.0,
        notes: voteNotes.trim(),
      },
    ]);
    setVotePanelist('');
    setVoteNotes('');
  }

  function handleExportCsv() {
    const header = 'ReqCode,Candidate,Role,Stage,Source,MatchScore,HoursInStage\n';
    const body = reqCandidates
      .map(
        (c) =>
          `${selectedReq?.reqCode ?? ''},"${c.candidateName}","${c.currentRole}",${c.stage},${c.sourceChannel},${c.matchScore},${c.hoursInStage}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedReq?.reqCode ?? 'requisition'}-pipeline.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const candidateColumns: TableColumn<CandidateItem>[] = [
    {
      key: 'select',
      header: 'Pick',
      render: (row) => (
        <input
          type="checkbox"
          checked={selectedCandidateIds.includes(row.id)}
          onChange={(e) => {
            setSelectedCandidateIds((prev) =>
              e.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
            );
          }}
        />
      ),
    },
    {
      key: 'candidate',
      header: 'Candidate',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>
            {row.candidateName}{' '}
            {row.priorityFlag && <Badge tone="info">Top Match</Badge>}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{row.currentRole}</div>
        </div>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (row) => (
        <select
          value={row.stage}
          onChange={(e) => handleMoveStage(row.id, e.target.value as PipelineStage)}
          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
        >
          {STAGE_ORDER.map((st) => (
            <option key={st} value={st}>
              {STAGE_LABELS[st]}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'matchScore',
      header: 'Match',
      render: (row) => <strong>{row.matchScore}%</strong>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (row) => <Badge tone="neutral">{row.sourceChannel.replace(/_/g, ' ')}</Badge>,
    },
    {
      key: 'sla',
      header: 'SLA Dwell',
      render: (row) => {
        const breached = row.hoursInStage > row.slaBudgetHours;
        return (
          <Badge tone={breached ? 'danger' : row.hoursInStage > row.slaBudgetHours * 0.75 ? 'warning' : 'success'}>
            {row.hoursInStage}h / {row.slaBudgetHours}h
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      header: 'Debrief',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setCalibrationCandidateId(row.id);
            setActiveTab('calibration');
          }}
        >
          Scorecard
        </Button>
      ),
    },
  ];

  const maxStageCount = Math.max(1, ...stageDistribution.map((s) => s.count));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Recruiter Command & Calibration Console</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Manage requisitions, SLA bottlenecks, hiring committee variance, offer approvals, and time-to-fill forecasts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            value={selectedReqId}
            onChange={(e) => setSelectedReqId(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            {requisitions.map((req) => (
              <option key={req.id} value={req.id}>
                {req.reqCode} — {req.title}
              </option>
            ))}
          </select>
          <Button variant="secondary" leftIcon={<Download size={14} />} onClick={handleExportCsv}>
            Export CSV
          </Button>
        </div>
      </div>

      <div className="jt-grid-stats">
        <StatCard
          label="Open Requisitions"
          value={requisitions.filter((r) => r.status === 'open').length}
          delta={`${requisitions.reduce((s, r) => s + r.headcountTarget - r.headcountFilled, 0)} open seats`}
          icon={<Briefcase size={18} />}
        />
        <StatCard
          label="Active Pipeline"
          value={reqCandidates.length}
          delta={`Selected req: ${selectedReq?.reqCode ?? ''}`}
          icon={<Users size={18} />}
        />
        <StatCard
          label="SLA Breaches"
          value={slaBreaches.length}
          delta={slaBreaches.length > 0 ? 'Immediate escalation needed' : 'All stages within SLA'}
          icon={<AlertTriangle size={18} />}
        />
        <StatCard
          label="Projected Time-to-Fill"
          value={`${projectedDaysToFill}d`}
          delta={`SLA target: ${selectedReq?.slaDaysTarget ?? 35}d`}
          icon={<Clock size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['overview', 'Overview & Funnel'],
            ['pipeline', 'Candidate Pipeline'],
            ['calibration', 'Committee Calibration'],
            ['offers', 'Offer Approvals'],
            ['forecast', 'Source ROI & Forecast'],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={activeTab === key ? 'primary' : 'secondary'}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title="Stage Conversion & Dwell Telemetry"
              subtitle={`Active funnel for ${selectedReq?.reqCode ?? ''} (${selectedReq?.title ?? ''})`}
              actions={<BarChart3 size={18} />}
            />
            <CardBody>
              <svg viewBox="0 0 640 230" style={{ width: '100%', height: 230 }}>
                {stageDistribution.map((item, idx) => {
                  const barHeight = Math.max(12, Math.round((item.count / maxStageCount) * 145));
                  const x = 16 + idx * 78;
                  const y = 175 - barHeight;
                  const fill = item.avgHours > 72 ? '#ef4444' : item.count > 0 ? '#4f46e5' : '#cbd5e1';
                  return (
                    <g key={item.stage}>
                      <rect x={x} y={y} width={52} height={barHeight} rx={6} fill={fill} />
                      <text x={x + 26} y={y - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="#1e293b">
                        {item.count}
                      </text>
                      <text x={x + 26} y={194} textAnchor="middle" fontSize="10" fill="#475569">
                        {item.label.slice(0, 9)}
                      </text>
                      <text x={x + 26} y={210} textAnchor="middle" fontSize="10" fill="#64748b">
                        {item.avgHours}h avg
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="SLA Escalations & New Requisition"
              subtitle="Candidates exceeding stage SLA budget"
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                {slaBreaches.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#15803d', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={16} /> No SLA breaches detected across open requisitions.
                  </div>
                ) : (
                  slaBreaches.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <strong>{c.candidateName}</strong> ({STAGE_LABELS[c.stage]})
                      </div>
                      <Badge tone="danger">+{c.hoursInStage - c.slaBudgetHours}h over</Badge>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleCreateRequisition} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <strong style={{ fontSize: 13 }}>Quick Open Requisition</strong>
                <input
                  value={newReqTitle}
                  onChange={(e) => setNewReqTitle(e.target.value)}
                  placeholder="Role title (e.g., Senior Security Engineer)"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={newReqDept}
                    onChange={(e) => setNewReqDept(e.target.value)}
                    placeholder="Department"
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                    Open Req
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'pipeline' && (
        <Card>
          <CardHeader
            title={`Pipeline Candidates — ${selectedReq?.reqCode ?? ''}`}
            subtitle="Filter by stage, batch-advance selected candidates, or add a newly sourced prospect"
            actions={
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Filter size={14} />
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  <option value="all">All Stages</option>
                  <option value="sla_breach">SLA Breaches Only</option>
                  {STAGE_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_LABELS[s]}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  disabled={selectedCandidateIds.length === 0}
                  onClick={handleBatchAdvance}
                >
                  Advance Selected ({selectedCandidateIds.length})
                </Button>
              </div>
            }
          />
          <CardBody>
            <form onSubmit={handleAddCandidate} style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              <input
                value={newCandName}
                onChange={(e) => setNewCandName(e.target.value)}
                placeholder="Candidate full name"
                style={{ flex: 1, minWidth: 160, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <input
                value={newCandRole}
                onChange={(e) => setNewCandRole(e.target.value)}
                placeholder="Current title & company"
                style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <select
                value={newCandSource}
                onChange={(e) => setNewCandSource(e.target.value as SourceChannel)}
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              >
                <option value="referral">Referral</option>
                <option value="github_sourcing">GitHub Sourcing</option>
                <option value="talent_pool">Talent Pool</option>
                <option value="linkedin_outbound">LinkedIn Outbound</option>
                <option value="direct">Direct</option>
              </select>
              <input
                type="number"
                min={10}
                max={100}
                value={newCandMatch}
                onChange={(e) => setNewCandMatch(e.target.value)}
                style={{ width: 78, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                Add Candidate
              </Button>
            </form>

            <DataTable
              columns={candidateColumns}
              rows={filteredCandidates}
              rowKey={(r) => r.id}
              emptyMessage="No candidates match this filter."
            />
          </CardBody>
        </Card>
      )}

      {activeTab === 'calibration' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title="Hiring Committee Calibration Matrix"
              subtitle="Evaluate interviewer divergence, weighted competency score, and split-vote debrief triggers"
              actions={
                <select
                  value={calibrationCandidateId}
                  onChange={(e) => setCalibrationCandidateId(e.target.value)}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.candidateName} ({STAGE_LABELS[c.stage]})
                    </option>
                  ))}
                </select>
              }
            />
            <CardBody>
              <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
                <Badge tone={calibrationSummary.splitDetected ? 'danger' : 'success'}>
                  {calibrationSummary.decision}
                </Badge>
                <Badge tone="info">Weighted Score: {calibrationSummary.weightedScore} / 5</Badge>
                <Badge tone={calibrationSummary.variance >= 0.9 ? 'warning' : 'neutral'}>
                  Variance σ: {calibrationSummary.variance}
                </Badge>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {calibrationSummary.votes.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{v.panelistName}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Badge tone="neutral">{v.roundType.replace(/_/g, ' ')}</Badge>
                        <Badge
                          tone={
                            v.recommendation === 'strong_hire' || v.recommendation === 'hire'
                              ? 'success'
                              : v.recommendation === 'lean_hire'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {v.recommendation.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      Tech {v.technical}/5 · Problem Solving {v.problemSolving}/5 · Comm {v.communication}/5 · Ownership {v.ownership}/5
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: 13 }}>{v.notes}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Submit Calibration Scorecard" subtitle="Adds weighted vote & recalculates variance" />
            <CardBody>
              <form onSubmit={handleAddPanelVote} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input
                  value={votePanelist}
                  onChange={(e) => setVotePanelist(e.target.value)}
                  placeholder="Panelist Name & Title"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <select
                    value={voteRound}
                    onChange={(e) => setVoteRound(e.target.value)}
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="coding">Coding</option>
                    <option value="system_design">System Design</option>
                    <option value="bar_raiser">Bar Raiser</option>
                    <option value="hiring_manager">Hiring Manager</option>
                  </select>
                  <select
                    value={voteRec}
                    onChange={(e) => setVoteRec(e.target.value as PanelRecommendation)}
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="strong_hire">Strong Hire</option>
                    <option value="hire">Hire</option>
                    <option value="lean_hire">Lean Hire</option>
                    <option value="lean_no">Lean No</option>
                    <option value="no_hire">No Hire</option>
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                  <label>
                    Tech ({voteTech})
                    <input type="range" min={1} max={5} value={voteTech} onChange={(e) => setVoteTech(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                  <label>
                    Problem Solving ({votePs})
                    <input type="range" min={1} max={5} value={votePs} onChange={(e) => setVotePs(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                  <label>
                    Communication ({voteComm})
                    <input type="range" min={1} max={5} value={voteComm} onChange={(e) => setVoteComm(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                  <label>
                    Ownership ({voteOwn})
                    <input type="range" min={1} max={5} value={voteOwn} onChange={(e) => setVoteOwn(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={voteNotes}
                  onChange={(e) => setVoteNotes(e.target.value)}
                  placeholder="Evidence-backed interview calibration notes..."
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <Button type="submit" leftIcon={<Scale size={14} />}>
                  Record Panel Vote
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'offers' && (
        <Card>
          <CardHeader
            title="Compensation Band & Offer Approval Queue"
            subtitle="Automated compa-ratio tier routing (Recruiter -> Hiring Manager -> VP Finance)"
            actions={<Award size={18} />}
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 12,
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {offer.candidateName} — {offer.reqCode}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Base ${offer.baseSalary.toLocaleString()} · Equity ${offer.equityAnnual.toLocaleString()}/yr · Sign-on ${offer.signOn.toLocaleString()} · Compa-Ratio {offer.compaRatio}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Badge tone="info">Tier: {offer.approvalTier.replace(/_/g, ' ')}</Badge>
                    <StatusPill status={offer.status} />
                    {offer.status !== 'accepted' && (
                      <Button
                        size="sm"
                        onClick={() =>
                          setOffers((prev) =>
                            prev.map((o) => (o.id === offer.id ? { ...o, status: 'accepted' } : o))
                          )
                        }
                      >
                        Mark Accepted
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'forecast' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Source Channel ROI Leaderboard" subtitle="Yield to technical loop & candidate match quality" />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sourceYieldRows.map((row) => (
                  <div key={row.channel} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <strong>{row.channel.replace(/_/g, ' ')}</strong>
                      <span>
                        {row.loopOrLater}/{row.applicants} to loop ({row.yieldPct}%) · Avg match {row.avgMatch}%
                      </span>
                    </div>
                    <div style={{ height: 8, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                      <div style={{ width: `${row.yieldPct}%`, height: '100%', background: '#4f46e5' }} />
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Time-to-Fill Throughput Simulator"
              subtitle="Adjust weekly sourcing volume and loop pass-rate to project fill date"
              actions={<TrendingUp size={18} />}
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <label style={{ fontSize: 13 }}>
                  Weekly Top-of-Funnel Sourced Candidates: <strong>{simWeeklySourcing}</strong>
                  <input
                    type="range"
                    min={5}
                    max={50}
                    value={simWeeklySourcing}
                    onChange={(e) => setSimWeeklySourcing(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: 13 }}>
                  Technical Loop Pass Rate: <strong>{simOnsitePassRate}%</strong>
                  <input
                    type="range"
                    min={20}
                    max={80}
                    value={simOnsitePassRate}
                    onChange={(e) => setSimOnsitePassRate(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </label>
                <div style={{ padding: 14, borderRadius: 8, background: '#eef2ff', border: '1px solid #c7d2fe' }}>
                  <div style={{ fontSize: 12.5, color: '#3730a3' }}>Projected Time to Fill Open Headcount</div>
                  <div style={{ fontSize: 28, fontWeight: 700, color: '#1e1b4b', marginTop: 4 }}>
                    {projectedDaysToFill} Days
                  </div>
                  <div style={{ fontSize: 12.5, color: '#4338ca', marginTop: 4 }}>
                    {selectedReq && projectedDaysToFill <= selectedReq.slaDaysTarget
                      ? `Within ${selectedReq.slaDaysTarget}-day SLA target`
                      : `Exceeds ${selectedReq?.slaDaysTarget ?? 35}-day SLA — increase referral sourcing`}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
