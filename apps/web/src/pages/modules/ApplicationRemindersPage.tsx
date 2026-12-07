import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type ReminderTab = 'queue' | 'playbooks' | 'quiet' | 'analytics';
type Priority = 'low' | 'normal' | 'high' | 'urgent';
type ReminderStatus = 'pending' | 'snoozed' | 'completed' | 'dismissed' | 'overdue';

interface ReminderItem {
  id: string;
  companyName: string;
  roleTitle: string;
  reminderType: string;
  title: string;
  priority: Priority;
  urgencyScore: number;
  status: ReminderStatus;
  dueDate: string;
  recurrence: 'none' | 'daily' | 'every_3_days' | 'weekly';
  snoozeCount: number;
}

interface AdherenceTypeStat {
  reminderType: string;
  total: number;
  completed: number;
  overdue: number;
  avgUrgency: number;
  completionRatePct: number;
}

interface PlaybookSpec {
  id: string;
  name: string;
  stage: string;
  liftPct: number;
  stepsCount: number;
  description: string;
}

const PLAYBOOKS: PlaybookSpec[] = [
  {
    id: 'playbook_post_apply',
    name: 'High-Signal Post-Application Cadence',
    stage: 'applied',
    liftPct: 24,
    stepsCount: 3,
    description: 'Day 2 hiring manager ping, Day 7 recruiter status check, Day 14 stale pipeline triage.',
  },
  {
    id: 'playbook_interview_loop',
    name: 'Interview Loop Prep & Thank-You Sequence',
    stage: 'interviewing',
    liftPct: 18,
    stepsCount: 3,
    description: '48h prep audit, 24h tailored thank-you note, and Day 5 debrief timeline check-in.',
  },
  {
    id: 'playbook_offer_window',
    name: 'Offer Evaluation & Negotiation Countdown',
    stage: 'offer_received',
    liftPct: 31,
    stepsCount: 2,
    description: 'COLA total-comp audit checkpoint and written counter-offer delivery countdown.',
  },
];

const INITIAL_REMINDERS: ReminderItem[] = [
  {
    id: 'rem_1',
    companyName: 'Stripe',
    roleTitle: 'Senior Backend Engineer',
    reminderType: 'offer_expiry',
    title: 'Benchmark & COLA audit for Stripe offer before Friday deadline',
    priority: 'urgent',
    urgencyScore: 96,
    status: 'pending',
    dueDate: '2026-12-08',
    recurrence: 'none',
    snoozeCount: 0,
  },
  {
    id: 'rem_2',
    companyName: 'Anthropic',
    roleTitle: 'ML Systems Engineer',
    reminderType: 'interview_prep',
    title: '48h System Design & STAR Drill for Anthropic Panel',
    priority: 'high',
    urgencyScore: 84,
    status: 'pending',
    dueDate: '2026-12-09',
    recurrence: 'none',
    snoozeCount: 0,
  },
  {
    id: 'rem_3',
    companyName: 'Linear',
    roleTitle: 'Staff Product Engineer',
    reminderType: 'follow_up_due',
    title: '7-day polite recruiter check-in on take-home review',
    priority: 'normal',
    urgencyScore: 68,
    status: 'overdue',
    dueDate: '2026-12-06',
    recurrence: 'weekly',
    snoozeCount: 1,
  },
  {
    id: 'rem_4',
    companyName: 'Databricks',
    roleTitle: 'Senior Systems Engineer',
    reminderType: 'thank_you_note',
    title: 'Send tailored thank-you follow-up to Distributed Systems panel',
    priority: 'high',
    urgencyScore: 76,
    status: 'completed',
    dueDate: '2026-12-05',
    recurrence: 'none',
    snoozeCount: 0,
  },
];

