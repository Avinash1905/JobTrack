import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Compass,
  Download,
  Flame,
  Layers,
  Plus,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type ProgressTabId = 'trajectory' | 'competencies' | 'milestones' | 'activity_checkins';

interface CompetencyItem {
  key: string;
  label: string;
  category: string;
  current: number;
  target: number;
  weight: number;
}

interface MilestoneItem {
  id: string;
  title: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'not_started' | 'in_progress' | 'blocked' | 'completed';
  progressPct: number;
  xpReward: number;
  estimatedHours: number;
  dueDate: string;
}

interface ActivityLogItem {
  id: string;
  type: string;
  title: string;
  minutes: number;
  awardedXp: number;
  date: string;
}

interface CheckinItem {
  id: string;
  mentor: string;
  confidence: number;
  wins: string;
  nextFocus: string;
  date: string;
}

const INITIAL_COMPETENCIES: CompetencyItem[] = [
  { key: 'sys_arch', label: 'System Design & Distributed Scalability', category: 'system_architecture', current: 74, target: 90, weight: 1.5 },
  { key: 'tech_depth', label: 'Core Language & Algorithm Depth', category: 'technical_depth', current: 81, target: 88, weight: 1.4 },
  { key: 'exec_del', label: 'Production Reliability & Delivery', category: 'execution_delivery', current: 84, target: 88, weight: 1.2 },
  { key: 'lead_inf', label: 'Cross-Team Influence & RFCs', category: 'leadership_influence', current: 66, target: 85, weight: 1.3 },
  { key: 'comm', label: 'Executive & Behavioral Storytelling', category: 'communication', current: 78, target: 86, weight: 1.1 },
  { key: 'domain', label: 'Product & FinTech Domain Craft', category: 'domain_craft', current: 70, target: 82, weight: 1.0 },
];

const INITIAL_MILESTONES: MilestoneItem[] = [
  {
    id: 'mil_01',
    title: 'Publish 3 Staff-Level System Design Case Studies',
    category: 'portfolio_project',
    priority: 'critical',
    status: 'in_progress',
    progressPct: 67,
    xpReward: 400,
    estimatedHours: 18,
    dueDate: '2026-12-20',
  },
  {
    id: 'mil_02',
    title: 'Complete 6 Peer Mock Architecture Loops',
    category: 'interview_prep',
    priority: 'high',
    status: 'in_progress',
    progressPct: 50,
    xpReward: 300,
    estimatedHours: 12,
    dueDate: '2026-12-28',
  },
  {
    id: 'mil_03',
    title: 'Calibrate 12 STAR Stories for L6 Leadership Rubric',
    category: 'interview_prep',
    priority: 'high',
    status: 'completed',
    progressPct: 100,
    xpReward: 250,
    estimatedHours: 8,
    dueDate: '2026-12-01',
  },
  {
    id: 'mil_04',
    title: 'Benchmark Staff Comp Bands Across 10 Target Orgs',
    category: 'compensation_prep',
    priority: 'medium',
    status: 'not_started',
    progressPct: 15,
    xpReward: 150,
    estimatedHours: 5,
    dueDate: '2027-01-05',
  },
];

const INITIAL_ACTIVITIES: ActivityLogItem[] = [
  { id: 'act_1', type: 'system_design_drill', title: 'Multi-region rate limiter & quota store', minutes: 75, awardedXp: 162, date: '2026-12-07' },
  { id: 'act_2', type: 'mock_interview', title: 'Staff behavioral + incident leadership mock', minutes: 60, awardedXp: 141, date: '2026-12-06' },
  { id: 'act_3', type: 'coding_practice', title: 'Concurrency & lock-free queue drills', minutes: 50, awardedXp: 88, date: '2026-12-05' },
  { id: 'act_4', type: 'portfolio_build', title: 'Write RFC: event-sourced billing ledger', minutes: 90, awardedXp: 174, date: '2026-12-04' },
];

