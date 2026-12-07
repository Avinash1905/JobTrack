import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Download,
  Flame,
  Plus,
  RefreshCw,
  Target,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type SkillCategory =
  | 'language'
  | 'framework'
  | 'database'
  | 'cloud'
  | 'architecture'
  | 'ai_ml';

interface TrackedSkillItem {
  id: string;
  skillName: string;
  category: SkillCategory;
  currentLevel: number;
  targetLevel: number;
  yearsExperience: number;
  halfLifeDays: number;
  daysSincePractice: number;
  marketDemand: number;
  evidenceCount: number;
}

interface EvidenceEntry {
  id: string;
  skillName: string;
  evidenceType: string;
  title: string;
  impactMetric: string;
  verification: 'self' | 'mentor' | 'certified';
}

const ROLE_BENCHMARKS: Record<string, Array<{ skill: string; reqLevel: number; weight: number }>> = {
  'Staff Distributed Systems Engineer': [
    { skill: 'System Design', reqLevel: 5, weight: 0.25 },
    { skill: 'Go', reqLevel: 4, weight: 0.18 },
    { skill: 'PostgreSQL', reqLevel: 4, weight: 0.16 },
    { skill: 'Kafka', reqLevel: 4, weight: 0.15 },
    { skill: 'Kubernetes', reqLevel: 4, weight: 0.14 },
    { skill: 'TypeScript', reqLevel: 4, weight: 0.12 },
  ],
  'Senior AI Product Engineer': [
    { skill: 'Python', reqLevel: 4, weight: 0.24 },
    { skill: 'TypeScript', reqLevel: 4, weight: 0.22 },
    { skill: 'React', reqLevel: 4, weight: 0.18 },
    { skill: 'LLM Evaluation', reqLevel: 4, weight: 0.20 },
    { skill: 'PostgreSQL', reqLevel: 3, weight: 0.16 },
  ],
};

const INITIAL_SKILLS: TrackedSkillItem[] = [
  {
    id: 'sk_1',
    skillName: 'TypeScript',
    category: 'language',
    currentLevel: 5,
    targetLevel: 5,
    yearsExperience: 5,
    halfLifeDays: 60,
    daysSincePractice: 2,
    marketDemand: 94,
    evidenceCount: 3,
  },
  {
    id: 'sk_2',
    skillName: 'System Design',
    category: 'architecture',
    currentLevel: 4,
    targetLevel: 5,
    yearsExperience: 4,
    halfLifeDays: 40,
    daysSincePractice: 18,
    marketDemand: 95,
    evidenceCount: 2,
  },
  {
    id: 'sk_3',
    skillName: 'PostgreSQL',
    category: 'database',
    currentLevel: 4,
    targetLevel: 4,
    yearsExperience: 4,
    halfLifeDays: 50,
    daysSincePractice: 9,
    marketDemand: 92,
    evidenceCount: 2,
  },
  {
    id: 'sk_4',
    skillName: 'Go',
    category: 'language',
    currentLevel: 3,
    targetLevel: 4,
    yearsExperience: 2,
    halfLifeDays: 45,
    daysSincePractice: 29,
    marketDemand: 86,
    evidenceCount: 1,
  },
  {
    id: 'sk_5',
    skillName: 'Kubernetes',
    category: 'cloud',
    currentLevel: 3,
    targetLevel: 4,
    yearsExperience: 2,
    halfLifeDays: 35,
    daysSincePractice: 34,
    marketDemand: 90,
    evidenceCount: 1,
  },
  {
    id: 'sk_6',
    skillName: 'Kafka',
    category: 'architecture',
    currentLevel: 2,
    targetLevel: 4,
    yearsExperience: 1,
    halfLifeDays: 35,
    daysSincePractice: 42,
    marketDemand: 85,
    evidenceCount: 0,
  },
  {
    id: 'sk_7',
    skillName: 'Python',
    category: 'language',
    currentLevel: 4,
    targetLevel: 4,
    yearsExperience: 3.5,
    halfLifeDays: 55,
    daysSincePractice: 7,
    marketDemand: 96,
    evidenceCount: 2,
  },
  {
    id: 'sk_8',
    skillName: 'LLM Evaluation',
    category: 'ai_ml',
    currentLevel: 3,
    targetLevel: 4,
    yearsExperience: 1,
    halfLifeDays: 28,
    daysSincePractice: 22,
    marketDemand: 92,
    evidenceCount: 1,
  },
];

