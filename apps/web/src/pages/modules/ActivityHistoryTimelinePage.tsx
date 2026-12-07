import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  Clock,
  Download,
  Flame,
  Pin,
  Plus,
  Sparkles,
  Tag,
} from 'lucide-react';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type EventCategory = 'application' | 'interview' | 'resume' | 'skill_prep' | 'outreach' | 'offer' | 'search';

interface ActivityRecord {
  id: string;
  date: string;
  timeLabel: string;
  category: EventCategory;
  title: string;
  entityLabel: string;
  xp: number;
  durationMins: number;
  impactScore: number;
  milestone: boolean;
  pinned: boolean;
  note?: string;
}

const INITIAL_EVENTS: ActivityRecord[] = [
  {
    id: 'evt_01',
    date: '2026-12-07',
    timeLabel: '09:40',
    category: 'interview',
    title: 'Completed Staff Systems Design Loop',
    entityLabel: 'Chronicle Cloud',
    xp: 120,
    durationMins: 90,
    impactScore: 95,
    milestone: true,
    pinned: true,
    note: 'Covered multi-region replication and backpressure queues cleanly.',
  },
  {
    id: 'evt_02',
    date: '2026-12-07',
    timeLabel: '08:15',
    category: 'application',
    title: 'Submitted Tailored Referral Application',
    entityLabel: 'Linear Systems — Senior Backend',
    xp: 45,
    durationMins: 35,
    impactScore: 76,
    milestone: false,
    pinned: false,
  },
  {
    id: 'evt_03',
    date: '2026-12-06',
    timeLabel: '16:20',
    category: 'outreach',
    title: 'Secured Engineering Manager Intro',
    entityLabel: 'BuildKit Studio',
    xp: 65,
    durationMins: 25,
    impactScore: 84,
    milestone: true,
    pinned: false,
    note: 'Warm intro confirmed for Tuesday coffee chat.',
  },
  {
    id: 'evt_04',
    date: '2026-12-06',
    timeLabel: '11:00',
    category: 'skill_prep',
    title: 'Practiced Concurrency & Lock-Free Queues',
    entityLabel: 'Distributed Systems Track',
    xp: 50,
    durationMins: 60,
    impactScore: 72,
    milestone: false,
    pinned: false,
  },
  {
    id: 'evt_05',
    date: '2026-12-05',
    timeLabel: '14:30',
    category: 'resume',
    title: 'Tailored Resume v4.2 for AI Infra Loops',
    entityLabel: 'VectorForge AI',
    xp: 30,
    durationMins: 40,
    impactScore: 62,
    milestone: false,
    pinned: false,
  },
  {
    id: 'evt_06',
    date: '2026-12-04',
    timeLabel: '10:15',
    category: 'offer',
    title: 'Received Verbal Offer & Comp Breakdown',
    entityLabel: 'Atelier Labs',
    xp: 200,
    durationMins: 30,
    impactScore: 100,
    milestone: true,
    pinned: true,
    note: 'Base $178k + equity grant; preparing counter-offer benchmark.',
  },
  {
    id: 'evt_07',
    date: '2026-12-03',
    timeLabel: '15:00',
    category: 'search',
    title: 'Executed Saved Search: Remote Staff Go/TS',
    entityLabel: 'Faceted Search Workbench',
    xp: 10,
    durationMins: 15,
    impactScore: 28,
    milestone: false,
    pinned: false,
  },
];

const HEATMAP_PALETTE = ['#e2e8f0', '#c7d2fe', '#818cf8', '#4f46e5', '#312e81'] as const;

export const ActivityHistoryTimelinePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'timeline' | 'heatmap' | 'milestones' | 'insights' | 'table'>('timeline');
  const [events, setEvents] = useState<ActivityRecord[]>(INITIAL_EVENTS);
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newEntity, setNewEntity] = useState('');
  const [newCategory, setNewCategory] = useState<EventCategory>('application');
  const [newDuration, setNewDuration] = useState(30);
  const [weeklyTargetXp, setWeeklyTargetXp] = useState(350);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.entityLabel.toLowerCase().includes(q) ||
        (e.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [events, categoryFilter, searchQuery]);

  const summary = useMemo(() => {
    const totalXp = events.reduce((s, e) => s + e.xp, 0);
    const totalMins = events.reduce((s, e) => s + e.durationMins, 0);
    const milestones = events.filter((e) => e.milestone).length;
    const weeklyPct = Math.min(100, Math.round((totalXp / Math.max(1, weeklyTargetXp)) * 100));

    const byCat = new Map<EventCategory, { count: number; xp: number; mins: number }>();
    for (const ev of events) {
      const cur = byCat.get(ev.category) ?? { count: 0, xp: 0, mins: 0 };
      cur.count += 1;
      cur.xp += ev.xp;
      cur.mins += ev.durationMins;
      byCat.set(ev.category, cur);
    }

    const groupedByDate = new Map<string, ActivityRecord[]>();
    for (const ev of filteredEvents) {
      const arr = groupedByDate.get(ev.date) ?? [];
      arr.push(ev);
      groupedByDate.set(ev.date, arr);
    }

    return {
      totalXp,
      totalHours: Math.round((totalMins / 60) * 10) / 10,
      milestones,
      weeklyPct,
      categoryStats: [...byCat.entries()].sort((a, b) => b[1].xp - a[1].xp),
      groupedDays: [...groupedByDate.entries()].sort((a, b) => b[0].localeCompare(a[0])),
    };
  }, [events, filteredEvents, weeklyTargetXp]);

  const heatmapCells = useMemo(() => {
    const byDay = new Map<string, { events: number; xp: number }>();
    for (const ev of events) {
      const cur = byDay.get(ev.date) ?? { events: 0, xp: 0 };
      cur.events += 1;
      cur.xp += ev.xp;
      byDay.set(ev.date, cur);
    }

    const baseMs = Date.parse('2026-12-07T00:00:00Z');
    const cells: Array<{ date: string; events: number; xp: number; level: 0 | 1 | 2 | 3 | 4 }> = [];
    for (let i = 41; i >= 0; i -= 1) {
      const d = new Date(baseMs - i * 86_400_000).toISOString().slice(0, 10);
      const hit = byDay.get(d);
      const evCount = hit?.events ?? (i % 5 === 0 ? 1 : 0);
      const xpVal = hit?.xp ?? (i % 5 === 0 ? 35 : 0);
      const level: 0 | 1 | 2 | 3 | 4 =
        evCount === 0 ? 0 : xpVal >= 150 ? 4 : xpVal >= 90 ? 3 : xpVal >= 45 ? 2 : 1;
      cells.push({ date: d, events: evCount, xp: xpVal, level });
    }
    return cells;
  }, [events]);

  const handleLogEvent = () => {
    if (!newTitle.trim()) return;
    const xpMap: Record<EventCategory, number> = {
      application: 40,
      interview: 75,
      resume: 30,
      skill_prep: 50,
      outreach: 35,
      offer: 180,
      search: 10,
    };
    const next: ActivityRecord = {
      id: `evt_${Date.now()}`,
      date: '2026-12-07',
      timeLabel: 'Now',
      category: newCategory,
      title: newTitle.trim(),
      entityLabel: newEntity.trim() || 'Career Workspace',
      xp: xpMap[newCategory],
      durationMins: newDuration,
      impactScore: newCategory === 'offer' || newCategory === 'interview' ? 90 : 65,
      milestone: newCategory === 'offer',
      pinned: false,
    };
    setEvents((prev) => [next, ...prev]);
    setNewTitle('');
    setNewEntity('');
  };

  const tableColumns: TableColumn<ActivityRecord>[] = [
    { key: 'date', header: 'Date', render: (r) => <span>{r.date} {r.timeLabel}</span> },
    {
      key: 'category',
      header: 'Category',
      render: (r) => <Badge tone={r.category === 'offer' ? 'success' : r.category === 'interview' ? 'info' : 'neutral'}>{r.category}</Badge>,
    },
    {
      key: 'title',
      header: 'Activity',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.entityLabel}</div>
        </div>
      ),
    },
    { key: 'xp', header: 'XP', render: (r) => <strong>+{r.xp}</strong> },
    { key: 'durationMins', header: 'Duration', render: (r) => <span>{r.durationMins}m</span> },
    {
      key: 'milestone',
      header: 'Status',
      render: (r) => <StatusPill status={r.milestone ? 'completed' : 'active'} />,
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Career Activity History & Cadence</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Unified activity ledger across applications, interviews, outreach, prep sessions, and milestone achievements
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['timeline', 'heatmap', 'milestones', 'insights', 'table'] as const).map((tab) => (
            <Button key={tab} size="sm" variant={activeTab === tab ? 'primary' : 'secondary'} onClick={() => setActiveTab(tab)}>
              {tab === 'timeline'
                ? 'Chronological Feed'
                : tab === 'heatmap'
                  ? 'Cadence & Heatmap'
                  : tab === 'milestones'
                    ? `Milestones (${summary.milestones})`
                    : tab === 'insights'
                      ? 'Workflow Chains'
                      : 'Ledger Table'}
            </Button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <StatCard label="Total Activity XP" value={summary.totalXp} delta={`${summary.weeklyPct}% of ${weeklyTargetXp} XP target`} icon={<Flame size={18} />} />
        <StatCard label="Logged Focus Time" value={`${summary.totalHours}h`} delta={`Across ${events.length} career events`} icon={<Clock size={18} />} />
        <StatCard label="Milestones & Pinned" value={summary.milestones} delta={`${events.filter((e) => e.pinned).length} pinned highlights`} icon={<Award size={18} />} />
        <StatCard label="Active Streak" value="5 days" delta="Momentum accelerating (+18%)" icon={<Activity size={18} />} />
      </div>

      <Card>
        <CardHeader
          title="Log Activity & Filter Timeline"
          actions={
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Download size={14} />}
              onClick={() => {
                const blob = new Blob([JSON.stringify(filteredEvents, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'activity-timeline.json';
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Export Log
            </Button>
          }
        />
        <CardBody>
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as EventCategory)}
                style={{ padding: '7px 10px', borderRadius: 6 }}
              >
                <option value="application">Application</option>
                <option value="interview">Interview</option>
                <option value="outreach">Outreach</option>
                <option value="skill_prep">Skill Prep</option>
                <option value="resume">Resume</option>
                <option value="offer">Offer</option>
              </select>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Describe completed activity..."
                style={{ flex: 1, minWidth: 200, padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
              <input
                type="text"
                value={newEntity}
                onChange={(e) => setNewEntity(e.target.value)}
                placeholder="Company / role label..."
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
              <input
                type="number"
                min={5}
                max={360}
                value={newDuration}
                onChange={(e) => setNewDuration(Number(e.target.value))}
                style={{ width: 78, padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
              <Button size="sm" onClick={handleLogEvent} leftIcon={<Plus size={14} />}>
                Log Event
              </Button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search timeline events or notes..."
                style={{ flex: 1, minWidth: 200, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
              {(['all', 'application', 'interview', 'outreach', 'skill_prep', 'resume', 'offer'] as const).map((cat) => (
                <Button
                  key={cat}
                  size="sm"
                  variant={categoryFilter === cat ? 'primary' : 'ghost'}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat.replace('_', ' ')}
                </Button>
              ))}
            </div>
          </div>
        </CardBody>
      </Card>

      {activeTab === 'timeline' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {summary.groupedDays.map(([date, dayEvents]) => (
            <Card key={date}>
              <CardHeader
                title={date}
                subtitle={`${dayEvents.length} events · +${dayEvents.reduce((s, e) => s + e.xp, 0)} XP`}
              />
              <CardBody>
                <div style={{ display: 'grid', gap: 10 }}>
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid var(--border-subtle)',
                        alignItems: 'flex-start',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Badge tone={ev.category === 'offer' ? 'success' : ev.category === 'interview' ? 'info' : 'neutral'}>
                            {ev.category}
                          </Badge>
                          <strong>{ev.title}</strong>
                          {ev.milestone && <Badge tone="warning">Milestone</Badge>}
                          {ev.pinned && <Badge tone="info">Pinned</Badge>}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                          {ev.timeLabel} · {ev.entityLabel} · {ev.durationMins} mins · Impact {ev.impactScore}/100
                        </div>
                        {ev.note && (
                          <div style={{ fontSize: 12.5, marginTop: 6, padding: '6px 8px', background: 'var(--surface-muted)', borderRadius: 6 }}>
                            {ev.note}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Badge tone="success">+{ev.xp} XP</Badge>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setEvents((prev) =>
                              prev.map((item) => (item.id === ev.id ? { ...item, pinned: !item.pinned } : item))
                            )
                          }
                        >
                          <Pin size={13} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'heatmap' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="42-Day Activity Consistency Heatmap"
              subtitle="Daily effort intensity weighted by event volume and XP"
              actions={
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  Weekly XP Goal:
                  <input
                    type="number"
                    min={100}
                    max={2000}
                    step={50}
                    value={weeklyTargetXp}
                    onChange={(e) => setWeeklyTargetXp(Number(e.target.value))}
                    style={{ width: 70, padding: 4 }}
                  />
                </label>
              }
            />
            <CardBody>
              <svg width="100%" height={135} role="img" aria-label="Activity consistency heatmap">
                {heatmapCells.map((cell, idx) => {
                  const col = Math.floor(idx / 7);
                  const row = idx % 7;
                  const x = col * 26 + 12;
                  const y = row * 18 + 6;
                  return (
                    <rect
                      key={cell.date}
                      x={x}
                      y={y}
                      width={20}
                      height={14}
                      rx={3}
                      fill={HEATMAP_PALETTE[cell.level]}
                    >
                      <title>{`${cell.date}: ${cell.events} events, ${cell.xp} XP`}</title>
                    </rect>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Category Effort Breakdown" subtitle="XP and time allocation across career workflows" />
            <CardBody>
              <div style={{ display: 'grid', gap: 8 }}>
                {summary.categoryStats.map(([cat, st]) => (
                  <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Tag size={14} />
                      <strong style={{ textTransform: 'capitalize' }}>{cat.replace('_', ' ')}</strong>
                    </div>
                    <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
                      <span>{st.count} events</span>
                      <span>{st.mins} mins</span>
                      <Badge tone="info">+{st.xp} XP</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'milestones' && (
        <Card>
          <CardHeader title="Key Career Milestones & Highlights" subtitle="High-impact inflection points across your search" />
          <CardBody>
            <div style={{ display: 'grid', gap: 10 }}>
              {events
                .filter((e) => e.milestone || e.pinned)
                .map((m) => (
                  <div key={m.id} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <Sparkles size={16} />
                        <strong>{m.title}</strong>
                      </div>
                      <Badge tone="success">+{m.xp} XP</Badge>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {m.date} · {m.entityLabel}
                    </div>
                    {m.note && <div style={{ fontSize: 13, marginTop: 6 }}>{m.note}</div>}
                  </div>
                ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'insights' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="Weekly XP Velocity Comparison"
              subtitle="Category XP distribution plotted across active career workstreams"
            />
            <CardBody>
              <svg width="100%" height={Math.max(120, summary.categoryStats.length * 32 + 16)} role="img" aria-label="Category XP distribution">
                {summary.categoryStats.map(([cat, st], idx) => {
                  const maxXp = Math.max(1, ...summary.categoryStats.map(([, v]) => v.xp));
                  const barPct = Math.max(6, Math.round((st.xp / maxXp) * 58));
                  return (
                    <g key={cat} transform={`translate(0, ${idx * 32 + 8})`}>
                      <text x={4} y={16} fontSize={12} fill="currentColor">
                        {cat.replace('_', ' ')}
                      </text>
                      <rect x={125} y={4} width={`${barPct}%`} height={16} rx={4} fill="#4f46e5" />
                      <text x="80%" y={16} fontSize={12} fill="currentColor">
                        {st.xp} XP ({st.mins}m)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Entity Workflow Chains & Behavioral Diagnostics"
              subtitle="Correlated career steps grouped by target company or track"
            />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {events.slice(0, 4).map((ev) => (
                  <div
                    key={ev.id}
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
                      <strong>{ev.entityLabel}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Latest step: {ev.title} ({ev.category})
                      </div>
                    </div>
                    <Badge tone={ev.impactScore >= 80 ? 'success' : 'info'}>
                      Impact {ev.impactScore}/100
                    </Badge>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'table' && (
        <Card>
          <CardHeader title="Structured Activity Ledger" subtitle="Sortable audit-grade career activity log" />
          <CardBody>
            <DataTable columns={tableColumns} rows={filteredEvents} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}
    </div>
  );
};
