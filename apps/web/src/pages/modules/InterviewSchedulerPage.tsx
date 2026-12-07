import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Shield,
  Users,
  Video,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type SessionType =
  | 'recruiter_screen'
  | 'coding'
  | 'system_design'
  | 'architecture_deep_dive'
  | 'behavioral'
  | 'hiring_manager';

interface ScheduledSession {
  id: string;
  companyName: string;
  roundTitle: string;
  sessionType: SessionType;
  dateStr: string;
  startHour: number;
  durationMinutes: number;
  panelists: string[];
  status: 'scheduled' | 'confirmed' | 'completed';
}

interface PrepChecklistItem {
  id: string;
  sessionId: string;
  companyName: string;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
}

const INITIAL_SESSIONS: ScheduledSession[] = [
  {
    id: 'int_01',
    companyName: 'Linear',
    roundTitle: 'Distributed Architecture Deep Dive',
    sessionType: 'architecture_deep_dive',
    dateStr: '2026-12-10',
    startHour: 10,
    durationMinutes: 60,
    panelists: ['Karri S.', 'Staff Infra Lead'],
    status: 'confirmed',
  },
  {
    id: 'int_02',
    companyName: 'Linear',
    roundTitle: 'Hiring Manager Alignment',
    sessionType: 'hiring_manager',
    dateStr: '2026-12-10',
    startHour: 13,
    durationMinutes: 45,
    panelists: ['VP Engineering'],
    status: 'confirmed',
  },
  {
    id: 'int_03',
    companyName: 'Stripe',
    roundTitle: 'Ledger Concurrency Coding Screen',
    sessionType: 'coding',
    dateStr: '2026-12-11',
    startHour: 11,
    durationMinutes: 60,
    panelists: ['Senior Payments Eng'],
    status: 'scheduled',
  },
  {
    id: 'int_04',
    companyName: 'Anthropic',
    roundTitle: 'Recruiter Intro & Scope Calibration',
    sessionType: 'recruiter_screen',
    dateStr: '2026-12-12',
    startHour: 9,
    durationMinutes: 30,
    panelists: ['Tech Recruiter'],
    status: 'confirmed',
  },
];

const INITIAL_PREP: PrepChecklistItem[] = [
  { id: 'rem_i1', sessionId: 'int_01', companyName: 'Linear', title: 'Prepare multi-region outbox diagram & failure trade-offs', estimatedMinutes: 45, completed: true },
  { id: 'rem_i2', sessionId: 'int_02', companyName: 'Linear', title: 'Draft 30/60/90-day onboarding thesis', estimatedMinutes: 30, completed: false },
  { id: 'rem_i3', sessionId: 'int_03', companyName: 'Stripe', title: 'Complete 2 idempotent state-machine coding drills', estimatedMinutes: 60, completed: false },
];