export function ApplicationRemindersPage() {
  const [tab, setTab] = useState<ReminderTab>('queue');
  const [reminders, setReminders] = useState<ReminderItem[]>(INITIAL_REMINDERS);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('high');
  const [newDue, setNewDue] = useState('2026-12-10');
  const [newRecurrence, setNewRecurrence] = useState<ReminderItem['recurrence']>('none');
  const [newType, setNewType] = useState('follow_up_due');

  const [quietStart, setQuietStart] = useState(22);
  const [quietEnd, setQuietEnd] = useState(8);
  const [weekendDigestOnly, setWeekendDigestOnly] = useState(true);
  const [maxDailyAlerts, setMaxDailyAlerts] = useState(12);

  const [playbookCompany, setPlaybookCompany] = useState('Figma');
  const [playbookRole, setPlaybookRole] = useState('Senior Product Engineer');

  const filteredReminders = useMemo(() => {
    return reminders
      .filter((r) => statusFilter === 'all' || r.status === statusFilter)
      .sort((a, b) => b.urgencyScore - a.urgencyScore);
  }, [reminders, statusFilter]);

  const metrics = useMemo(() => {
    const active = reminders.filter((r) => r.status === 'pending' || r.status === 'overdue' || r.status === 'snoozed').length;
    const overdue = reminders.filter((r) => r.status === 'overdue').length;
    const completed = reminders.filter((r) => r.status === 'completed').length;
    const adherencePct = completed + overdue > 0 ? Math.round((completed / (completed + overdue)) * 100) : 100;
    return { active, overdue, completed, adherencePct };
  }, [reminders]);

  const forecast7Days = useMemo(() => {
    const dates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
    return dates.map((d) => ({
      date: d.slice(5),
      count: reminders.filter((r) => r.dueDate === d && r.status !== 'completed' && r.status !== 'dismissed').length,
    }));
  }, [reminders]);

  const adherenceByType = useMemo<AdherenceTypeStat[]>(() => {
    const map = new Map<string, { total: number; completed: number; overdue: number; urgSum: number }>();
    for (const r of reminders) {
      const entry = map.get(r.reminderType) ?? { total: 0, completed: 0, overdue: 0, urgSum: 0 };
      entry.total += 1;
      if (r.status === 'completed') entry.completed += 1;
      if (r.status === 'overdue') entry.overdue += 1;
      entry.urgSum += r.urgencyScore;
      map.set(r.reminderType, entry);
    }
    return Array.from(map.entries()).map(([reminderType, agg]) => ({
      reminderType,
      total: agg.total,
      completed: agg.completed,
      overdue: agg.overdue,
      avgUrgency: Math.round((agg.urgSum / Math.max(1, agg.total)) * 10) / 10,
      completionRatePct: Math.round((agg.completed / Math.max(1, agg.total)) * 100),
    }));
  }, [reminders]);

  const dailyDigestPreview = useMemo(() => {
    const active = reminders
      .filter((r) => r.status === 'pending' || r.status === 'overdue' || r.status === 'snoozed')
      .sort((a, b) => b.urgencyScore - a.urgencyScore);
    const lines = [
      `Daily Action Digest (${active.length} active items)`,
      ...active.map(
        (r) => `- [${r.priority.toUpperCase()} | ${r.urgencyScore}] ${r.companyName}: ${r.title} (Due ${r.dueDate})`
      ),
    ];
    return lines.join('\n');
  }, [reminders]);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const score = newPriority === 'urgent' ? 92 : newPriority === 'high' ? 78 : newPriority === 'normal' ? 54 : 30;
    const created: ReminderItem = {
      id: `rem_${Date.now()}`,
      companyName: newCompany.trim() || 'General',
      roleTitle: 'Target Role',
      reminderType: newType,
      title: newTitle.trim(),
      priority: newPriority,
      urgencyScore: score,
      status: 'pending',
      dueDate: newDue,
      recurrence: newRecurrence,
      snoozeCount: 0,
    };
    setReminders((prev) => [created, ...prev]);
    setNewTitle('');
    setNewCompany('');
  }

  function completeItem(id: string) {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'completed' } : r)));
  }

  function snoozeItem(id: string) {
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: 'snoozed', snoozeCount: r.snoozeCount + 1, urgencyScore: Math.min(100, r.urgencyScore + 4) }
          : r
      )
    );
  }

  function applyPlaybook(pb: PlaybookSpec) {
    const generated: ReminderItem = {
      id: `rem_${Date.now()}`,
      companyName: playbookCompany.trim() || 'Target Co',
      roleTitle: playbookRole.trim() || 'Engineer',
      reminderType: 'follow_up_due',
      title: `[${pb.name}] Kickoff step for ${playbookCompany}`,
      priority: pb.stage === 'offer_received' ? 'urgent' : 'high',
      urgencyScore: pb.stage === 'offer_received' ? 94 : 80,
      status: 'pending',
      dueDate: '2026-12-09',
      recurrence: 'none',
      snoozeCount: 0,
    };
    setReminders((prev) => [generated, ...prev]);
    setTab('queue');
  }

  function exportIcs() {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//JobTrack//Reminders//EN',
      ...reminders
        .filter((r) => r.status !== 'dismissed')
        .flatMap((r) => [
          'BEGIN:VEVENT',
          `UID:${r.id}@jobtrack.local`,
          `DTSTART:${r.dueDate.replaceAll('-', '')}T150000Z`,
          `SUMMARY:${r.companyName}: ${r.title}`,
          'END:VEVENT',
        ]),
      'END:VCALENDAR',
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'application-reminders.ics';
    a.click();
    URL.revokeObjectURL(url);
  }

  const columns: TableColumn<ReminderItem>[] = [
    {
      key: 'title',
      header: 'Reminder & Application',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.title}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            {r.companyName} · {r.roleTitle} · Due {r.dueDate}
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Urgency',
      render: (r) => (
        <Badge tone={r.priority === 'urgent' ? 'danger' : r.priority === 'high' ? 'warning' : 'info'}>
          {r.priority} ({r.urgencyScore})
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusPill
          status={r.status === 'completed' ? 'completed' : r.status === 'overdue' ? 'rejected' : 'scheduled'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        r.status === 'completed' ? (
          <span style={{ fontSize: 12, color: 'var(--success-text)' }}>Done</span>
        ) : (
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="sm" variant="secondary" onClick={() => snoozeItem(r.id)}>
              Snooze 24h
            </Button>
            <Button size="sm" onClick={() => completeItem(r.id)}>
              Complete
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Application Reminders & Follow-Up Cadence Engine"
          subtitle="Urgency-ranked action queue, quiet-hours delivery scheduler, cadence playbooks, and ICS calendar sync"
          actions={
            <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportIcs}>
              Export .ICS Calendar
            </Button>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'queue', label: 'Action Queue', icon: <Bell size={14} /> },
                  { id: 'playbooks', label: 'Cadence Playbooks', icon: <RefreshCw size={14} /> },
                  { id: 'quiet', label: 'Quiet Hours Policy', icon: <Sliders size={14} /> },
                  { id: 'analytics', label: 'Adherence & Forecast', icon: <Calendar size={14} /> },
                ] as const
              ).map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  variant={tab === item.id ? 'primary' : 'secondary'}
                  leftIcon={item.icon}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)' }}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="overdue">Overdue</option>
              <option value="snoozed">Snoozed</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        <StatCard label="Active Reminders" value={metrics.active} delta="Sorted by urgency decay score" />
        <StatCard label="Overdue Actions" value={metrics.overdue} delta={metrics.overdue > 0 ? 'Immediate follow-up recommended' : 'Zero overdue'} />
        <StatCard label="Completed Actions" value={metrics.completed} delta="Follow-up response lift active" />
        <StatCard label="On-Time Adherence" value={`${metrics.adherencePct}%`} delta={`Quiet hours ${quietStart}:00-${quietEnd}:00`} />
      </div>

      {tab === 'queue' && (
        <Card>
          <CardHeader title="Priority Action Queue" subtitle="Create custom reminders or resolve urgency-ranked follow-ups" />
          <CardBody>
            <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 16, alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Company</label>
                <input value={newCompany} onChange={(e) => setNewCompany(e.target.value)} placeholder="e.g. Vercel" style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Reminder Title</label>
                <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Send follow-up email..." style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Priority</label>
                <select value={newPriority} onChange={(e) => setNewPriority(e.target.value as Priority)} style={{ width: '100%', padding: 7 }}>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Type</label>
                <select value={newType} onChange={(e) => setNewType(e.target.value)} style={{ width: '100%', padding: 7 }}>
                  <option value="follow_up_due">Follow-Up</option>
                  <option value="interview_prep">Interview Prep</option>
                  <option value="thank_you_note">Thank-You Note</option>
                  <option value="application_deadline">Deadline</option>
                  <option value="offer_expiry">Offer Expiry</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Recurrence</label>
                <select
                  value={newRecurrence}
                  onChange={(e) => setNewRecurrence(e.target.value as ReminderItem['recurrence'])}
                  style={{ width: '100%', padding: 7 }}
                >
                  <option value="none">One-time</option>
                  <option value="daily">Daily</option>
                  <option value="every_3_days">Every 3 Days</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Due Date</label>
                <input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>Add Reminder</Button>
            </form>

            <DataTable columns={columns} rows={filteredReminders} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {tab === 'playbooks' && (
        <Card>
          <CardHeader title="Automated Follow-Up Cadence Playbooks" subtitle="Apply multi-step sequences tailored to application stage" />
          <CardBody>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
              <input value={playbookCompany} onChange={(e) => setPlaybookCompany(e.target.value)} placeholder="Target Company" style={{ padding: 7, minWidth: 180 }} />
              <input value={playbookRole} onChange={(e) => setPlaybookRole(e.target.value)} placeholder="Target Role" style={{ padding: 7, minWidth: 200 }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {PLAYBOOKS.map((pb) => (
                <div key={pb.id} style={{ padding: 14, borderRadius: 8, border: '1px solid var(--border-default)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{pb.name}</strong>
                    <Badge tone="success">+{pb.liftPct}% lift</Badge>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{pb.description}</div>
                  <div style={{ fontSize: 12 }}>Stage: <strong>{pb.stage}</strong> · {pb.stepsCount} checkpoints</div>
                  <Button size="sm" onClick={() => applyPlaybook(pb)}>Apply to {playbookCompany}</Button>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {tab === 'quiet' && (
        <Card>
          <CardHeader title="Quiet Hours & Notification Fatigue Guardrails" subtitle="Automatically defer alerts outside active hours and batch weekend digests" />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Quiet Start Hour (UTC)</label>
                <input type="number" min={0} max={23} value={quietStart} onChange={(e) => setQuietStart(Number(e.target.value))} style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Quiet End Hour (UTC)</label>
                <input type="number" min={0} max={23} value={quietEnd} onChange={(e) => setQuietEnd(Number(e.target.value))} style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Max Daily Alerts</label>
                <input type="number" min={1} max={50} value={maxDailyAlerts} onChange={(e) => setMaxDailyAlerts(Number(e.target.value))} style={{ width: '100%', padding: 7 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input id="wknd" type="checkbox" checked={weekendDigestOnly} onChange={(e) => setWeekendDigestOnly(e.target.checked)} />
                <label htmlFor="wknd" style={{ fontSize: 13 }}>Batch Weekend Alerts into Monday Digest</label>
              </div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--success-text)' }}>
              <CheckCircle2 size={15} /> Quiet policy active: {quietStart}:00–{quietEnd}:00 UTC ({maxDailyAlerts} max alerts/day).
            </div>
          </CardBody>
        </Card>
      )}

      {tab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader title="7-Day Reminder Workload Forecast" subtitle="Upcoming scheduled actions across active applications" />
            <CardBody>
              <svg viewBox="0 0 560 180" style={{ width: '100%', height: 180 }} role="img" aria-label="7-day reminder workload chart">
                <line x1={35} y1={145} x2={540} y2={145} stroke="#cbd5e1" />
                {forecast7Days.map((day, idx) => {
                  const maxC = Math.max(1, ...forecast7Days.map((d) => d.count));
                  const x = 55 + idx * 70;
                  const h = (day.count / maxC) * 105;
                  return (
                    <g key={day.date}>
                      <rect x={x} y={145 - h} width={36} height={Math.max(4, h)} rx={5} fill="#4f46e5" opacity={0.85} />
                      <text x={x + 18} y={163} fontSize={11} textAnchor="middle" fill="currentColor">{day.date}</text>
                      <text x={x + 18} y={138 - h} fontSize={11} textAnchor="middle" fill="currentColor">{day.count}</text>
                    </g>
                  );
                })}
              </svg>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--text-muted)', marginTop: 8 }}>
                <Clock size={14} /> On-time completion rate: {metrics.adherencePct}% across {reminders.length} tracked checkpoints.
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Adherence Breakdown by Trigger Type & Digest Preview" subtitle="Completion rate, urgency averages, and daily digest preview" />
            <CardBody>
              <div style={{ marginBottom: 16 }}>
                <DataTable
                  columns={[
                    { key: 'type', header: 'Reminder Type', render: (s) => <strong>{s.reminderType.replace(/_/g, ' ')}</strong> },
                    { key: 'total', header: 'Total', render: (s) => s.total },
                    { key: 'completed', header: 'Completed', render: (s) => s.completed },
                    { key: 'overdue', header: 'Overdue', render: (s) => s.overdue },
                    { key: 'avgUrgency', header: 'Avg Urgency', render: (s) => s.avgUrgency },
                    {
                      key: 'rate',
                      header: 'Completion Rate',
                      render: (s) => <Badge tone={s.completionRatePct >= 50 ? 'success' : 'warning'}>{s.completionRatePct}%</Badge>,
                    },
                  ]}
                  rows={adherenceByType}
                  rowKey={(s) => s.reminderType}
                />
              </div>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>Daily Digest Markdown Preview</label>
              <textarea
                readOnly
                rows={5}
                value={dailyDigestPreview}
                style={{ width: '100%', padding: 10, fontFamily: 'var(--font-mono)', fontSize: 12, borderRadius: 8 }}
              />
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
