import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  LayoutGrid,
  Plus,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type StageKey =
  | 'saved'
  | 'applied'
  | 'recruiter_screen'
  | 'technical_screen'
  | 'onsite_loop'
  | 'offer_received';

interface StageConfig {
  key: StageKey;
  label: string;
  wipLimit: number;
  slaDays: number;
  color: string;
}

interface PipelineCard {
  id: string;
  companyName: string;
  jobTitle: string;
  stageKey: StageKey;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  dwellDays: number;
  expectedCompUsd: number;
  matchScore: number;
}

interface ActionTask {
  id: string;
  applicationId: string;
  companyName: string;
  title: string;
  dueLabel: string;
  completed: boolean;
}

const STAGE_CONFIGS: readonly StageConfig[] = [
  { key: 'saved', label: 'Saved', wipLimit: 15, slaDays: 5, color: '#64748b' },
  { key: 'applied', label: 'Applied', wipLimit: 12, slaDays: 10, color: '#2563eb' },
  { key: 'recruiter_screen', label: 'Recruiter Screen', wipLimit: 6, slaDays: 7, color: '#7c3aed' },
  { key: 'technical_screen', label: 'Tech Screen', wipLimit: 5, slaDays: 7, color: '#0891b2' },
  { key: 'onsite_loop', label: 'Onsite Loop', wipLimit: 4, slaDays: 10, color: '#d97706' },
  { key: 'offer_received', label: 'Offer', wipLimit: 3, slaDays: 7, color: '#059669' },
];

const INITIAL_CARDS: PipelineCard[] = [
  { id: 'app_01', companyName: 'Linear', jobTitle: 'Senior Systems Engineer', stageKey: 'onsite_loop', priority: 'urgent', dwellDays: 4, expectedCompUsd: 245000, matchScore: 93 },
  { id: 'app_02', companyName: 'Stripe', jobTitle: 'Staff Backend Engineer', stageKey: 'technical_screen', priority: 'high', dwellDays: 8, expectedCompUsd: 285000, matchScore: 88 },
  { id: 'app_03', companyName: 'Anthropic', jobTitle: 'Evaluation Infra Engineer', stageKey: 'recruiter_screen', priority: 'urgent', dwellDays: 2, expectedCompUsd: 295000, matchScore: 91 },
  { id: 'app_04', companyName: 'Vercel', jobTitle: 'Edge Runtime Engineer', stageKey: 'applied', priority: 'medium', dwellDays: 11, expectedCompUsd: 220000, matchScore: 84 },
  { id: 'app_05', companyName: 'Datadog', jobTitle: 'Query Engine Engineer', stageKey: 'applied', priority: 'medium', dwellDays: 5, expectedCompUsd: 240000, matchScore: 81 },
  { id: 'app_06', companyName: 'PostHog', jobTitle: 'Fullstack Product Engineer', stageKey: 'saved', priority: 'low', dwellDays: 3, expectedCompUsd: 190000, matchScore: 79 },
  { id: 'app_07', companyName: 'Grafana Labs', jobTitle: 'Senior Tempo Engineer', stageKey: 'offer_received', priority: 'urgent', dwellDays: 3, expectedCompUsd: 215000, matchScore: 89 },
];

const INITIAL_TASKS: ActionTask[] = [
  { id: 'rem_01', applicationId: 'app_01', companyName: 'Linear', title: 'Finalize distributed cache design notes for HM round', dueLabel: 'Tomorrow', completed: false },
  { id: 'rem_02', applicationId: 'app_02', companyName: 'Stripe', title: 'Practice idempotent ledger API coding prompt', dueLabel: 'In 2 days', completed: false },
  { id: 'rem_03', applicationId: 'app_07', companyName: 'Grafana Labs', title: 'Compare COLA-adjusted offer equity vesting terms', dueLabel: 'Today', completed: false },
];

