import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  GitBranch,
  Plus,
  Rocket,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';

type NodeStatus = 'pending' | 'in_progress' | 'blocked' | 'completed';

interface MilestoneNodeItem {
  id: string;
  nodeCode: string;
  title: string;
  category: string;
  weekNumber: number;
  estimatedHours: number;
  loggedHours: number;
  prerequisites: string[];
  deliverables: string[];
  status: NodeStatus;
}

interface WeeklyCheckinItem {
  id: string;
  weekNumber: number;
  plannedHours: number;
  actualHours: number;
  confidence: number;
  wins: string;
}

interface ProofArtifactItem {
  id: string;
  title: string;
  artifactType: string;
  verificationStatus: 'draft' | 'self_verified' | 'mentor_reviewed' | 'published';
  impactSummary: string;
}

const INITIAL_NODES: MilestoneNodeItem[] = [
  {
    id: 'n1',
    nodeCode: 'SYS-01',
    title: 'Consensus, Leases & Split-Brain Mitigation',
    category: 'foundations',
    weekNumber: 1,
    estimatedHours: 10,
    loggedHours: 10,
    prerequisites: [],
    deliverables: ['Annotated Raft invariant summary', 'Fencing token design note'],
    status: 'completed',
  },
  {
    id: 'n2',
    nodeCode: 'SYS-02',
    title: 'LSM-Tree & Write-Ahead Log Storage Internals',
    category: 'domain_deep_dive',
    weekNumber: 3,
    estimatedHours: 14,
    loggedHours: 11,
    prerequisites: ['SYS-01'],
    deliverables: ['Mini WAL + memtable prototype', 'Read/write amplification benchmark'],
    status: 'in_progress',
  },
  {
    id: 'n3',
    nodeCode: 'SYS-03',
    title: 'Multi-Region Active-Active Replication Design',
    category: 'system_design',
    weekNumber: 5,
    estimatedHours: 12,
    loggedHours: 4,
    prerequisites: ['SYS-01'],
    deliverables: ['Architecture RFC with RTO/RPO SLA math'],
    status: 'in_progress',
  },
  {
    id: 'n4',
    nodeCode: 'SYS-04',
    title: 'Distributed Task Scheduler Capstone & Chaos Harness',
    category: 'capstone_project',
    weekNumber: 8,
    estimatedHours: 20,
    loggedHours: 0,
    prerequisites: ['SYS-02', 'SYS-03'],
    deliverables: ['GitHub repo + p99 latency benchmark'],
    status: 'pending',
  },
  {
    id: 'n5',
    nodeCode: 'SYS-05',
    title: 'Org-Wide RFC Review & Staff Scope Storytelling',
    category: 'leadership',
    weekNumber: 10,
    estimatedHours: 8,
    loggedHours: 0,
    prerequisites: ['SYS-03'],
    deliverables: ['3 Staff-level STAR impact stories'],
    status: 'pending',
  },
  {
    id: 'n6',
    nodeCode: 'SYS-06',
    title: 'Timed Staff Architecture & Failure-Mode Mock Loops',
    category: 'interview_prep',
    weekNumber: 12,
    estimatedHours: 10,
    loggedHours: 0,
    prerequisites: ['SYS-04', 'SYS-05'],
    deliverables: ['4 recorded 50-min mock architecture debriefs'],
    status: 'pending',
  },
];

const INITIAL_CHECKINS: WeeklyCheckinItem[] = [
  {
    id: 'chk_1',
    weekNumber: 1,
    plannedHours: 10,
    actualHours: 11,
    confidence: 4,
    wins: 'Completed Raft safety & leader lease invariants notes.',
  },
  {
    id: 'chk_2',
    weekNumber: 2,
    plannedHours: 10,
    actualHours: 9.5,
    confidence: 4,
    wins: 'Implemented SSTable compaction benchmark harness.',
  },
  {
    id: 'chk_3',
    weekNumber: 3,
    plannedHours: 10,
    actualHours: 12,
    confidence: 5,
    wins: 'Finished multi-region quorum calculation table.',
  },
];

