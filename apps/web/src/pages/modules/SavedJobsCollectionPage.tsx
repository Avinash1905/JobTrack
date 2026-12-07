import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  Folder,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type TriageStage = 'inbox' | 'researching' | 'tailoring' | 'ready_to_apply' | 'applied' | 'archived';
type PriorityTier = 'low' | 'medium' | 'high' | 'urgent';

interface CollectionFolder {
  id: string;
  name: string;
  color: string;
  weeklyTarget: number;
}

interface ChecklistTask {
  id: string;
  label: string;
  done: boolean;
}

interface SavedJobCard {
  id: string;
  collectionId: string;
  company: string;
  title: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  salaryMax: number;
  stage: TriageStage;
  priority: PriorityTier;
  fitScore: number;
  excitement: number;
  deadlineDays: number | null;
  effortMins: number;
  tags: string[];
  referralContact: string | null;
  checklist: ChecklistTask[];
}

const INITIAL_FOLDERS: CollectionFolder[] = [
  { id: 'col_high', name: 'High-Conviction Targets', color: '#4f46e5', weeklyTarget: 3 },
  { id: 'col_remote', name: 'Fast-Track Remote', color: '#059669', weeklyTarget: 4 },
  { id: 'col_reach', name: 'Staff+ & Reach Loops', color: '#d97706', weeklyTarget: 2 },
];

const INITIAL_SAVED_JOBS: SavedJobCard[] = [
  {
    id: 'sj_1',
    collectionId: 'col_high',
    company: 'Linear Systems',
    title: 'Senior Backend Platform Engineer',
    workMode: 'remote',
    salaryMax: 230000,
    stage: 'ready_to_apply',
    priority: 'urgent',
    fitScore: 94,
    excitement: 5,
    deadlineDays: 2,
    effortMins: 35,
    tags: ['typescript', 'postgres', 'referral-ready'],
    referralContact: 'Maya Patel (Staff Eng)',
    checklist: [
      { id: 't1', label: 'Tailor latency & throughput metrics on resume', done: true },
      { id: 't2', label: 'Message Maya for referral link', done: true },
      { id: 't3', label: 'Submit application form', done: false },
    ],
  },
  {
    id: 'sj_2',
    collectionId: 'col_reach',
    company: 'Chronicle Cloud',
    title: 'Staff Distributed Storage Engineer',
    workMode: 'hybrid',
    salaryMax: 275000,
    stage: 'tailoring',
    priority: 'high',
    fitScore: 89,
    excitement: 5,
    deadlineDays: 6,
    effortMins: 75,
    tags: ['go', 'kubernetes', 'storage'],
    referralContact: null,
    checklist: [
      { id: 't4', label: 'Audit engineering blog on consensus engine', done: true },
      { id: 't5', label: 'Prepare distributed systems case study note', done: false },
      { id: 't6', label: 'Find alumni contact in infra org', done: false },
    ],
  },
  {
    id: 'sj_3',
    collectionId: 'col_remote',
    company: 'BuildKit Studio',
    title: 'Developer Experience Engineer',
    workMode: 'remote',
    salaryMax: 215000,
    stage: 'researching',
    priority: 'high',
    fitScore: 91,
    excitement: 4,
    deadlineDays: 10,
    effortMins: 40,
    tags: ['typescript', 'rust', 'dx'],
    referralContact: 'Devon Brooks',
    checklist: [
      { id: 't7', label: 'Try CLI v2 locally & note DX feedback', done: false },
      { id: 't8', label: 'Tailor OSS maintainer highlights', done: false },
    ],
  },
  {
    id: 'sj_4',
    collectionId: 'col_remote',
    company: 'SignalMesh',
    title: 'Founding Full-Stack Engineer',
    workMode: 'remote',
    salaryMax: 205000,
    stage: 'inbox',
    priority: 'medium',
    fitScore: 84,
    excitement: 4,
    deadlineDays: 14,
    effortMins: 45,
    tags: ['react', 'nodejs', 'seed'],
    referralContact: null,
    checklist: [
      { id: 't9', label: 'Validate Series Seed runway and team size', done: false },
      { id: 't10', label: 'Customize portfolio project links', done: false },
    ],
  },
  {
    id: 'sj_5',
    collectionId: 'col_high',
    company: 'VectorForge AI',
    title: 'Applied ML Infra Engineer',
    workMode: 'remote',
    salaryMax: 245000,
    stage: 'applied',
    priority: 'high',
    fitScore: 87,
    excitement: 5,
    deadlineDays: null,
    effortMins: 30,
    tags: ['python', 'pytorch', 'k8s'],
    referralContact: 'Samir Chen',
    checklist: [
      { id: 't11', label: 'Tailor GPU scheduling bullets', done: true },
      { id: 't12', label: 'Submit application via referral', done: true },
    ],
  },
];