export function InterviewSchedulerPage() {
  const [activeTab, setActiveTab] = useState<'schedule' | 'slots' | 'prep' | 'debriefs'>('schedule');
  const [sessions, setSessions] = useState<ScheduledSession[]>(INITIAL_SESSIONS);
  const [prepTasks, setPrepTasks] = useState<PrepChecklistItem[]>(INITIAL_PREP);
  const [bufferMinutes, setBufferMinutes] = useState(20);
  const [maxPerDay, setMaxPerDay] = useState(3);
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [newCompany, setNewCompany] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<SessionType>('system_design');
  const [newDate, setNewDate] = useState('2026-12-14');
  const [newHour, setNewHour] = useState(14);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [debriefs, setDebriefs] = useState<
    Array<{
      id: string;
      companyName: string;
      roundTitle: string;
      selfRating: number;
      signal: 'strong_yes' | 'yes' | 'mixed' | 'no';
      wentWell: string;
      gaps: string;
    }>
  >([
    {
      id: 'nte_01',
      companyName: 'Linear',
      roundTitle: 'Distributed Architecture Deep Dive',
      selfRating: 5,
      signal: 'strong_yes',
      wentWell: 'Walked through outbox partitioning & idempotency invariants clearly.',
      gaps: 'Could tighten back-of-the-envelope storage sizing speed.',
    },
    {
      id: 'nte_02',
      companyName: 'Stripe',
      roundTitle: 'Ledger Concurrency Coding Screen',
      selfRating: 4,
      signal: 'yes',
      wentWell: 'Passed all concurrency lock edge cases with clean tests.',
      gaps: 'Watch clock on final 5-minute refactor.',
    },
  ]);
  const [debriefRound, setDebriefRound] = useState('Hiring Manager Alignment');
  const [debriefRating, setDebriefRating] = useState(4);
  const [debriefSignal, setDebriefSignal] = useState<'strong_yes' | 'yes' | 'mixed' | 'no'>('yes');
  const [debriefWentWell, setDebriefWentWell] = useState('');
  const [debriefGaps, setDebriefGaps] = useState('');
  const [interviewerOffset, setInterviewerOffset] = useState(-5);
  const [candidateOffset, setCandidateOffset] = useState(-8);

  const tzOverlap = useMemo(() => {
    const candStart = 9 * 60 - candidateOffset * 60;
    const candEnd = 17 * 60 - candidateOffset * 60;
    const intStart = 9 * 60 - interviewerOffset * 60;
    const intEnd = 17 * 60 - interviewerOffset * 60;
    const s = Math.max(candStart, intStart);
    const e = Math.min(candEnd, intEnd);
    if (e <= s) return null;
    const fmt = (m: number) => {
      const w = ((m % 1440) + 1440) % 1440;
      return `${String(Math.floor(w / 60)).padStart(2, '0')}:${String(w % 60).padStart(2, '0')}`;
    };
    return {
      minutes: e - s,
      utcWindow: `${fmt(s)} - ${fmt(e)} UTC`,
      candWindow: `${fmt(s + candidateOffset * 60)} - ${fmt(e + candidateOffset * 60)} Local`,
    };
  }, [candidateOffset, interviewerOffset]);

  function handleAddDebrief(e: FormEvent) {
    e.preventDefault();
    if (!debriefWentWell.trim()) return;
    setDebriefs((prev) => [
      {
        id: `nte_${Date.now()}`,
        companyName: newCompany.trim() || 'Active Loop',
        roundTitle: debriefRound,
        selfRating: debriefRating,
        signal: debriefSignal,
        wentWell: debriefWentWell.trim(),
        gaps: debriefGaps.trim() || 'None noted',
      },
      ...prev,
    ]);
    setDebriefWentWell('');
    setDebriefGaps('');
  }

  const optimalSlots = useMemo(() => {
    const candidateDates = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14', '2026-12-15'];
    const candidateHours = [9, 10, 11, 13, 14, 15, 16];
    const slots: Array<{ dateStr: string; startHour: number; load: number }> = [];

    for (const d of candidateDates) {
      const sameDay = sessions.filter((s) => s.dateStr === d);
      if (sameDay.length >= maxPerDay) continue;

      for (const h of candidateHours) {
        const slotStartMin = h * 60;
        const slotEndMin = slotStartMin + 60;
        const collides = sameDay.some((s) => {
          const sStart = s.startHour * 60;
          const sEnd = sStart + s.durationMinutes;
          return slotStartMin < sEnd + bufferMinutes && slotEndMin + bufferMinutes > sStart;
        });
        if (!collides) {
          slots.push({ dateStr: d, startHour: h, load: sameDay.length + 1 });
        }
      }
    }
    return slots.slice(0, 12);
  }, [sessions, bufferMinutes, maxPerDay]);

  const dailyLoadChart = useMemo(() => {
    const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14', '2026-12-15'];
    return days.map((d) => ({
      date: d.slice(5),
      count: sessions.filter((s) => s.dateStr === d).length,
      minutes: sessions.filter((s) => s.dateStr === d).reduce((acc, s) => acc + s.durationMinutes, 0),
    }));
  }, [sessions]);

  function handleAddSession(e: FormEvent) {
    e.preventDefault();
    setConflictMsg(null);
    if (!newCompany.trim() || !newTitle.trim()) return;

    const sameDay = sessions.filter((s) => s.dateStr === newDate);
    if (sameDay.length >= maxPerDay) {
      setConflictMsg(`Fatigue limit (${maxPerDay}/day) reached for ${newDate}. Pick another date.`);
      return;
    }

    const startMin = newHour * 60;
    const endMin = startMin + 60;
    const collision = sameDay.find((s) => {
      const sStart = s.startHour * 60;
      const sEnd = sStart + s.durationMinutes;
      return startMin < sEnd + bufferMinutes && endMin + bufferMinutes > sStart;
    });

    if (collision) {
      setConflictMsg(
        `Conflict/buffer violation (${bufferMinutes}m) with "${collision.roundTitle}" at ${collision.startHour}:00.`
      );
      return;
    }

    const id = `int_${Date.now()}`;
    setSessions((prev) => [
      ...prev,
      {
        id,
        companyName: newCompany.trim(),
        roundTitle: newTitle.trim(),
        sessionType: newType,
        dateStr: newDate,
        startHour: newHour,
        durationMinutes: 60,
        panelists: ['Hiring Panel'],
        status: 'scheduled',
      },
    ]);
    setPrepTasks((prev) => [
      {
        id: `rem_${Date.now()}`,
        sessionId: id,
        companyName: newCompany.trim(),
        title: `Complete ${newType.replace('_', ' ')} preparation checklist for ${newCompany.trim()}`,
        estimatedMinutes: 45,
        completed: false,
      },
      ...prev,
    ]);
    setNewCompany('');
    setNewTitle('');
  }

  function exportIcs() {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//JobTrack//InterviewScheduler//EN',
    ];
    for (const s of sessions) {
      const dtStart = `${s.dateStr.replaceAll('-', '')}T${String(s.startHour).padStart(2, '0')}0000Z`;
      const endHour = s.startHour + Math.ceil(s.durationMinutes / 60);
      const dtEnd = `${s.dateStr.replaceAll('-', '')}T${String(endHour).padStart(2, '0')}0000Z`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${s.id}@jobtrack.local`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:${s.companyName} - ${s.roundTitle}`,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jobtrack-interviews.ics';
    link.click();
    URL.revokeObjectURL(url);
  }

  const sessionColumns: TableColumn<ScheduledSession>[] = [
    {
      key: 'when',
      header: 'Date & Time',
      render: (row) => (
        <div>
          <strong>{row.dateStr}</strong>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {String(row.startHour).padStart(2, '0')}:00 ({row.durationMinutes}m)
          </div>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Interview Round',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.companyName} — {row.roundTitle}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {row.sessionType.replace('_', ' ')} · {row.panelists.join(', ')}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusPill status={row.status} />,
    },
  ];

  const completedPrep = prepTasks.filter((p) => p.completed).length;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={22} />
            Interview Scheduling Console
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Conflict-free slot optimization, buffer & fatigue protection, auto-generated prep cadences, and ICS export
          </p>
        </div>
        <Button variant="secondary" leftIcon={<Download size={15} />} onClick={exportIcs}>
          Export .ICS Calendar
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard label="Scheduled Rounds" value={sessions.length} delta={`${timezone}`} icon={<Video size={18} />} />
        <StatCard label="Open Conflict-Free Slots" value={optimalSlots.length} delta={`${bufferMinutes}m buffer enforced`} icon={<Clock size={18} />} />
        <StatCard label="Prep Tasks Done" value={`${completedPrep}/${prepTasks.length}`} delta="Auto-generated by round type" icon={<CheckCircle2 size={18} />} />
        <StatCard label="Daily Fatigue Cap" value={`${maxPerDay}/day`} delta="Prevents back-to-back burnout" icon={<Shield size={18} />} />
      </div>

      {conflictMsg && (
        <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fee2e2', color: '#991b1b', fontSize: 13 }}>
          {conflictMsg}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button size="sm" variant={activeTab === 'schedule' ? 'primary' : 'secondary'} onClick={() => setActiveTab('schedule')}>
          Loops & Schedule
        </Button>
        <Button size="sm" variant={activeTab === 'slots' ? 'primary' : 'secondary'} onClick={() => setActiveTab('slots')}>
          Optimal Slot Finder ({optimalSlots.length})
        </Button>
        <Button size="sm" variant={activeTab === 'prep' ? 'primary' : 'secondary'} onClick={() => setActiveTab('prep')}>
          Prep Cadence ({prepTasks.length})
        </Button>
        <Button size="sm" variant={activeTab === 'debriefs' ? 'primary' : 'secondary'} onClick={() => setActiveTab('debriefs')}>
          Debriefs & Signals ({debriefs.length})
        </Button>
      </div>

      {activeTab === 'schedule' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Book New Interview Round" subtitle="Validates buffer minutes and daily fatigue cap before confirming" />
            <CardBody>
              <form onSubmit={handleAddSession} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="Company"
                  style={{ flex: 1, minWidth: 140, padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Round title"
                  style={{ flex: 1.5, minWidth: 180, padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as SessionType)}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                >
                  <option value="recruiter_screen">Recruiter Screen</option>
                  <option value="coding">Coding</option>
                  <option value="system_design">System Design</option>
                  <option value="architecture_deep_dive">Architecture Deep Dive</option>
                  <option value="behavioral">Behavioral</option>
                  <option value="hiring_manager">Hiring Manager</option>
                </select>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <input
                  type="number"
                  min={8}
                  max={19}
                  value={newHour}
                  onChange={(e) => setNewHour(Number(e.target.value) || 10)}
                  style={{ width: 70, padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db' }}
                />
                <Button type="submit" leftIcon={<Plus size={15} />}>Schedule</Button>
              </form>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 16 }}>
            <Card>
              <CardHeader title="Upcoming Interview Sessions" subtitle="Sorted chronologically" />
              <CardBody>
                <DataTable columns={sessionColumns} rows={sessions} rowKey={(r) => r.id} />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Daily Interview Load" subtitle="Minutes scheduled per day" />
              <CardBody>
                <svg viewBox="0 0 320 180" style={{ width: '100%', height: 180 }}>
                  {dailyLoadChart.map((d, idx) => {
                    const h = Math.min(120, Math.round(d.minutes * 0.8));
                    const x = 18 + idx * 60;
                    const y = 140 - h;
                    return (
                      <g key={d.date}>
                        <rect x={x} y={y} width={38} height={h} rx={5} fill="#0891b2" />
                        <text x={x + 19} y={y - 6} textAnchor="middle" fontSize={11} fill="#111827">
                          {d.minutes}m
                        </text>
                        <text x={x + 19} y={160} textAnchor="middle" fontSize={10.5} fill="#4b5563">
                          {d.date}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'slots' && (
        <Card>
          <CardHeader title="Optimal Conflict-Free Slot Suggestions" subtitle="Adjust buffer and daily max constraints" />
          <CardBody>
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
              <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                Timezone:
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid #d1d5db' }}
                >
                  <option value="America/Los_Angeles">America/Los_Angeles</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="UTC">UTC</option>
                  <option value="Europe/London">Europe/London</option>
                </select>
              </label>
              <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                Buffer (min):
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={bufferMinutes}
                  onChange={(e) => setBufferMinutes(Number(e.target.value) || 0)}
                  style={{ width: 70, padding: '6px 8px', borderRadius: 6, border: '1px solid #d1d5db' }}
                />
              </label>
              <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                Max/day:
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={maxPerDay}
                  onChange={(e) => setMaxPerDay(Number(e.target.value) || 2)}
                  style={{ width: 60, padding: '6px 8px', borderRadius: 6, border: '1px solid #d1d5db' }}
                />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              {optimalSlots.map((slot) => (
                <div
                  key={`${slot.dateStr}-${slot.startHour}`}
                  style={{ padding: 10, borderRadius: 8, border: '1px solid #e5e7eb', display: 'grid', gap: 4 }}
                >
                  <strong>{slot.dateStr}</strong>
                  <span style={{ fontSize: 13 }}>{String(slot.startHour).padStart(2, '0')}:00 – {String(slot.startHour + 1).padStart(2, '0')}:00</span>
                  <Badge tone="success">Load {slot.load}/{maxPerDay}</Badge>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e5e7eb', display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13 }}>Cross-Timezone Working Overlap:</strong>
              <label style={{ fontSize: 12.5 }}>
                Your UTC Offset:
                <input type="number" step={0.5} value={candidateOffset} onChange={(e) => setCandidateOffset(Number(e.target.value) || 0)} style={{ width: 65, marginLeft: 6, padding: 4 }} />
              </label>
              <label style={{ fontSize: 12.5 }}>
                Panelist UTC Offset:
                <input type="number" step={0.5} value={interviewerOffset} onChange={(e) => setInterviewerOffset(Number(e.target.value) || 0)} style={{ width: 65, marginLeft: 6, padding: 4 }} />
              </label>
              {tzOverlap ? (
                <Badge tone="info">{tzOverlap.minutes}m overlap ({tzOverlap.candWindow} / {tzOverlap.utcWindow})</Badge>
              ) : (
                <Badge tone="warning">No 9-to-5 overlap</Badge>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'prep' && (
        <Card>
          <CardHeader title="Interview Preparation Cadence" subtitle="Tasks automatically synthesized from round type" />
          <CardBody>
            <div style={{ display: 'grid', gap: 10 }}>
              {prepTasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid #e5e7eb',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, textDecoration: task.completed ? 'line-through' : 'none' }}>
                      {task.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {task.companyName} · {task.estimatedMinutes} min
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={task.completed ? 'secondary' : 'primary'}
                    onClick={() =>
                      setPrepTasks((prev) =>
                        prev.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t))
                      )
                    }
                  >
                    {task.completed ? 'Completed' : 'Mark Done'}
                  </Button>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'debriefs' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Log Post-Interview Debrief" subtitle="Capture signal calibration and follow-up actions immediately after each round" />
            <CardBody>
              <form onSubmit={handleAddDebrief} style={{ display: 'grid', gridTemplateColumns: '1fr 110px 130px 1.5fr 1fr auto', gap: 10 }}>
                <input value={debriefRound} onChange={(e) => setDebriefRound(e.target.value)} placeholder="Round title" style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                <input type="number" min={1} max={5} value={debriefRating} onChange={(e) => setDebriefRating(Number(e.target.value) || 4)} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} title="Self rating 1-5" />
                <select value={debriefSignal} onChange={(e) => setDebriefSignal(e.target.value as 'strong_yes' | 'yes' | 'mixed' | 'no')} style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }}>
                  <option value="strong_yes">Strong Yes</option>
                  <option value="yes">Yes</option>
                  <option value="mixed">Mixed</option>
                  <option value="no">No</option>
                </select>
                <input value={debriefWentWell} onChange={(e) => setDebriefWentWell(e.target.value)} placeholder="What went well" style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                <input value={debriefGaps} onChange={(e) => setDebriefGaps(e.target.value)} placeholder="Follow-up / gaps" style={{ padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
                <Button type="submit" leftIcon={<Plus size={15} />}>Log Debrief</Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Debrief Signal History" subtitle="Self-rating and perceived hiring committee signal" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {debriefs.map((d) => (
                  <div key={d.id} style={{ padding: 12, borderRadius: 8, border: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{d.companyName} — {d.roundTitle}</div>
                      <div style={{ fontSize: 12.5, color: '#059669', marginTop: 3 }}>Strengths: {d.wentWell}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Gaps: {d.gaps}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Badge tone="info">{d.selfRating}/5</Badge>
                      <Badge tone={d.signal === 'strong_yes' || d.signal === 'yes' ? 'success' : 'warning'}>{d.signal.replace('_', ' ')}</Badge>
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
