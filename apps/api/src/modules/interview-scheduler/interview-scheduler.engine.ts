import type {
  AvailabilityWindowRow,
  BlackoutBlockRow,
  CandidateSlotSuggestion,
  LoopSessionRow,
  PrepCategory,
  SessionType,
} from './interview-scheduler.types.js';

interface PrepSpec {
  title: string;
  category: PrepCategory;
  hoursBefore: number;
  estimatedMinutes: number;
}

const PREP_CATALOG: Record<SessionType, readonly PrepSpec[]> = {
  recruiter_screen: [
    { title: 'Align 90-second pitch and role motivation', category: 'company_research', hoursBefore: 24, estimatedMinutes: 20 },
    { title: 'Confirm compensation expectations & timeline', category: 'company_research', hoursBefore: 12, estimatedMinutes: 15 },
  ],
  coding: [
    { title: 'Solve 2 timed algorithmic/concurrency exercises', category: 'coding_drill', hoursBefore: 48, estimatedMinutes: 60 },
    { title: 'Verify CoderPad/IDE setup and mic test', category: 'tech_setup', hoursBefore: 4, estimatedMinutes: 10 },
  ],
  system_design: [
    { title: 'Rehearse capacity estimation & storage trade-offs', category: 'system_design', hoursBefore: 48, estimatedMinutes: 45 },
    { title: 'Review distributed queuing, sharding, and caching patterns', category: 'system_design', hoursBefore: 20, estimatedMinutes: 40 },
  ],
  architecture_deep_dive: [
    { title: 'Prepare architecture diagram & failure modes of flagship project', category: 'system_design', hoursBefore: 48, estimatedMinutes: 50 },
    { title: 'Summarize 3 quantified latency/cost improvements', category: 'star_story', hoursBefore: 16, estimatedMinutes: 25 },
  ],
  behavioral: [
    { title: 'Select 5 STAR stories covering ownership and conflict', category: 'star_story', hoursBefore: 36, estimatedMinutes: 45 },
    { title: 'Prepare 3 incisive questions for the interviewer', category: 'company_research', hoursBefore: 12, estimatedMinutes: 15 },
  ],
  hiring_manager: [
    { title: 'Study engineering blog, product roadmap, and team charter', category: 'company_research', hoursBefore: 36, estimatedMinutes: 35 },
    { title: 'Outline 30/60/90-day onboarding thesis', category: 'star_story', hoursBefore: 16, estimatedMinutes: 30 },
  ],
  bar_raiser: [
    { title: 'Audit leadership & high-severity incident stories', category: 'star_story', hoursBefore: 48, estimatedMinutes: 50 },
    { title: 'Time-box responses to under 3 minutes with clear metrics', category: 'star_story', hoursBefore: 12, estimatedMinutes: 25 },
  ],
};

export function parseJsonStrings(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return [];
  }
}

export function addMinutesIso(startIso: string, minutes: number): string {
  const startMs = Date.parse(startIso);
  return new Date(startMs + minutes * 60_000).toISOString();
}