const INITIAL_CHECKINS: CheckinItem[] = [
  {
    id: 'chk_1',
    mentor: 'Staff Mentor (Maya R.)',
    confidence: 4,
    wins: 'Crisper trade-off framing on multi-region consistency vs latency.',
    nextFocus: 'Tighten 45-minute pacing on back-of-envelope capacity estimation.',
    date: '2026-12-04',
  },
];

const TRAJECTORY_HISTORY = [
  { week: 'W44', readiness: 58 },
  { week: 'W45', readiness: 62 },
  { week: 'W46', readiness: 66 },
  { week: 'W47', readiness: 71 },
  { week: 'W48', readiness: 76 },
  { week: 'W49', readiness: 81 },
];

export function CareerProgressTrackerPage() {
  const [activeTab, setActiveTab] = useState<ProgressTabId>('trajectory');
  const [targetRole, setTargetRole] = useState('Staff Platform Engineer (L6)');
  const [weeklyBudgetHours, setWeeklyBudgetHours] = useState(10);
  const [competencies, setCompetencies] = useState<CompetencyItem[]>(INITIAL_COMPETENCIES);
  const [milestones, setMilestones] = useState<MilestoneItem[]>(INITIAL_MILESTONES);
  const [activities, setActivities] = useState<ActivityLogItem[]>(INITIAL_ACTIVITIES);
  const [checkins, setCheckins] = useState<CheckinItem[]>(INITIAL_CHECKINS);

  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestonePriority, setNewMilestonePriority] = useState<MilestoneItem['priority']>('high');
  const [newActType, setNewActType] = useState('system_design_drill');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActMinutes, setNewActMinutes] = useState(60);

  const [newCheckinWins, setNewCheckinWins] = useState('');
  const [newCheckinFocus, setNewCheckinFocus] = useState('');
  const [newCheckinConf, setNewCheckinConf] = useState(4);

  const metrics = useMemo(() => {
    let compW = 0;
    let compTot = 0;
    for (const c of competencies) {
      const ratio = c.target > 0 ? Math.min(1, c.current / c.target) : 1;
      compW += ratio * 100 * c.weight;
      compTot += c.weight;
    }
    const compScore = compTot > 0 ? Number((compW / compTot).toFixed(1)) : 50;

    const pWeight: Record<string, number> = { low: 1, medium: 1.5, high: 2.2, critical: 3 };
    let milW = 0;
    let milTot = 0;
    for (const m of milestones) {
      const w = pWeight[m.priority] ?? 1.5;
      milW += m.progressPct * w;
      milTot += w;
    }
    const milScore = milTot > 0 ? Number((milW / milTot).toFixed(1)) : 0;

    const totalMinutes = activities.reduce((s, a) => s + a.minutes, 0);
    const velScore = Number(Math.min(100, (totalMinutes / Math.max(60, weeklyBudgetHours * 60)) * 100).toFixed(1));
    const readiness = Number((compScore * 0.5 + milScore * 0.3 + velScore * 0.2).toFixed(1));

    const totalXp = activities.reduce((s, a) => s + a.awardedXp, 0) + milestones.filter((m) => m.status === 'completed').reduce((s, m) => s + m.xpReward, 0);
    const level = Math.floor(Math.sqrt(totalXp / 120)) + 1;
    const gaps = [...competencies]
      .map((c) => ({ ...c, gap: Math.max(0, c.target - c.current), impact: Math.max(0, c.target - c.current) * c.weight }))
      .sort((a, b) => b.impact - a.impact);

    return { compScore, milScore, velScore, readiness, totalXp, level, totalMinutes, gaps };
  }, [competencies, milestones, activities, weeklyBudgetHours]);

  function handleAddMilestone(e: FormEvent) {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;
    setMilestones((prev) => [
      {
        id: `mil_${Date.now()}`,
        title: newMilestoneTitle.trim(),
        category: 'portfolio_project',
        priority: newMilestonePriority,
        status: 'not_started',
        progressPct: 0,
        xpReward: 200,
        estimatedHours: 10,
        dueDate: '2027-01-15',
      },
      ...prev,
    ]);
    setNewMilestoneTitle('');
  }

  function handleAdvanceMilestone(id: string) {
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const nextPct = Math.min(100, m.progressPct + 25);
        return {
          ...m,
          progressPct: nextPct,
          status: nextPct >= 100 ? 'completed' : 'in_progress',
        };
      })
    );
  }

  function handleLogActivity(e: FormEvent) {
    e.preventDefault();
    if (!newActTitle.trim()) return;
    const xp = Math.round((newActMinutes / 60) * 110 * 1.12);
    setActivities((prev) => [
      {
        id: `act_${Date.now()}`,
        type: newActType,
        title: newActTitle.trim(),
        minutes: newActMinutes,
        awardedXp: xp,
        date: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setNewActTitle('');
  }

  function handleAddCheckin(e: FormEvent) {
    e.preventDefault();
    if (!newCheckinWins.trim() || !newCheckinFocus.trim()) return;
    setCheckins((prev) => [
      {
        id: `chk_${Date.now()}`,
        mentor: 'Self-Reflection',
        confidence: newCheckinConf,
        wins: newCheckinWins.trim(),
        nextFocus: newCheckinFocus.trim(),
        date: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setNewCheckinWins('');
    setNewCheckinFocus('');
  }

  function handleExportMarkdown() {
    const md = [
      `# Career Progress Tracker — ${targetRole}`,
      `Readiness: ${metrics.readiness}% | XP Level: ${metrics.level} (${metrics.totalXp} XP)`,
      '',
      '## Competency Gaps',
      ...metrics.gaps.map((g) => `- ${g.label}: ${g.current}/${g.target} (-${g.gap})`),
      '',
      '## Milestones',
      ...milestones.map((m) => `- [${m.status === 'completed' ? 'x' : ' '}] ${m.title} (${m.progressPct}%)`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'career-progress-report.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  const milestoneColumns: TableColumn<MilestoneItem>[] = [
    {
      key: 'title',
      header: 'Milestone',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>{row.title}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Due {row.dueDate} · {row.estimatedHours}h est · +{row.xpReward} XP
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => (
        <Badge tone={row.priority === 'critical' ? 'danger' : row.priority === 'high' ? 'warning' : 'neutral'}>
          {row.priority}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusPill status={row.status} />,
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (row) => (
        <div style={{ minWidth: 110 }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 3 }}>{row.progressPct}%</div>
          <div style={{ height: 6, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ width: `${row.progressPct}%`, height: '100%', background: row.status === 'completed' ? '#047857' : '#4338CA' }} />
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) =>
        row.status !== 'completed' ? (
          <Button size="sm" variant="secondary" onClick={() => handleAdvanceMilestone(row.id)}>
            +25%
          </Button>
        ) : (
          <Badge tone="success">Done</Badge>
        ),
    },
  ];

  const chartPoints = useMemo(() => {
    const series = [...TRAJECTORY_HISTORY, { week: 'Now', readiness: metrics.readiness }];
    return series.map((pt, idx) => {
      const x = 40 + idx * 75;
      const y = 170 - (pt.readiness / 100) * 140;
      return { ...pt, x, y };
    });
  }, [metrics.readiness]);

  return (
    <div style={{ display: 'grid', gap: 20, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Career Progress & Readiness Tracker</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Track level competency gaps, critical-path milestones, weekly XP velocity, and readiness trajectory toward {targetRole}.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" leftIcon={<Download size={15} />} onClick={handleExportMarkdown}>
            Export Markdown
          </Button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard
          label="Overall Role Readiness"
          value={`${metrics.readiness}%`}
          delta={`Competency ${metrics.compScore}% · Milestones ${metrics.milScore}%`}
          icon={<Target size={18} />}
        />
        <StatCard
          label="XP Level & Momentum"
          value={`Lv. ${metrics.level}`}
          delta={`${metrics.totalXp} XP · ${activities.length} logged sessions`}
          icon={<Trophy size={18} />}
        />
        <StatCard
          label="Weekly Focus Velocity"
          value={`${(metrics.totalMinutes / 60).toFixed(1)}h`}
          delta={`Target ${weeklyBudgetHours}h/wk (${metrics.velScore}%)`}
          icon={<Flame size={18} />}
        />
        <StatCard
          label="Milestones Completed"
          value={`${milestones.filter((m) => m.status === 'completed').length} / ${milestones.length}`}
          delta={`Top gap: ${metrics.gaps[0]?.label.slice(0, 22) ?? 'None'}...`}
          icon={<CheckSquare size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
        {[
          { id: 'trajectory', label: 'Readiness Trajectory', icon: <TrendingUp size={14} /> },
          { id: 'competencies', label: 'Competency Matrix', icon: <Layers size={14} /> },
          { id: 'milestones', label: 'Milestones Board', icon: <Compass size={14} /> },
          { id: 'activity_checkins', label: 'Activity & Check-ins', icon: <Flame size={14} /> },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            leftIcon={tab.icon}
            onClick={() => setActiveTab(tab.id as ProgressTabId)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'trajectory' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Readiness Trajectory Curve" subtitle="Weekly composite readiness progression toward target role threshold (88%)" />
            <CardBody>
              <svg width="100%" viewBox="0 0 540 200" aria-label="Career readiness trajectory chart">
                <line x1="35" y1="30" x2="520" y2="30" stroke="#e2e8f0" strokeDasharray="4 4" />
                <line x1="35" y1="80" x2="520" y2="80" stroke="#e2e8f0" strokeDasharray="4 4" />
                <line x1="35" y1="130" x2="520" y2="130" stroke="#e2e8f0" strokeDasharray="4 4" />
                <line x1="35" y1="170" x2="520" y2="170" stroke="#cbd5e1" />
                <line x1="35" y1="47" x2="520" y2="47" stroke="#10b981" strokeDasharray="6 3" />
                <text x="450" y="42" fontSize="10.5" fill="#047857" fontWeight="600">
                  Target 88%
                </text>
                <polyline
                  fill="none"
                  stroke="#4338CA"
                  strokeWidth="3"
                  points={chartPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                />
                {chartPoints.map((pt) => (
                  <g key={pt.week}>
                    <circle cx={pt.x} cy={pt.y} r="5" fill="#4338CA" stroke="#fff" strokeWidth="2" />
                    <text x={pt.x} y={pt.y - 10} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1e293b">
                      {pt.readiness}%
                    </text>
                    <text x={pt.x} y="188" textAnchor="middle" fontSize="11" fill="#64748b">
                      {pt.week}
                    </text>
                  </g>
                ))}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Track Target & Next Best Actions" subtitle="Prioritized gap-closing recommendations based on weighted impact" />
            <CardBody>
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Target Role</span>
                    <input
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Hours / Wk</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={weeklyBudgetHours}
                      onChange={(e) => setWeeklyBudgetHours(Math.max(1, Number(e.target.value) || 8))}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    />
                  </label>
                </div>

                <div style={{ fontWeight: 600, fontSize: 13 }}>Top Gap Priorities</div>
                {metrics.gaps.slice(0, 3).map((g) => (
                  <div
                    key={g.key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 8,
                      background: '#F8FAFC',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{g.label}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        Current {g.current} / Target {g.target} (Weight {g.weight}x)
                      </div>
                    </div>
                    <Badge tone={g.gap >= 15 ? 'danger' : 'warning'}>-{g.gap} pts</Badge>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'competencies' && (
        <Card>
          <CardHeader title="Interactive Competency Gap Matrix" subtitle="Adjust current self-assessment scores to simulate readiness impact" />
          <CardBody>
            <div style={{ display: 'grid', gap: 14 }}>
              {competencies.map((comp) => {
                const gap = Math.max(0, comp.target - comp.current);
                return (
                  <div key={comp.key} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{comp.label}</span>
                        <span style={{ marginLeft: 8, fontSize: 12, color: '#64748b' }}>({comp.category})</span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <Badge tone="neutral">Weight {comp.weight}x</Badge>
                        <Badge tone={gap === 0 ? 'success' : gap > 12 ? 'danger' : 'warning'}>
                          {comp.current} / {comp.target}
                        </Badge>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={comp.current}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCompetencies((prev) =>
                          prev.map((row) => (row.key === comp.key ? { ...row, current: val } : row))
                        );
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'milestones' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Add Career Milestone" subtitle="Create weighted deliverables tied to your promotion or job search goal" />
            <CardBody>
              <form onSubmit={handleAddMilestone} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  placeholder="Milestone title (e.g. Ship distributed tracing RFC)"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  style={{ flex: 1, minWidth: 240, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <select
                  value={newMilestonePriority}
                  onChange={(e) => setNewMilestonePriority(e.target.value as MilestoneItem['priority'])}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="critical">Critical Path</option>
                </select>
                <Button type="submit" leftIcon={<Plus size={14} />}>
                  Add Milestone
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Milestones & Critical Path" subtitle="Advance milestone progress to earn XP and lift role readiness" />
            <CardBody>
              <DataTable columns={milestoneColumns} rows={milestones} rowKey={(r) => r.id} />
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'activity_checkins' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Log Prep Activity" subtitle="Earn streak-multiplied XP for drills, mocks, and portfolio builds" />
            <CardBody>
              <form onSubmit={handleLogActivity} style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
                  <select
                    value={newActType}
                    onChange={(e) => setNewActType(e.target.value)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="system_design_drill">System Design Drill</option>
                    <option value="mock_interview">Mock Interview</option>
                    <option value="coding_practice">Coding Practice</option>
                    <option value="portfolio_build">Portfolio Build</option>
                    <option value="mentorship_session">Mentorship Session</option>
                  </select>
                  <input
                    type="number"
                    min={10}
                    max={480}
                    value={newActMinutes}
                    onChange={(e) => setNewActMinutes(Number(e.target.value) || 45)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    placeholder="Session summary..."
                    value={newActTitle}
                    onChange={(e) => setNewActTitle(e.target.value)}
                    style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <Button type="submit" size="sm">
                    Log XP
                  </Button>
                </div>
              </form>

              <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
                {activities.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{a.title}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {a.date} · {a.minutes} mins · {a.type.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <Badge tone="success">+{a.awardedXp} XP</Badge>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Mentor & Sprint Check-ins" subtitle="Capture qualitative coaching feedback and next-sprint focus" />
            <CardBody>
              <form onSubmit={handleAddCheckin} style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
                <input
                  placeholder="Key wins this sprint..."
                  value={newCheckinWins}
                  onChange={(e) => setNewCheckinWins(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <input
                  placeholder="Next sprint focus area..."
                  value={newCheckinFocus}
                  onChange={(e) => setNewCheckinFocus(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: 12.5 }}>
                    Confidence (1-5):{' '}
                    <select
                      value={newCheckinConf}
                      onChange={(e) => setNewCheckinConf(Number(e.target.value))}
                      style={{ padding: 4, borderRadius: 4, border: '1px solid #cbd5e1' }}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button type="submit" size="sm">
                    Save Check-in
                  </Button>
                </div>
              </form>

              <div style={{ display: 'grid', gap: 10 }}>
                {checkins.map((c) => (
                  <div key={c.id} style={{ padding: 12, borderRadius: 8, background: '#F8FAFC', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700 }}>
                      <span>{c.mentor}</span>
                      <span>
                        {c.date} · Confidence {c.confidence}/5
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 6 }}>
                      <strong>Wins:</strong> {c.wins}
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 4 }}>
                      <strong>Next Focus:</strong> {c.nextFocus}
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

export default CareerProgressTrackerPage;
