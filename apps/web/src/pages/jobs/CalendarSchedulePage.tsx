import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

export interface ScheduledCareerEvent {
  id: string;
  date: string; // YYYY-MM-DD
  timeLabel: string;
  title: string;
  company: string;
  kind: 'interview' | 'deadline' | 'placement_drive' | 'checkin';
}

const SAMPLE_EVENTS: ScheduledCareerEvent[] = [
  { id: 'ev-1', date: '2026-12-08', timeLabel: '10:00', title: 'Technical Screen', company: 'Stripe', kind: 'interview' },
  { id: 'ev-2', date: '2026-12-10', timeLabel: '23:59', title: 'Application Cutoff', company: 'Linear', kind: 'deadline' },
  { id: 'ev-3', date: '2026-12-12', timeLabel: '14:30', title: 'Campus Coding Test', company: 'Atlassian', kind: 'placement_drive' },
  { id: 'ev-4', date: '2026-12-15', timeLabel: '16:00', title: 'Mentor Check-In', company: 'Cohort Review', kind: 'checkin' },
  { id: 'ev-5', date: '2026-12-18', timeLabel: '11:30', title: 'System Design Loop', company: 'Cloudflare', kind: 'interview' },
];

const KIND_BADGE_COLORS: Record<ScheduledCareerEvent['kind'], { bg: string; fg: string }> = {
  interview: { bg: '#dbeafe', fg: '#1e40af' },
  deadline: { bg: '#fee2e2', fg: '#991b1b' },
  placement_drive: { bg: '#d1fae5', fg: '#065f46' },
  checkin: { bg: '#ede9fe', fg: '#5b21b6' },
};

export const CalendarSchedulePage: React.FC = () => {
  const [year, setYear] = useState(2026);
  const [monthIndex, setMonthIndex] = useState(11); // December (0-indexed)
  const [filterKind, setFilterKind] = useState<string>('all');

  const monthLabel = new Date(Date.UTC(year, monthIndex, 1)).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const gridCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const cells: Array<{ day: number | null; isoDate: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, isoDate: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(monthIndex + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, isoDate: `${year}-${mm}-${dd}` });
    }
    return cells;
  }, [year, monthIndex]);

  const visibleEvents = SAMPLE_EVENTS.filter((e) => filterKind === 'all' || e.kind === filterKind);

  const shiftMonth = (delta: number) => {
    const next = monthIndex + delta;
    if (next < 0) {
      setYear((y) => y - 1);
      setMonthIndex(11);
    } else if (next > 11) {
      setYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex(next);
    }
  };

  return (
    <Card>
      <CardHeader
        title={`Interview & Deadline Calendar — ${monthLabel}`}
        subtitle="Unified monthly timeline across interviews, job cutoffs, campus drives, and mentor check-ins"
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <select value={filterKind} onChange={(e) => setFilterKind(e.target.value)} style={{ padding: 6 }}>
              <option value="all">All Event Types</option>
              <option value="interview">Interviews</option>
              <option value="deadline">Deadlines</option>
              <option value="placement_drive">Placement Drives</option>
              <option value="checkin">Mentor Check-ins</option>
            </select>
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              <ChevronLeft size={16} />
            </button>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">
              <ChevronRight size={16} />
            </button>
          </div>
        }
      />
      <CardBody>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginBottom: 8, fontSize: 12, fontWeight: 700, opacity: 0.7 }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} style={{ textAlign: 'center' }}>{d}</div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(90px, 1fr))', gap: 6 }}>
          {gridCells.map((cell, idx) => {
            const events = cell.isoDate ? visibleEvents.filter((ev) => ev.date === cell.isoDate) : [];
            return (
              <div
                key={idx}
                style={{
                  minHeight: 88,
                  padding: 6,
                  borderRadius: 8,
                  border: '1px solid var(--jt-border, #e2e8f0)',
                  background: cell.day ? 'var(--jt-surface, #fff)' : 'rgba(148,163,184,0.08)',
                }}
              >
                {cell.day && (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{cell.day}</div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      {events.map((ev) => {
                        const tone = KIND_BADGE_COLORS[ev.kind];
                        return (
                          <div
                            key={ev.id}
                            style={{
                              padding: '3px 5px',
                              borderRadius: 5,
                              background: tone.bg,
                              color: tone.fg,
                              fontSize: 10.5,
                              fontWeight: 600,
                              lineHeight: 1.3,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                              <Clock size={9} />
                              <span>{ev.timeLabel} {ev.company}</span>
                            </div>
                            <div>{ev.title}</div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, opacity: 0.75 }}>
          <CalendarIcon size={14} />
          <span>Tip: Export individual interview rounds as .ics files from Interviews Prep.</span>
        </div>
      </CardBody>
    </Card>
  );
};