const INITIAL_ARTIFACTS: ProofArtifactItem[] = [
  {
    id: 'art_1',
    title: 'Raft Lease & Fencing Token RFC',
    artifactType: 'architecture_doc',
    verificationStatus: 'mentor_reviewed',
    impactSummary: 'Eliminates split-brain stale writes under asymmetric network partitions.',
  },
  {
    id: 'art_2',
    title: 'Go LSM Storage Engine Benchmark',
    artifactType: 'benchmark_report',
    verificationStatus: 'self_verified',
    impactSummary: 'Measured 3.1x write throughput improvement with batched WAL sync.',
  },
];

export function CareerRoadmapPlannerPage() {
  const [activeTab, setActiveTab] = useState<'timeline' | 'milestones' | 'simulator' | 'artifacts'>('timeline');
  const [trackTitle, setTrackTitle] = useState('Senior Backend -> Staff Distributed Systems (L6)');
  const [nodes, setNodes] = useState<MilestoneNodeItem[]>(INITIAL_NODES);
  const [checkins, setCheckins] = useState<WeeklyCheckinItem[]>(INITIAL_CHECKINS);
  const [artifacts, setArtifacts] = useState<ProofArtifactItem[]>(INITIAL_ARTIFACTS);
  const [targetWeeks] = useState(12);
  const [weeklyHoursCommit, setWeeklyHoursCommit] = useState(12);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newHours, setNewHours] = useState('8');

  const [checkinHours, setCheckinHours] = useState('11');
  const [checkinConf, setCheckinConf] = useState('4');
  const [checkinWin, setCheckinWin] = useState('');

  const [artTitle, setArtTitle] = useState('');
  const [artType, setArtType] = useState('github_repo');
  const [artImpact, setArtImpact] = useState('');

  const completedCodeSet = useMemo(
    () => new Set(nodes.filter((n) => n.status === 'completed').map((n) => n.nodeCode)),
    [nodes]
  );

  const metrics = useMemo(() => {
    const total = nodes.length;
    const completed = nodes.filter((n) => n.status === 'completed').length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const totalEst = nodes.reduce((s, n) => s + n.estimatedHours, 0);
    const totalLogged = nodes.reduce((s, n) => s + n.loggedHours, 0);
    const remainingHours = nodes
      .filter((n) => n.status !== 'completed')
      .reduce((s, n) => s + Math.max(0, n.estimatedHours - n.loggedHours), 0);

    const projectedWeeks = Number((remainingHours / Math.max(1, weeklyHoursCommit)).toFixed(1));
    const verifiedArtifacts = artifacts.filter(
      (a) => a.verificationStatus === 'mentor_reviewed' || a.verificationStatus === 'published'
    ).length;
    const readiness = Math.min(100, Math.round(completionPct * 0.65 + 15 + verifiedArtifacts * 6));

    return {
      total,
      completed,
      completionPct,
      totalEst,
      totalLogged,
      remainingHours,
      projectedWeeks,
      readiness,
    };
  }, [nodes, artifacts, weeklyHoursCommit]);

  const criticalPathCodes = useMemo(() => {
    const byCode = new Map<string, MilestoneNodeItem>();
    for (const n of nodes) byCode.set(n.nodeCode, n);
    const memo = new Map<string, { cost: number; path: string[] }>();

    const dfs = (code: string, visiting: Set<string>): { cost: number; path: string[] } => {
      if (memo.has(code)) return memo.get(code)!;
      const node = byCode.get(code);
      if (!node || visiting.has(code)) return { cost: 0, path: [] };
      visiting.add(code);
      let bestPre = { cost: 0, path: [] as string[] };
      for (const pre of node.prerequisites) {
        const res = dfs(pre, visiting);
        if (res.cost > bestPre.cost) bestPre = res;
      }
      visiting.delete(code);
      const out = { cost: bestPre.cost + node.estimatedHours, path: [...bestPre.path, code] };
      memo.set(code, out);
      return out;
    };

    let best = { cost: 0, path: [] as string[] };
    for (const n of nodes) {
      const candidate = dfs(n.nodeCode, new Set());
      if (candidate.cost > best.cost) best = candidate;
    }
    return best;
  }, [nodes]);

  const filteredNodes = useMemo(() => {
    if (categoryFilter === 'all') return nodes;
    return nodes.filter((n) => n.category === categoryFilter);
  }, [nodes, categoryFilter]);

  function toggleNodeCompleted(id: string) {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const nextStatus: NodeStatus = n.status === 'completed' ? 'in_progress' : 'completed';
        return {
          ...n,
          status: nextStatus,
          loggedHours: nextStatus === 'completed' ? Math.max(n.loggedHours, n.estimatedHours) : n.loggedHours,
        };
      })
    );
  }

  function logHoursOnNode(id: string, delta: number) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              status: n.status === 'pending' ? 'in_progress' : n.status,
              loggedHours: Number((n.loggedHours + delta).toFixed(1)),
            }
          : n
      )
    );
  }

  function handleAddMilestone(e: FormEvent) {
    e.preventDefault();
    if (!newCode.trim() || !newTitle.trim()) return;
    setNodes((prev) => [
      ...prev,
      {
        id: `n_${Date.now()}`,
        nodeCode: newCode.trim().toUpperCase(),
        title: newTitle.trim(),
        category: 'domain_deep_dive',
        weekNumber: Math.min(targetWeeks, prev.length + 2),
        estimatedHours: Math.max(1, Number(newHours) || 6),
        loggedHours: 0,
        prerequisites: [],
        deliverables: ['Documented technical artifact'],
        status: 'pending',
      },
    ]);
    setNewCode('');
    setNewTitle('');
  }

  function handleAddCheckin(e: FormEvent) {
    e.preventDefault();
    if (!checkinWin.trim()) return;
    setCheckins((prev) => [
      {
        id: `chk_${Date.now()}`,
        weekNumber: prev.length + 1,
        plannedHours: weeklyHoursCommit,
        actualHours: Math.max(0, Number(checkinHours) || 0),
        confidence: Math.min(5, Math.max(1, Number(checkinConf) || 4)),
        wins: checkinWin.trim(),
      },
      ...prev,
    ]);
    setCheckinWin('');
  }

  function handleAddArtifact(e: FormEvent) {
    e.preventDefault();
    if (!artTitle.trim()) return;
    setArtifacts((prev) => [
      {
        id: `art_${Date.now()}`,
        title: artTitle.trim(),
        artifactType: artType,
        verificationStatus: 'self_verified',
        impactSummary: artImpact.trim() || 'Added to career evidence portfolio.',
      },
      ...prev,
    ]);
    setArtTitle('');
    setArtImpact('');
  }

  function exportRoadmapMarkdown() {
    const md = [
      `# ${trackTitle}`,
      `Readiness: ${metrics.readiness}/100 | Completion: ${metrics.completionPct}% | Critical Path: ${criticalPathCodes.path.join(' -> ')} (${criticalPathCodes.cost}h)`,
      '',
      '## Milestones',
      ...nodes.map(
        (n) => `- [W${n.weekNumber}] ${n.nodeCode}: ${n.title} (${n.status}, ${n.loggedHours}/${n.estimatedHours}h)`
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'career-roadmap.md';
    link.click();
    URL.revokeObjectURL(url);
  }

  const simulationCurves = [6, 10, 14, 18, 24].map((hrs) => ({
    hrs,
    weeks: Number((metrics.remainingHours / hrs).toFixed(1)),
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Career Roadmap & Critical-Path Planner</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Prerequisite-aware learning DAG, weekly execution velocity, what-if pacing simulator, and proof artifacts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value={trackTitle}
            onChange={(e) => setTrackTitle(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            <option value="Senior Backend -> Staff Distributed Systems (L6)">
              Senior Backend → Staff Systems (L6)
            </option>
            <option value="Full-Stack -> Senior AI Product Engineer (L5)">
              Full-Stack → AI Product Engineer (L5)
            </option>
          </select>
          <Button variant="secondary" leftIcon={<Download size={14} />} onClick={exportRoadmapMarkdown}>
            Export Roadmap MD
          </Button>
        </div>
      </div>

      <div className="jt-grid-stats">
        <StatCard label="Track Readiness" value={`${metrics.readiness}%`} delta={`${metrics.completed}/${metrics.total} milestones done`} icon={<Rocket size={18} />} />
        <StatCard label="Hours Logged" value={`${metrics.totalLogged}h`} delta={`${metrics.remainingHours}h remaining of ${metrics.totalEst}h`} icon={<Clock size={18} />} />
        <StatCard label="Critical Path" value={`${criticalPathCodes.cost}h`} delta={criticalPathCodes.path.join(' → ')} icon={<GitBranch size={18} />} />
        <StatCard label="Projected Finish" value={`${metrics.projectedWeeks} wks`} delta={`At ${weeklyHoursCommit}h/wk commitment`} icon={<Calendar size={18} />} />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['timeline', 'Critical Path & Gantt'],
            ['milestones', 'Milestone DAG Board'],
            ['simulator', 'Velocity & What-If Simulator'],
            ['artifacts', 'Proof-of-Work Artifacts'],
          ] as const
        ).map(([tab, label]) => (
          <Button
            key={tab}
            size="sm"
            variant={activeTab === tab ? 'primary' : 'secondary'}
            onClick={() => setActiveTab(tab)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'timeline' && (
        <Card>
          <CardHeader
            title="12-Week Critical-Path Execution Gantt"
            subtitle={`Highlighted critical path (${criticalPathCodes.path.join(' → ')}) determines minimum completion horizon`}
          />
          <CardBody>
            <svg viewBox="0 0 680 260" style={{ width: '100%', height: 260 }}>
              {[1, 3, 5, 7, 9, 11].map((wk) => {
                const x = 180 + ((wk - 1) / targetWeeks) * 470;
                return (
                  <g key={wk}>
                    <line x1={x} y1={18} x2={x} y2={235} stroke="#e2e8f0" strokeDasharray="3 3" />
                    <text x={x} y={250} fontSize="11" fill="#64748b">
                      W{wk}
                    </text>
                  </g>
                );
              })}
              {nodes.map((node, idx) => {
                const y = 26 + idx * 34;
                const x = 180 + ((node.weekNumber - 1) / targetWeeks) * 470;
                const width = Math.max(46, (node.estimatedHours / 22) * 110);
                const onCritical = criticalPathCodes.path.includes(node.nodeCode);
                const fill =
                  node.status === 'completed'
                    ? '#16a34a'
                    : onCritical
                      ? '#4f46e5'
                      : '#64748b';
                return (
                  <g key={node.id}>
                    <text x={8} y={y + 15} fontSize="11.5" fontWeight="600" fill="#1e293b">
                      {node.nodeCode} · {node.title.slice(0, 20)}
                    </text>
                    <rect x={x} y={y} width={width} height={22} rx={6} fill={fill} opacity={0.9} />
                    <text x={x + 8} y={y + 15} fontSize="10.5" fill="#ffffff" fontWeight="600">
                      {node.loggedHours}/{node.estimatedHours}h {onCritical ? '★' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardBody>
        </Card>
      )}

      {activeTab === 'milestones' && (
        <Card>
          <CardHeader
            title="Prerequisite-Aware Milestone Board"
            subtitle="Complete prerequisites to unblock downstream capstones and log focused study hours"
            actions={
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
              >
                <option value="all">All Categories</option>
                <option value="foundations">Foundations</option>
                <option value="domain_deep_dive">Domain Deep Dive</option>
                <option value="system_design">System Design</option>
                <option value="capstone_project">Capstone Project</option>
                <option value="interview_prep">Interview Prep</option>
              </select>
            }
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              {filteredNodes.map((n) => {
                const unmetPrereqs = n.prerequisites.filter((p) => !completedCodeSet.has(p));
                const isBlocked = unmetPrereqs.length > 0 && n.status !== 'completed';
                return (
                  <div
                    key={n.id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <Badge tone="info">{n.nodeCode}</Badge>
                        <strong>{n.title}</strong>
                        <Badge tone="neutral">Week {n.weekNumber}</Badge>
                        {isBlocked && (
                          <Badge tone="warning">Needs: {unmetPrereqs.join(', ')}</Badge>
                        )}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                        {n.loggedHours}/{n.estimatedHours}h · Deliverables: {n.deliverables.join(' · ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <StatusPill status={n.status} />
                      <Button size="sm" variant="secondary" onClick={() => logHoursOnNode(n.id, 2)}>
                        +2h
                      </Button>
                      <Button
                        size="sm"
                        variant={n.status === 'completed' ? 'ghost' : 'primary'}
                        onClick={() => toggleNodeCompleted(n.id)}
                      >
                        {n.status === 'completed' ? 'Reopen' : 'Complete'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddMilestone} style={{ display: 'flex', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12, flexWrap: 'wrap' }}>
              <input
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Code (e.g. SYS-07)"
                style={{ width: 120, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Milestone title"
                style={{ flex: 1, minWidth: 200, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <input
                type="number"
                value={newHours}
                onChange={(e) => setNewHours(e.target.value)}
                style={{ width: 80, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                Add Milestone
              </Button>
            </form>
          </CardBody>
        </Card>
      )}

      {activeTab === 'simulator' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title="What-If Study Velocity Simulator"
              subtitle="Explore how weekly commitment changes target completion horizon"
              actions={<Sliders size={18} />}
            />
            <CardBody>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 14 }}>
                Weekly Study Hours Commitment: <strong>{weeklyHoursCommit} hrs/week</strong>
                <input
                  type="range"
                  min={4}
                  max={30}
                  value={weeklyHoursCommit}
                  onChange={(e) => setWeeklyHoursCommit(Number(e.target.value))}
                  style={{ width: '100%', marginTop: 6 }}
                />
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {simulationCurves.map((pt) => (
                  <div key={pt.hrs} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                    <span style={{ width: 76 }}>{pt.hrs}h/wk</span>
                    <div style={{ flex: 1, height: 10, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, (pt.weeks / 16) * 100)}%`,
                          height: '100%',
                          background: pt.weeks <= targetWeeks ? '#16a34a' : '#f59e0b',
                        }}
                      />
                    </div>
                    <strong>{pt.weeks} wks</strong>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Weekly Execution Check-Ins"
              subtitle="Track planned vs actual hours and confidence momentum"
              actions={<TrendingUp size={18} />}
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {checkins.map((c) => (
                  <div key={c.id} style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <strong>Week {c.weekNumber}</strong>
                      <span>
                        {c.actualHours}h / {c.plannedHours}h · Confidence {c.confidence}/5
                      </span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-muted)' }}>{c.wins}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddCheckin} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="number"
                    value={checkinHours}
                    onChange={(e) => setCheckinHours(e.target.value)}
                    placeholder="Actual hrs"
                    style={{ width: 100, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <select
                    value={checkinConf}
                    onChange={(e) => setCheckinConf(e.target.value)}
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="5">Confidence 5/5</option>
                    <option value="4">Confidence 4/5</option>
                    <option value="3">Confidence 3/5</option>
                    <option value="2">Confidence 2/5</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={checkinWin}
                    onChange={(e) => setCheckinWin(e.target.value)}
                    placeholder="Key win or milestone reached this week..."
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <Button type="submit" size="sm">Log Check-in</Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'artifacts' && (
        <Card>
          <CardHeader
            title="Verified Proof-of-Work Artifacts"
            subtitle="Architecture RFCs, benchmarks, and repos that boost target-role readiness"
            actions={<Award size={18} />}
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
              {artifacts.map((art) => (
                <div key={art.id} style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{art.title}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{art.impactSummary}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <Badge tone="neutral">{art.artifactType.replace(/_/g, ' ')}</Badge>
                    <Badge tone={art.verificationStatus === 'mentor_reviewed' ? 'success' : 'info'}>
                      {art.verificationStatus.replace(/_/g, ' ')}
                    </Badge>
                    {art.verificationStatus !== 'mentor_reviewed' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setArtifacts((prev) =>
                            prev.map((a) =>
                              a.id === art.id ? { ...a, verificationStatus: 'mentor_reviewed' } : a
                            )
                          )
                        }
                      >
                        <CheckCircle2 size={14} /> Verify
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddArtifact} style={{ display: 'flex', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12, flexWrap: 'wrap' }}>
              <input
                value={artTitle}
                onChange={(e) => setArtTitle(e.target.value)}
                placeholder="Artifact title"
                style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <select
                value={artType}
                onChange={(e) => setArtType(e.target.value)}
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              >
                <option value="github_repo">GitHub Repo</option>
                <option value="architecture_doc">Architecture RFC</option>
                <option value="benchmark_report">Benchmark Report</option>
                <option value="live_demo">Live Demo</option>
              </select>
              <input
                value={artImpact}
                onChange={(e) => setArtImpact(e.target.value)}
                placeholder="Measurable impact summary"
                style={{ flex: 1, minWidth: 200, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                Attach Proof
              </Button>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