function computeUrgency(item: SavedJobCard): number {
  const prioMap: Record<PriorityTier, number> = { low: 15, medium: 32, high: 52, urgent: 68 };
  const deadlineBoost =
    item.deadlineDays === null ? 0 : item.deadlineDays <= 3 ? 22 : item.deadlineDays <= 7 ? 14 : 6;
  const raw = prioMap[item.priority] + deadlineBoost + Math.round(item.fitScore * 0.18);
  return item.stage === 'applied' || item.stage === 'archived' ? Math.min(20, Math.round(raw * 0.2)) : Math.min(100, raw);
}

export const SavedJobsCollectionPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'triage' | 'board' | 'compare' | 'analytics'>('triage');
  const [folders, setFolders] = useState<CollectionFolder[]>(INITIAL_FOLDERS);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [jobs, setJobs] = useState<SavedJobCard[]>(INITIAL_SAVED_JOBS);
  const [selectedIds, setSelectedIds] = useState<string[]>(['sj_1', 'sj_2', 'sj_3']);
  const [searchTerm, setSearchTerm] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [compWeightSalary, setCompWeightSalary] = useState(30);
  const [compWeightFit, setCompWeightFit] = useState(40);
  const [compWeightExcite, setCompWeightExcite] = useState(30);

  const visibleJobs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jobs
      .filter((j) => {
        if (selectedFolderId !== 'all' && j.collectionId !== selectedFolderId) return false;
        if (!q) return true;
        return (
          j.company.toLowerCase().includes(q) ||
          j.title.toLowerCase().includes(q) ||
          j.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .map((j) => {
        const doneCount = j.checklist.filter((c) => c.done).length;
        const checklistPct = j.checklist.length > 0 ? Math.round((doneCount / j.checklist.length) * 100) : 0;
        return { ...j, checklistPct, urgency: computeUrgency(j) };
      })
      .sort((a, b) => b.urgency - a.urgency);
  }, [jobs, selectedFolderId, searchTerm]);

  const portfolioStats = useMemo(() => {
    const active = jobs.filter((j) => j.stage !== 'archived');
    const readyCount = active.filter((j) => j.stage === 'ready_to_apply').length;
    const expiringCount = active.filter((j) => j.deadlineDays !== null && j.deadlineDays <= 7 && j.stage !== 'applied').length;
    const avgFit = active.length > 0 ? Math.round(active.reduce((s, j) => s + j.fitScore, 0) / active.length) : 0;
    const totalEffortHrs = Math.round((active.filter((j) => j.stage !== 'applied').reduce((s, j) => s + j.effortMins, 0) / 60) * 10) / 10;
    return { activeCount: active.length, readyCount, expiringCount, avgFit, totalEffortHrs };
  }, [jobs]);

  const comparisonRankings = useMemo(() => {
    const chosen = jobs.filter((j) => selectedIds.includes(j.id));
    const maxSal = Math.max(1, ...chosen.map((c) => c.salaryMax));
    const wSum = Math.max(1, compWeightSalary + compWeightFit + compWeightExcite);
    return chosen
      .map((c) => {
        const salScore = Math.round((c.salaryMax / maxSal) * 100);
        const exciteScore = c.excitement * 20;
        const total =
          Math.round(
            ((salScore * compWeightSalary + c.fitScore * compWeightFit + exciteScore * compWeightExcite) / wSum) * 10
          ) / 10;
        return { ...c, salScore, exciteScore, total };
      })
      .sort((a, b) => b.total - a.total);
  }, [jobs, selectedIds, compWeightSalary, compWeightFit, compWeightExcite]);

  const handleAddJob = () => {
    if (!newCompany.trim() || !newTitle.trim()) return;
    const folderId = selectedFolderId === 'all' ? (folders[0]?.id ?? 'col_high') : selectedFolderId;
    const newItem: SavedJobCard = {
      id: `sj_${Date.now()}`,
      collectionId: folderId,
      company: newCompany.trim(),
      title: newTitle.trim(),
      workMode: 'remote',
      salaryMax: 190000,
      stage: 'inbox',
      priority: 'medium',
      fitScore: 82,
      excitement: 4,
      deadlineDays: 10,
      effortMins: 45,
      tags: ['new-save'],
      referralContact: null,
      checklist: [
        { id: `c_${Date.now()}_1`, label: 'Tailor resume highlights', done: false },
        { id: `c_${Date.now()}_2`, label: 'Verify referral path', done: false },
      ],
    };
    setJobs((prev) => [newItem, ...prev]);
    setNewCompany('');
    setNewTitle('');
  };

  const handleAddFolder = () => {
    const name = newFolderName.trim();
    if (!name) return;
    setFolders((prev) => [
      ...prev,
      { id: `col_${Date.now()}`, name, color: '#0284c7', weeklyTarget: 3 },
    ]);
    setNewFolderName('');
  };

  const toggleChecklistTask = (jobId: string, taskId: string) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              checklist: j.checklist.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
          : j
      )
    );
  };

  const promoteStage = (jobId: string, nextStage: TriageStage) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, stage: nextStage } : j)));
  };

  const columns: TableColumn<(typeof visibleJobs)[number]>[] = [
    {
      key: 'company',
      header: 'Role & Folder',
      render: (r) => {
        const folder = folders.find((f) => f.id === r.collectionId);
        return (
          <div>
            <div style={{ fontWeight: 600 }}>{r.title}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {r.company} · {r.workMode} · {folder?.name ?? 'Unassigned'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'stage',
      header: 'Triage Stage',
      render: (r) => <StatusPill status={r.stage === 'ready_to_apply' ? 'preparing' : r.stage} />,
    },
    {
      key: 'priority',
      header: 'Priority / Urgency',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Badge tone={r.priority === 'urgent' ? 'danger' : r.priority === 'high' ? 'warning' : 'neutral'}>
            {r.priority}
          </Badge>
          <span style={{ fontSize: 12, fontWeight: 600 }}>{r.urgency}</span>
        </div>
      ),
    },
    {
      key: 'checklistPct',
      header: 'Prep Checklist',
      render: (r) => (
        <div style={{ minWidth: 110 }}>
          <div style={{ fontSize: 12, marginBottom: 4 }}>{r.checklistPct}% ready</div>
          <div style={{ height: 6, borderRadius: 4, background: 'var(--surface-muted)', overflow: 'hidden' }}>
            <div style={{ width: `${r.checklistPct}%`, height: '100%', background: '#4f46e5' }} />
          </div>
        </div>
      ),
    },
    {
      key: 'deadlineDays',
      header: 'Deadline',
      render: (r) =>
        r.deadlineDays === null ? (
          <span style={{ color: 'var(--text-muted)' }}>Rolling</span>
        ) : (
          <Badge tone={r.deadlineDays <= 3 ? 'danger' : r.deadlineDays <= 7 ? 'warning' : 'info'}>
            {r.deadlineDays}d left
          </Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6 }}>
          {r.stage !== 'applied' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => promoteStage(r.id, 'applied')}
              leftIcon={<ArrowUpRight size={13} />}
            >
              Mark Applied
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setJobs((prev) => prev.filter((item) => item.id !== r.id))}
            leftIcon={<Trash2 size={13} />}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ];

  const stageOrder: readonly TriageStage[] = ['inbox', 'researching', 'tailoring', 'ready_to_apply', 'applied'];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Saved Jobs & Collections Command</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Organize bookmarked opportunities into folders, complete prep checklists, compare trade-offs, and convert to applications
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['triage', 'board', 'compare', 'analytics'] as const).map((tab) => (
            <Button key={tab} size="sm" variant={activeTab === tab ? 'primary' : 'secondary'} onClick={() => setActiveTab(tab)}>
              {tab === 'triage'
                ? 'Triage Queue'
                : tab === 'board'
                  ? 'Prep Board'
                  : tab === 'compare'
                    ? 'Decision Matrix'
                    : 'Portfolio Health'}
            </Button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <StatCard label="Active Saved Jobs" value={portfolioStats.activeCount} delta={`${folders.length} organized folders`} icon={<Bookmark size={18} />} />
        <StatCard label="Ready to Apply" value={portfolioStats.readyCount} delta="Checklists prepared" icon={<CheckCircle2 size={18} />} />
        <StatCard label="Deadlines ≤ 7 Days" value={portfolioStats.expiringCount} delta="Requires prompt action" icon={<Clock size={18} />} />
        <StatCard label="Average Fit & Prep" value={`${portfolioStats.avgFit}%`} delta={`~${portfolioStats.totalEffortHrs}h remaining prep`} icon={<Sparkles size={18} />} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16, alignItems: 'start' }}>
        <Card>
          <CardHeader title="Collections" subtitle="Filter by curated folder" />
          <CardBody>
            <div style={{ display: 'grid', gap: 6 }}>
              <Button
                size="sm"
                variant={selectedFolderId === 'all' ? 'primary' : 'ghost'}
                onClick={() => setSelectedFolderId('all')}
                leftIcon={<Layers size={14} />}
              >
                All Saved ({jobs.length})
              </Button>
              {folders.map((folder) => {
                const count = jobs.filter((j) => j.collectionId === folder.id).length;
                return (
                  <Button
                    key={folder.id}
                    size="sm"
                    variant={selectedFolderId === folder.id ? 'primary' : 'ghost'}
                    onClick={() => setSelectedFolderId(folder.id)}
                    leftIcon={<Folder size={14} style={{ color: folder.color }} />}
                  >
                    {folder.name} ({count})
                  </Button>
                );
              })}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder..."
                  style={{ flex: 1, minWidth: 0, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                />
                <Button size="sm" onClick={handleAddFolder}>
                  <Plus size={14} />
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>

        <div style={{ display: 'grid', gap: 16 }}>
          {activeTab === 'triage' && (
            <>
              <Card>
                <CardHeader
                  title="Quick Save & Triage Filter"
                  actions={
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Download size={14} />}
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(visibleJobs, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'saved-jobs-export.json';
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      Export JSON
                    </Button>
                  }
                />
                <CardBody>
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={newCompany}
                        onChange={(e) => setNewCompany(e.target.value)}
                        placeholder="Company name..."
                        style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                      />
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Job title..."
                        style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                      />
                      <Button size="sm" onClick={handleAddJob} leftIcon={<Plus size={14} />}>
                        Save Job
                      </Button>
                    </div>
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Filter saved jobs by company, role, or tag..."
                      style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                    />
                  </div>
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Prioritized Triage Queue" subtitle="Sorted by composite urgency & deadline proximity" />
                <CardBody>
                  <DataTable columns={columns} rows={visibleJobs} rowKey={(r) => r.id} emptyMessage="No saved jobs match this filter." />
                </CardBody>
              </Card>
            </>
          )}

          {activeTab === 'board' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              {stageOrder.map((stage) => {
                const cards = visibleJobs.filter((j) => j.stage === stage);
                return (
                  <Card key={stage}>
                    <CardHeader title={stage.replace(/_/g, ' ')} subtitle={`${cards.length} roles`} />
                    <CardBody>
                      <div style={{ display: 'grid', gap: 10 }}>
                        {cards.map((card) => (
                          <div key={card.id} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{card.title}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                              {card.company} · Fit {card.fitScore}%
                            </div>
                            <div style={{ display: 'grid', gap: 4 }}>
                              {card.checklist.map((task) => (
                                <label key={task.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}>
                                  <input
                                    type="checkbox"
                                    checked={task.done}
                                    onChange={() => toggleChecklistTask(card.id, task.id)}
                                  />
                                  <span style={{ textDecoration: task.done ? 'line-through' : 'none' }}>{task.label}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          )}

          {activeTab === 'compare' && (
            <Card>
              <CardHeader title="Weighted Decision Matrix" subtitle="Adjust weights to rank bookmarked opportunities objectively" />
              <CardBody>
                <div style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <label style={{ fontSize: 12 }}>
                      Compensation ({compWeightSalary}%)
                      <input type="range" min={0} max={100} value={compWeightSalary} onChange={(e) => setCompWeightSalary(Number(e.target.value))} />
                    </label>
                    <label style={{ fontSize: 12 }}>
                      Skill Fit ({compWeightFit}%)
                      <input type="range" min={0} max={100} value={compWeightFit} onChange={(e) => setCompWeightFit(Number(e.target.value))} />
                    </label>
                    <label style={{ fontSize: 12 }}>
                      Excitement ({compWeightExcite}%)
                      <input type="range" min={0} max={100} value={compWeightExcite} onChange={(e) => setCompWeightExcite(Number(e.target.value))} />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {jobs.map((j) => {
                      const active = selectedIds.includes(j.id);
                      return (
                        <Button
                          key={j.id}
                          size="sm"
                          variant={active ? 'primary' : 'secondary'}
                          onClick={() =>
                            setSelectedIds((prev) =>
                              active ? prev.filter((id) => id !== j.id) : [...prev, j.id]
                            )
                          }
                        >
                          {j.company}
                        </Button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'grid', gap: 8 }}>
                    {comparisonRankings.map((item, idx) => (
                      <div
                        key={item.id}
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
                          <strong>
                            #{idx + 1} {item.company} — {item.title}
                          </strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Comp: {item.salScore} · Fit: {item.fitScore} · Excitement: {item.exciteScore}
                          </div>
                        </div>
                        <Badge tone={idx === 0 ? 'success' : 'info'}>{item.total} pts</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {activeTab === 'analytics' && (
            <Card>
              <CardHeader title="Folder & Stage Distribution" subtitle="Visual balance across saved job collections" />
              <CardBody>
                <svg width="100%" height={Math.max(120, folders.length * 42 + 16)} role="img" aria-label="Saved jobs folder distribution">
                  {folders.map((folder, idx) => {
                    const count = jobs.filter((j) => j.collectionId === folder.id).length;
                    const widthPct = Math.min(60, count * 15);
                    return (
                      <g key={folder.id} transform={`translate(0, ${idx * 40 + 10})`}>
                        <text x={4} y={18} fontSize={12.5} fill="currentColor">
                          {folder.name}
                        </text>
                        <rect x={190} y={5} width={`${widthPct}%`} height={18} rx={4} fill={folder.color} />
                        <text x="84%" y={18} fontSize={12} fill="currentColor">
                          {count} jobs (target {folder.weeklyTarget}/wk)
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