export function formatIcsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export class InterviewSchedulerEngine {
  detectSessionConflicts(params: {
    candidateStartIso: string;
    candidateEndIso: string;
    existingSessions: readonly LoopSessionRow[];
    blackouts: readonly BlackoutBlockRow[];
    bufferMinutes: number;
    maxDailySessions: number;
    ignoreSessionId?: string;
  }): {
    hasHardConflict: boolean;
    warnings: string[];
    sameDayCount: number;
  } {
    const startMs = Date.parse(params.candidateStartIso);
    const endMs = Date.parse(params.candidateEndIso);
    const bufferMs = params.bufferMinutes * 60_000;
    const targetDay = params.candidateStartIso.slice(0, 10);
    const warnings: string[] = [];
    let hasHardConflict = false;
    let sameDayCount = 0;

    for (const blk of params.blackouts) {
      const bStart = Date.parse(blk.start_iso);
      const bEnd = Date.parse(blk.end_iso);
      if (startMs < bEnd && endMs > bStart) {
        hasHardConflict = true;
        warnings.push(`Overlaps blackout block "${blk.title}"`);
      }
    }

    for (const sess of params.existingSessions) {
      if (sess.id === params.ignoreSessionId) continue;
      if (sess.status === 'cancelled') continue;

      if (sess.start_iso.slice(0, 10) === targetDay) {
        sameDayCount += 1;
      }

      const sStart = Date.parse(sess.start_iso);
      const sEnd = Date.parse(sess.end_iso);
      if (startMs < sEnd && endMs > sStart) {
        hasHardConflict = true;
        warnings.push(`Direct time conflict with "${sess.round_title}"`);
      } else if (startMs < sEnd + bufferMs && endMs + bufferMs > sStart) {
        warnings.push(
          `Violates ${params.bufferMinutes}m recovery buffer around "${sess.round_title}"`
        );
      }
    }

    if (sameDayCount >= params.maxDailySessions) {
      warnings.push(
        `Daily fatigue limit reached (${sameDayCount}/${params.maxDailySessions} sessions on ${targetDay})`
      );
    }

    return { hasHardConflict, warnings, sameDayCount };
  }

  findOptimalSlots(params: {
    rangeStartIso: string;
    rangeEndIso: string;
    durationMinutes: number;
    stepMinutes: number;
    maxResults: number;
    windows: readonly AvailabilityWindowRow[];
    existingSessions: readonly LoopSessionRow[];
    blackouts: readonly BlackoutBlockRow[];
  }): CandidateSlotSuggestion[] {
    const activeWindows = params.windows.filter((w) => w.is_active === 1);
    if (activeWindows.length === 0) return [];

    const startDayMs = Date.parse(`${params.rangeStartIso.slice(0, 10)}T00:00:00.000Z`);
    const endDayMs = Date.parse(`${params.rangeEndIso.slice(0, 10)}T23:59:59.000Z`);
    if (!Number.isFinite(startDayMs) || !Number.isFinite(endDayMs) || endDayMs < startDayMs) {
      return [];
    }

    const suggestions: CandidateSlotSuggestion[] = [];
    const maxDays = 21;

    for (let dayOffset = 0; dayOffset < maxDays; dayOffset += 1) {
      const dayMidnightMs = startDayMs + dayOffset * 86_400_000;
      if (dayMidnightMs > endDayMs) break;

      const dayDate = new Date(dayMidnightMs);
      const dayOfWeek = dayDate.getUTCDay();
      const dayIsoPrefix = dayDate.toISOString().slice(0, 10);

      const dayWindows = activeWindows.filter((w) => w.day_of_week === dayOfWeek);
      if (dayWindows.length === 0) continue;

      const existingSameDay = params.existingSessions.filter(
        (s) => s.status !== 'cancelled' && s.start_iso.slice(0, 10) === dayIsoPrefix
      ).length;

      for (const win of dayWindows) {
        if (existingSameDay >= win.max_daily_sessions) continue;

        for (
          let minute = win.start_minute_utc;
          minute + params.durationMinutes <= win.end_minute_utc;
          minute += params.stepMinutes
        ) {
          const slotStartMs = dayMidnightMs + minute * 60_000;
          const slotEndMs = slotStartMs + params.durationMinutes * 60_000;
          const slotStartIso = new Date(slotStartMs).toISOString();
          const slotEndIso = new Date(slotEndMs).toISOString();

          const conflict = this.detectSessionConflicts({
            candidateStartIso: slotStartIso,
            candidateEndIso: slotEndIso,
            existingSessions: params.existingSessions,
            blackouts: params.blackouts,
            bufferMinutes: win.buffer_minutes,
            maxDailySessions: win.max_daily_sessions,
          });

          if (!conflict.hasHardConflict && conflict.warnings.length === 0) {
            suggestions.push({
              startIso: slotStartIso,
              endIso: slotEndIso,
              dayOfWeek,
              dailyLoadAfterBooking: existingSameDay + 1,
              bufferProtected: true,
            });
            if (suggestions.length >= params.maxResults) {
              return suggestions;
            }
          }
        }
      }
    }

    return suggestions;
  }

  generatePrepTasksForSession(
    sessionType: SessionType,
    sessionStartIso: string
  ): Array<{ title: string; category: PrepCategory; dueIso: string; estimatedMinutes: number }> {
    const specs = PREP_CATALOG[sessionType] ?? [];
    const startMs = Date.parse(sessionStartIso);
    return specs.map((spec) => ({
      title: spec.title,
      category: spec.category,
      dueIso: new Date(startMs - spec.hoursBefore * 3_600_000).toISOString(),
      estimatedMinutes: spec.estimatedMinutes,
    }));
  }

  buildIcsCalendarFeed(
    sessions: readonly (LoopSessionRow & { company_name: string; role_title: string })[]
  ): string {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//JobTrack//InterviewSchedulerV2//EN',
      'CALSCALE:GREGORIAN',
    ];

    for (const s of sessions) {
      if (s.status === 'cancelled') continue;
      const summary = `${s.company_name}: ${s.round_title} (${s.role_title})`;
      const desc = `Interview Type: ${s.session_type}. Panelists: ${parseJsonStrings(s.panelists_json).join(', ') || 'TBD'}`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${s.id}@jobtrack.local`,
        `DTSTAMP:${formatIcsDate(s.created_at)}`,
        `DTSTART:${formatIcsDate(s.start_iso)}`,
        `DTEND:${formatIcsDate(s.end_iso)}`,
        `SUMMARY:${summary.replaceAll(',', '\\,')}`,
        `DESCRIPTION:${desc.replaceAll(',', '\\,')}`,
        `LOCATION:${(s.meeting_url ?? 'Video Call').replaceAll(',', '\\,')}`,
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  computeCrossTimezoneOverlap(params: {
    candidateOffsetHours: number;
    interviewerOffsetHours: number;
    workStartHour?: number;
    workEndHour?: number;
  }): {
    overlapMinutes: number;
    overlapStartUtcMinute: number;
    overlapEndUtcMinute: number;
  } | null {
    const startMin = (params.workStartHour ?? 9) * 60;
    const endMin = (params.workEndHour ?? 17) * 60;
    const candOffset = Math.round(params.candidateOffsetHours * 60);
    const intOffset = Math.round(params.interviewerOffsetHours * 60);

    const candStartUtc = startMin - candOffset;
    const candEndUtc = endMin - candOffset;
    const intStartUtc = startMin - intOffset;
    const intEndUtc = endMin - intOffset;

    let bestStart = 0;
    let bestEnd = 0;
    for (const shift of [-1440, 0, 1440]) {
      const s = Math.max(candStartUtc, intStartUtc + shift);
      const e = Math.min(candEndUtc, intEndUtc + shift);
      if (e - s > bestEnd - bestStart) {
        bestStart = s;
        bestEnd = e;
      }
    }

    if (bestEnd <= bestStart) return null;
    const normStart = ((bestStart % 1440) + 1440) % 1440;
    const duration = bestEnd - bestStart;
    return {
      overlapMinutes: duration,
      overlapStartUtcMinute: normStart,
      overlapEndUtcMinute: (normStart + duration) % 1440,
    };
  }
}