const INITIAL_EVIDENCE: EvidenceEntry[] = [
  {
    id: 'ev_1',
    skillName: 'TypeScript',
    evidenceType: 'production_project',
    title: 'Multi-tenant RBAC & OpenAPI Engine',
    impactMetric: 'Zero type regressions across 45 endpoints',
    verification: 'mentor',
  },
  {
    id: 'ev_2',
    skillName: 'System Design',
    evidenceType: 'benchmark',
    title: 'Multi-Region Failover & Raft Lease RFC',
    impactMetric: 'p99 failover recovery under 420ms',
    verification: 'mentor',
  },
];

function calcRetention(daysSince: number, halfLife: number, evidenceCount: number): number {
  const effectiveHalfLife = halfLife * (1 + Math.min(0.6, evidenceCount * 0.12));
  const val = Math.pow(0.5, daysSince / Math.max(7, effectiveHalfLife));
  return Number((Math.max(0.15, Math.min(1, val)) * 100).toFixed(1));
}

export function SkillsTrackingMatrixPage() {
  const [activeTab, setActiveTab] = useState<'matrix' | 'role_gap' | 'practice' | 'evidence' | 'decay_lab'>('matrix');
  const [skills, setSkills] = useState<TrackedSkillItem[]>(INITIAL_SKILLS);
  const [evidence, setEvidence] = useState<EvidenceEntry[]>(INITIAL_EVIDENCE);
  const [targetRole, setTargetRole] = useState('Staff Distributed Systems Engineer');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [selectedSkillId, setSelectedSkillId] = useState<string>('sk_2');
  const [weeklyBudgetMins, setWeeklyBudgetMins] = useState(360);

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState<SkillCategory>('cloud');
  const [newSkillLevel, setNewSkillLevel] = useState('3');
  const [newSkillTarget, setNewSkillTarget] = useState('4');

  const [evSkill, setEvSkill] = useState('TypeScript');
  const [evTitle, setEvTitle] = useState('');
  const [evMetric, setEvMetric] = useState('');

  const enrichedSkills = useMemo(() => {
    return skills.map((s) => {
      const retentionPct = calcRetention(s.daysSincePractice, s.halfLifeDays, s.evidenceCount);
      const effectiveLevel = Number((s.currentLevel * (0.55 + 0.45 * (retentionPct / 100))).toFixed(2));
      const urgency = Number(
        Math.min(100, (100 - retentionPct) * 0.7 + s.marketDemand * 0.25).toFixed(1)
      );
      return { ...s, retentionPct, effectiveLevel, urgency };
    });
  }, [skills]);

  const filteredSkills = useMemo(() => {
    if (catFilter === 'all') return enrichedSkills;
    return enrichedSkills.filter((s) => s.category === catFilter);
  }, [enrichedSkills, catFilter]);

  const roleGapAnalysis = useMemo(() => {
    const reqs = ROLE_BENCHMARKS[targetRole] ?? ROLE_BENCHMARKS['Staff Distributed Systems Engineer']!;
    const byLower = new Map<string, (typeof enrichedSkills)[number]>();
    for (const s of enrichedSkills) byLower.set(s.skillName.toLowerCase(), s);

    let weightedReadiness = 0;
    const rows = reqs.map((req) => {
      const found = byLower.get(req.skill.toLowerCase());
      const effective = found ? found.effectiveLevel : 0;
      const retention = found ? found.retentionPct : 0;
      const attainment = Math.min(1, effective / req.reqLevel);
      weightedReadiness += attainment * req.weight * 100;
      const gap = Number(Math.max(0, req.reqLevel - effective).toFixed(2));
      return {
        skill: req.skill,
        reqLevel: req.reqLevel,
        currentLevel: found ? found.currentLevel : 0,
        effectiveLevel: effective,
        retentionPct: retention,
        gap,
        hoursToClose: Math.round(gap * 18),
      };
    });

    return {
      readinessPct: Number(weightedReadiness.toFixed(1)),
      totalHoursToClose: rows.reduce((s, r) => s + r.hoursToClose, 0),
      rows,
    };
  }, [enrichedSkills, targetRole]);

  const spacedRepQueue = useMemo(
    () => [...enrichedSkills].sort((a, b) => b.urgency - a.urgency),
    [enrichedSkills]
  );

  const avgRetention = useMemo(() => {
    if (enrichedSkills.length === 0) return 0;
    return Number(
      (enrichedSkills.reduce((s, x) => s + x.retentionPct, 0) / enrichedSkills.length).toFixed(1)
    );
  }, [enrichedSkills]);

  function logPracticeRefresh(skillId: string) {
    setSkills((prev) =>
      prev.map((s) => (s.id === skillId ? { ...s, daysSincePractice: 0 } : s))
    );
  }

  function handleAddSkill(e: FormEvent) {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    setSkills((prev) => [
      {
        id: `sk_${Date.now()}`,
        skillName: newSkillName.trim(),
        category: newSkillCat,
        currentLevel: Number(newSkillLevel) || 3,
        targetLevel: Number(newSkillTarget) || 4,
        yearsExperience: 1,
        halfLifeDays: 45,
        daysSincePractice: 0,
        marketDemand: 85,
        evidenceCount: 0,
      },
      ...prev,
    ]);
    setNewSkillName('');
  }

  function handleAddEvidence(e: FormEvent) {
    e.preventDefault();
    if (!evTitle.trim()) return;
    setEvidence((prev) => [
      {
        id: `ev_${Date.now()}`,
        skillName: evSkill,
        evidenceType: 'production_project',
        title: evTitle.trim(),
        impactMetric: evMetric.trim() || 'Verified engineering deliverable',
        verification: 'self',
      },
      ...prev,
    ]);
    setSkills((prev) =>
      prev.map((s) =>
        s.skillName === evSkill ? { ...s, evidenceCount: s.evidenceCount + 1 } : s
      )
    );
    setEvTitle('');
    setEvMetric('');
  }

  function exportCsv() {
    const header = 'Skill,Category,CurrentLevel,EffectiveLevel,TargetLevel,RetentionPct,MarketDemand\n';
    const body = enrichedSkills
      .map(
        (s) =>
          `"${s.skillName}",${s.category},${s.currentLevel},${s.effectiveLevel},${s.targetLevel},${s.retentionPct},${s.marketDemand}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skills-matrix-telemetry.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const skillColumns: TableColumn<(typeof enrichedSkills)[number]>[] = [
    {
      key: 'skill',
      header: 'Skill',
      render: (row) => (
        <div>
          <strong>{row.skillName}</strong>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {row.category} · {row.yearsExperience}y exp
          </div>
        </div>
      ),
    },
    {
      key: 'level',
      header: 'Nominal -> Effective',
      render: (row) => (
        <span>
          L{row.currentLevel} → <strong>L{row.effectiveLevel}</strong> / L{row.targetLevel}
        </span>
      ),
    },
    {
      key: 'retention',
      header: 'Retention Freshness',
      render: (row) => (
        <Badge tone={row.retentionPct >= 80 ? 'success' : row.retentionPct >= 65 ? 'warning' : 'danger'}>
          {row.retentionPct}% ({row.daysSincePractice}d ago)
        </Badge>
      ),
    },
    {
      key: 'demand',
      header: 'Market Demand',
      render: (row) => <strong>{row.marketDemand}/100</strong>,
    },
    {
      key: 'action',
      header: 'Practice',
      render: (row) => (
        <Button size="sm" variant="secondary" leftIcon={<RefreshCw size={12} />} onClick={() => logPracticeRefresh(row.id)}>
          Log Drill
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Skills Proficiency & Decay Telemetry Matrix</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Ebbinghaus retention tracking, role readiness gap modeling, spaced repetition drills, and proof evidence.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            {Object.keys(ROLE_BENCHMARKS).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <Button variant="secondary" leftIcon={<Download size={14} />} onClick={exportCsv}>
            Export CSV
          </Button>
        </div>
      </div>

      <div className="jt-grid-stats">
        <StatCard label="Tracked Skills" value={skills.length} delta={`${enrichedSkills.filter((s) => s.retentionPct < 70).length} need refresh`} icon={<BookOpen size={18} />} />
        <StatCard label="Avg Retention" value={`${avgRetention}%`} delta="Ebbinghaus half-life weighted" icon={<Activity size={18} />} />
        <StatCard label="Role Readiness" value={`${roleGapAnalysis.readinessPct}%`} delta={`${roleGapAnalysis.totalHoursToClose}h to close gaps`} icon={<Target size={18} />} />
        <StatCard label="Verified Evidence" value={evidence.length} delta="Slows skill decay up to +60%" icon={<Award size={18} />} />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['matrix', 'Proficiency Matrix & Chart'],
            ['role_gap', 'Target Role Gap'],
            ['practice', 'Spaced Repetition Queue'],
            ['evidence', 'Proof Evidence Ledger'],
            ['decay_lab', 'Decay Curve & Study Allocator'],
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

      {activeTab === 'matrix' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader
              title="Effective Skill Level vs Market Demand Matrix"
              subtitle="Bar height = effective level (after retention decay); color = freshness health"
            />
            <CardBody>
              <svg viewBox="0 0 680 210" style={{ width: '100%', height: 210 }}>
                {enrichedSkills.slice(0, 8).map((s, idx) => {
                  const x = 22 + idx * 82;
                  const h = Math.round((s.effectiveLevel / 5) * 130);
                  const y = 160 - h;
                  const fill = s.retentionPct >= 80 ? '#16a34a' : s.retentionPct >= 65 ? '#f59e0b' : '#ef4444';
                  return (
                    <g key={s.id}>
                      <rect x={x} y={y} width={48} height={h} rx={6} fill={fill} />
                      <text x={x + 24} y={y - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">
                        L{s.effectiveLevel}
                      </text>
                      <text x={x + 24} y={178} textAnchor="middle" fontSize="10" fill="#334155">
                        {s.skillName.slice(0, 10)}
                      </text>
                      <text x={x + 24} y={194} textAnchor="middle" fontSize="9.5" fill="#64748b">
                        {s.retentionPct}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Skill Inventory"
              subtitle="Log practice drills to reset Ebbinghaus decay or add a new skill"
              actions={
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  <option value="all">All Categories</option>
                  <option value="language">Languages</option>
                  <option value="framework">Frameworks</option>
                  <option value="database">Databases</option>
                  <option value="cloud">Cloud</option>
                  <option value="architecture">Architecture</option>
                  <option value="ai_ml">AI / ML</option>
                </select>
              }
            />
            <CardBody>
              <form onSubmit={handleAddSkill} style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                <input
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="Skill name (e.g. Terraform)"
                  style={{ flex: 1, minWidth: 160, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <select
                  value={newSkillCat}
                  onChange={(e) => setNewSkillCat(e.target.value as SkillCategory)}
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="language">Language</option>
                  <option value="framework">Framework</option>
                  <option value="database">Database</option>
                  <option value="cloud">Cloud</option>
                  <option value="architecture">Architecture</option>
                  <option value="ai_ml">AI/ML</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={newSkillLevel}
                  onChange={(e) => setNewSkillLevel(e.target.value)}
                  style={{ width: 64, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={newSkillTarget}
                  onChange={(e) => setNewSkillTarget(e.target.value)}
                  style={{ width: 64, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                  Track Skill
                </Button>
              </form>

              <DataTable columns={skillColumns} rows={filteredSkills} rowKey={(r) => r.id} />
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'role_gap' && (
        <Card>
          <CardHeader
            title={`Role Readiness Benchmark — ${targetRole}`}
            subtitle={`Overall readiness: ${roleGapAnalysis.readinessPct}% · Estimated gap closure: ${roleGapAnalysis.totalHoursToClose} hours`}
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {roleGapAnalysis.rows.map((row) => (
                <div key={row.skill} style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{row.skill}</strong>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span>
                        Effective L{row.effectiveLevel} / Target L{row.reqLevel}
                      </span>
                      <Badge tone={row.gap === 0 ? 'success' : row.gap <= 0.7 ? 'warning' : 'danger'}>
                        {row.gap === 0 ? 'Benchmark Met' : `Gap -${row.gap} (~${row.hoursToClose}h)`}
                      </Badge>
                    </div>
                  </div>
                  <div style={{ height: 8, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden', marginTop: 8 }}>
                    <div
                      style={{
                        width: `${Math.min(100, (row.effectiveLevel / row.reqLevel) * 100)}%`,
                        height: '100%',
                        background: row.gap === 0 ? '#16a34a' : '#4f46e5',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'practice' && (
        <Card>
          <CardHeader
            title="Spaced Repetition Refresh Queue"
            subtitle="Ordered by retention decay urgency and market demand weight"
            actions={<Flame size={18} />}
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {spacedRepQueue.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{item.skillName}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Last practiced {item.daysSincePractice}d ago · Retention {item.retentionPct}% · Urgency {item.urgency}/100
                    </div>
                  </div>
                  <Button size="sm" onClick={() => logPracticeRefresh(item.id)}>
                    Complete {item.retentionPct < 65 ? '60m' : '35m'} Refresher
                  </Button>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'evidence' && (
        <Card>
          <CardHeader
            title="Verified Skill Evidence Ledger"
            subtitle="Production deliverables and benchmarks extend skill retention half-life"
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
              {evidence.map((ev) => (
                <div key={ev.id} style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {ev.title} <Badge tone="info">{ev.skillName}</Badge>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{ev.impactMetric}</div>
                  </div>
                  <Badge tone={ev.verification === 'mentor' ? 'success' : 'neutral'}>{ev.verification}</Badge>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddEvidence} style={{ display: 'flex', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12, flexWrap: 'wrap' }}>
              <select
                value={evSkill}
                onChange={(e) => setEvSkill(e.target.value)}
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              >
                {skills.map((s) => (
                  <option key={s.id} value={s.skillName}>
                    {s.skillName}
                  </option>
                ))}
              </select>
              <input
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Deliverable or project title"
                style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <input
                value={evMetric}
                onChange={(e) => setEvMetric(e.target.value)}
                placeholder="Measured impact metric"
                style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                Log Evidence
              </Button>
            </form>
          </CardBody>
        </Card>
      )}

      {activeTab === 'decay_lab' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title="90-Day Ebbinghaus Retention Forecast"
              subtitle="Simulated skill freshness curve without practice refreshers"
              actions={
                <select
                  value={selectedSkillId}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  {skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.skillName} (t½ {s.halfLifeDays}d)
                    </option>
                  ))}
                </select>
              }
            />
            <CardBody>
              {(() => {
                const chosen = skills.find((s) => s.id === selectedSkillId) ?? skills[0];
                if (!chosen) return null;
                const checkpoints = [0, 15, 30, 45, 60, 75, 90];
                const pts = checkpoints.map((d) => ({
                  day: d,
                  ret: calcRetention(d, chosen.halfLifeDays, chosen.evidenceCount),
                }));
                const polyPts = pts
                  .map((p, idx) => `${40 + idx * 72},${165 - (p.ret / 100) * 130}`)
                  .join(' ');
                return (
                  <svg viewBox="0 0 520 200" style={{ width: '100%', height: 200 }}>
                    <line x1={35} y1={165} x2={490} y2={165} stroke="#cbd5e1" />
                    <line x1={35} y1={68} x2={490} y2={68} stroke="#fde68a" strokeDasharray="4 4" />
                    <polyline fill="none" stroke="#4f46e5" strokeWidth="3" points={polyPts} />
                    {pts.map((p, idx) => {
                      const cx = 40 + idx * 72;
                      const cy = 165 - (p.ret / 100) * 130;
                      return (
                        <g key={p.day}>
                          <circle cx={cx} cy={cy} r={4.5} fill="#4f46e5" />
                          <text x={cx} y={cy - 10} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1e293b">
                            {p.ret}%
                          </text>
                          <text x={cx} y={184} textAnchor="middle" fontSize="10.5" fill="#64748b">
                            D{p.day}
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
              title="Weekly Study Time Allocator"
              subtitle="Optimal minute distribution weighted by decay urgency and market demand"
            />
            <CardBody>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 12 }}>
                Weekly Practice Budget: <strong>{weeklyBudgetMins} min ({(weeklyBudgetMins / 60).toFixed(1)}h)</strong>
                <input
                  type="range"
                  min={120}
                  max={900}
                  step={30}
                  value={weeklyBudgetMins}
                  onChange={(e) => setWeeklyBudgetMins(Number(e.target.value))}
                  style={{ width: '100%', marginTop: 6 }}
                />
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(() => {
                  const totalUrg = enrichedSkills.reduce((s, x) => s + x.urgency, 0) || 1;
                  return spacedRepQueue.slice(0, 6).map((item) => {
                    const mins = Math.max(20, Math.round((item.urgency / totalUrg) * weeklyBudgetMins));
                    return (
                      <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, padding: '6px 10px', borderRadius: 6, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <span>
                          <strong>{item.skillName}</strong> ({item.retentionPct}% fresh)
                        </span>
                        <Badge tone="info">{mins} min/wk</Badge>
                      </div>
                    );
                  });
                })()}
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