const NEXT_STAGE_MAP: Record<StageKey, StageKey | null> = {
  saved: 'applied',
  applied: 'recruiter_screen',
  recruiter_screen: 'technical_screen',
  technical_screen: 'onsite_loop',
  onsite_loop: 'offer_received',
  offer_received: null,
};

export function ApplicationPipelineBoardPage() {
  const [activeTab, setActiveTab] = useState<'board' | 'tasks' | 'offers' | 'analytics'>('board');
  const [cards, setCards] = useState<PipelineCard[]>(INITIAL_CARDS);
  const [tasks, setTasks] = useState<ActionTask[]>(INITIAL_TASKS);
  const [newCompany, setNewCompany] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newComp, setNewComp] = useState(210000);
  const [wipWarning, setWipWarning] = useState<string | null>(null);
  const [offerBase, setOfferBase] = useState(195000);
  const [offerBonus, setOfferBonus] = useState(25000);
  const [offerEquityAnnual, setOfferEquityAnnual] = useState(55000);
  const [offerColaIndex, setOfferColaIndex] = useState(1.28);
  const [offerGrowthProb, setOfferGrowthProb] = useState(0.85);
  const [offers, setOffers] = useState<
    Array<{
      id: string;
      company: string;
      base: number;
      bonus: number;
      equity: number;
      cola: number;
      effectiveTc: number;
      colaAdjTc: number;
    }>
  >([
    {
      id: 'off_01',
      company: 'Grafana Labs (Remote)',
      base: 185000,
      bonus: 18500,
      equity: 32000,
      cola: 1.0,
      effectiveTc: 230700,
      colaAdjTc: 230700,
    },
    {
      id: 'off_02',
      company: 'Linear (SF Hybrid)',
      base: 210000,
      bonus: 20000,
      equity: 65000,
      cola: 1.48,
      effectiveTc: 285250,
      colaAdjTc: 192736,
    },
  ]);

  const yieldForecast = useMemo(() => {
    const rates: Record<StageKey, number> = {
      saved: 0.04,
      applied: 0.08,
      recruiter_screen: 0.16,
      technical_screen: 0.32,
      onsite_loop: 0.52,
      offer_received: 0.88,
    };
    const expectedOffers = cards.reduce((acc, c) => acc + rates[c.stageKey], 0);
    const expectedWeightedValue = cards.reduce((acc, c) => acc + c.expectedCompUsd * rates[c.stageKey], 0);
    return {
      expectedOffers: Math.round(expectedOffers * 100) / 100,
      expectedWeightedValue: Math.round(expectedWeightedValue),
    };
  }, [cards]);

  function runSlaSweep() {
    const breached = cards.filter((c) => {
      const cfg = STAGE_CONFIGS.find((s) => s.key === c.stageKey);
      return cfg ? c.dwellDays > cfg.slaDays : false;
    });
    if (breached.length === 0) {
      setWipWarning('SLA Sweep complete: zero cards exceeding stage SLA thresholds.');
      return;
    }
    setTasks((prev) => {
      const existingIds = new Set(prev.map((t) => t.applicationId));
      const additions = breached
        .filter((b) => !existingIds.has(b.id))
        .map((b) => ({
          id: `rem_${Date.now()}_${b.id}`,
          applicationId: b.id,
          companyName: b.companyName,
          title: `SLA Breach Follow-up (${b.dwellDays}d in ${b.stageKey})`,
          dueLabel: 'Today',
          completed: false,
        }));
      return [...additions, ...prev];
    });
    setWipWarning(`SLA Sweep flagged ${breached.length} card(s) and ensured follow-up reminders.`);
  }

  function addOfferScenario(e: FormEvent) {
    e.preventDefault();
    const effectiveTc = Math.round(offerBase + offerBonus + offerEquityAnnual * offerGrowthProb);
    const colaAdjTc = Math.round(effectiveTc / Math.max(0.4, offerColaIndex));
    setOffers((prev) => [
      {
        id: `off_${Date.now()}`,
        company: newCompany.trim() || `Scenario #${prev.length + 1}`,
        base: offerBase,
        bonus: offerBonus,
        equity: offerEquityAnnual,
        cola: offerColaIndex,
        effectiveTc,
        colaAdjTc,
      },
      ...prev,
    ]);
  }

  const metrics = useMemo(() => {
    const slaBreaches = cards.filter((c) => {
      const cfg = STAGE_CONFIGS.find((s) => s.key === c.stageKey);
      return cfg ? c.dwellDays > cfg.slaDays : false;
    }).length;
    const totalPipelineValue = cards.reduce((sum, c) => sum + c.expectedCompUsd, 0);
    const activeLoops = cards.filter(
      (c) => c.stageKey === 'technical_screen' || c.stageKey === 'onsite_loop' || c.stageKey === 'offer_received'
    ).length;
    const avgMatch =
      cards.length > 0 ? Math.round((cards.reduce((s, c) => s + c.matchScore, 0) / cards.length) * 10) / 10 : 0;
    return { slaBreaches, totalPipelineValue, activeLoops, avgMatch };
  }, [cards]);

  function advanceCard(cardId: string) {
    setWipWarning(null);
    setCards((prev) => {
      const target = prev.find((c) => c.id === cardId);
      if (!target) return prev;
      const nextStage = NEXT_STAGE_MAP[target.stageKey];
      if (!nextStage) return prev;
      const nextCfg = STAGE_CONFIGS.find((s) => s.key === nextStage);
      const currentInNext = prev.filter((c) => c.stageKey === nextStage).length;
      if (nextCfg && currentInNext >= nextCfg.wipLimit) {
        setWipWarning(`WIP limit (${nextCfg.wipLimit}) reached on ${nextCfg.label}. Complete or clear a card first.`);
        return prev;
      }
      return prev.map((c) => (c.id === cardId ? { ...c, stageKey: nextStage, dwellDays: 0 } : c));
    });
  }

  function handleAddCard(e: FormEvent) {
    e.preventDefault();
    if (!newCompany.trim() || !newRole.trim()) return;
    setCards((prev) => [
      {
        id: `app_${Date.now()}`,
        companyName: newCompany.trim(),
        jobTitle: newRole.trim(),
        stageKey: 'saved',
        priority: 'medium',
        dwellDays: 0,
        expectedCompUsd: newComp,
        matchScore: 80,
      },
      ...prev,
    ]);
    setNewCompany('');
    setNewRole('');
  }

  const taskColumns: TableColumn<ActionTask>[] = [
    {
      key: 'company',
      header: 'Company',
      render: (row) => <strong>{row.companyName}</strong>,
    },
    {
      key: 'title',
      header: 'Action Item',
      render: (row) => (
        <span style={{ textDecoration: row.completed ? 'line-through' : 'none' }}>{row.title}</span>
      ),
    },
    {
      key: 'due',
      header: 'Due',
      render: (row) => <Badge tone={row.dueLabel === 'Today' ? 'warning' : 'info'}>{row.dueLabel}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Button
          size="sm"
          variant={row.completed ? 'secondary' : 'primary'}
          onClick={() =>
            setTasks((prev) =>
              prev.map((t) => (t.id === row.id ? { ...t, completed: !t.completed } : t))
            )
          }
        >
          {row.completed ? 'Reopen' : 'Complete'}
        </Button>
      ),
    },
  ];

  function exportBoardCsv() {
    const header = 'id,company,role,stage,priority,dwell_days,expected_comp,match_score';
    const rows = cards.map((c) =>
      [c.id, `"${c.companyName}"`, `"${c.jobTitle}"`, c.stageKey, c.priority, c.dwellDays, c.expectedCompUsd, c.matchScore].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'application-pipeline-board.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <LayoutGrid size={22} />
            Application Pipeline Board
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            WIP-governed Kanban workflow, SLA dwell alerts, action checklists, and conversion funnel velocity
          </p>
        </div>
        <Button variant="secondary" onClick={exportBoardCsv}>
          Export Board CSV
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard label="Active Pipeline Cards" value={cards.length} delta={`${metrics.activeLoops} in technical/offer stages`} icon={<Layers size={18} />} />
        <StatCard label="SLA Breached Cards" value={metrics.slaBreaches} delta="Exceeding stage SLA days" icon={<AlertCircle size={18} />} />
        <StatCard label="Mean Match Score" value={`${metrics.avgMatch}%`} delta="Across active pipeline" icon={<CheckCircle2 size={18} />} />
        <StatCard label="Cumulative Comp Pool" value={`$${Math.round(metrics.totalPipelineValue / 1000)}k`} delta="Sum of expected TC" icon={<DollarSign size={18} />} />
      </div>

      {wipWarning && (
        <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fef3c7', color: '#92400e', fontSize: 13 }}>
          {wipWarning}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button size="sm" variant={activeTab === 'board' ? 'primary' : 'secondary'} onClick={() => setActiveTab('board')}>
          Kanban Board
        </Button>
        <Button size="sm" variant={activeTab === 'tasks' ? 'primary' : 'secondary'} onClick={() => setActiveTab('tasks')}>
          Follow-up Checklist ({tasks.filter((t) => !t.completed).length})
        </Button>
        <Button size="sm" variant={activeTab === 'offers' ? 'primary' : 'secondary'} onClick={() => setActiveTab('offers')}>
          Offer & COLA Matrix ({offers.length})
        </Button>
        <Button size="sm" variant={activeTab === 'analytics' ? 'primary' : 'secondary'} onClick={() => setActiveTab('analytics')}>
          Funnel & Yield Forecast
        </Button>
        <Button size="sm" variant="secondary" onClick={runSlaSweep}>
          Run SLA Sweep
        </Button>
      </div>

      {activeTab === 'board' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardBody>
              <form onSubmit={handleAddCard} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="Company name"
                  style={{ flex: 1, minWidth: 160, padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <input
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="Role title"
                  style={{ flex: 1.5, minWidth: 200, padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <input
                  type="number"
                  step={5000}
                  value={newComp}
                  onChange={(e) => setNewComp(Number(e.target.value) || 0)}
                  style={{ width: 120, padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <Button type="submit" leftIcon={<Plus size={15} />}>Add to Saved</Button>
              </form>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'start' }}>
            {STAGE_CONFIGS.map((stage) => {
              const stageCards = cards.filter((c) => c.stageKey === stage.key);
              const overWip = stageCards.length > stage.wipLimit;
              return (
                <Card key={stage.key}>
                  <CardHeader
                    title={stage.label}
                    subtitle={`WIP ${stageCards.length}/${stage.wipLimit} · SLA ${stage.slaDays}d`}
                    actions={overWip ? <Badge tone="danger">Over WIP</Badge> : undefined}
                  />
                  <CardBody>
                    <div style={{ display: 'grid', gap: 10 }}>
                      {stageCards.map((card) => {
                        const slaHit = card.dwellDays > stage.slaDays;
                        const canAdvance = NEXT_STAGE_MAP[card.stageKey] !== null;
                        return (
                          <div
                            key={card.id}
                            style={{
                              padding: 10,
                              borderRadius: 8,
                              border: `1px solid ${slaHit ? '#ef4444' : '#e5e7eb'}`,
                              display: 'grid',
                              gap: 6,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <strong style={{ fontSize: 13 }}>{card.companyName}</strong>
                              <Badge tone={slaHit ? 'danger' : 'neutral'}>{card.dwellDays}d</Badge>
                            </div>
                            <div style={{ fontSize: 12.5 }}>{card.jobTitle}</div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--text-muted)' }}>
                              <span>${Math.round(card.expectedCompUsd / 1000)}k</span>
                              <span>{card.matchScore}% fit</span>
                            </div>
                            {canAdvance && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => advanceCard(card.id)}
                                leftIcon={<ArrowRight size={13} />}
                              >
                                Advance
                              </Button>
                            )}
                          </div>
                        );
                      })}
                      {stageCards.length === 0 && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: 12 }}>
                          No cards
                        </div>
                      )}
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <Card>
          <CardHeader title="Stage Action Items & Follow-ups" subtitle="Never miss a recruiter follow-up or thank-you note" />
          <CardBody>
            <DataTable columns={taskColumns} rows={tasks} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'offers' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="COLA & Probability-Weighted Equity Offer Modeler" subtitle="Compare offers on true purchasing power" />
            <CardBody>
              <form onSubmit={addOfferScenario} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                  Base Salary ($)
                  <input type="number" step={5000} value={offerBase} onChange={(e) => setOfferBase(Number(e.target.value) || 0)} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                  Annual Bonus ($)
                  <input type="number" step={2500} value={offerBonus} onChange={(e) => setOfferBonus(Number(e.target.value) || 0)} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                  Annual Equity ($)
                  <input type="number" step={5000} value={offerEquityAnnual} onChange={(e) => setOfferEquityAnnual(Number(e.target.value) || 0)} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                  COLA Index
                  <input type="number" step={0.05} value={offerColaIndex} onChange={(e) => setOfferColaIndex(Number(e.target.value) || 1)} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                  Equity Realization (0.1-1)
                  <input type="number" step={0.05} min={0.1} max={1} value={offerGrowthProb} onChange={(e) => setOfferGrowthProb(Number(e.target.value) || 0.8)} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                </label>
                <div style={{ display: 'flex', alignItems: 'end' }}>
                  <Button type="submit" leftIcon={<Plus size={15} />}>Add Scenario</Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Ranked Offer Scenarios (COLA-Adjusted)" subtitle="Sorted by purchasing-power total compensation" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {[...offers]
                  .sort((a, b) => b.colaAdjTc - a.colaAdjTc)
                  .map((off, idx) => (
                    <div
                      key={off.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid #e5e7eb',
                      }}
                    >
                      <div>
                        <strong>#{idx + 1} {off.company}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Base ${off.base.toLocaleString('en-US')} + Bonus ${off.bonus.toLocaleString('en-US')} + Equity ${off.equity.toLocaleString('en-US')} ({off.cola}x COLA)
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>
                          ${off.colaAdjTc.toLocaleString('en-US')} COLA-Adj
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          ${off.effectiveTc.toLocaleString('en-US')} Nominal EV
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <StatCard label="Expected Offers Forecast" value={yieldForecast.expectedOffers} delta="Probability-weighted across active stages" icon={<BarChart3 size={18} />} />
            <StatCard label="Expected Weighted Comp EV" value={`$${yieldForecast.expectedWeightedValue.toLocaleString('en-US')}`} delta="Sum of stage conversion probabilities x TC" icon={<DollarSign size={18} />} />
          </div>
          <Card>
            <CardHeader title="Stage Distribution & Dwell Telemetry" subtitle="Active cards per stage vs SLA threshold" />
            <CardBody>
              <svg viewBox="0 0 540 200" style={{ width: '100%', height: 200 }}>
                {STAGE_CONFIGS.map((st, idx) => {
                  const count = cards.filter((c) => c.stageKey === st.key).length;
                  const h = Math.min(130, count * 32);
                  const x = 24 + idx * 84;
                  const y = 155 - h;
                  return (
                    <g key={st.key}>
                      <rect x={x} y={y} width={52} height={h} rx={6} fill={st.color} />
                      <text x={x + 26} y={y - 6} textAnchor="middle" fontSize={12} fill="#111827">
                        {count}
                      </text>
                      <text x={x + 26} y={176} textAnchor="middle" fontSize={10} fill="#4b5563">
                        {st.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
