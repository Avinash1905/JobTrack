import { addDays, nowIso } from '@jobtrack/shared';
import type {
  DeliveryChannel,
  QuietWindowsRow,
  ReminderInstanceRecord,
  ReminderPriority,
  ReminderStatus,
  ReminderType,
} from './app-reminders.types.js';

export interface PlaybookStepSpec {
  offsetDays: number;
  reminderType: ReminderType;
  titleTemplate: string;
  descriptionTemplate: string;
  priority: ReminderPriority;
  channels: DeliveryChannel[];
}

export interface PlaybookSpec {
  id: string;
  name: string;
  description: string;
  targetStage: string;
  estimatedLiftPct: number;
  steps: readonly PlaybookStepSpec[];
}

export const REMINDER_PLAYBOOK_CATALOG: readonly PlaybookSpec[] = [
  {
    id: 'playbook_post_apply',
    name: 'High-Signal Post-Application Cadence',
    description: '3-touch follow-up cadence after applying (Day 2 outreach, Day 7 check-in, Day 14 stale triage).',
    targetStage: 'applied',
    estimatedLiftPct: 24,
    steps: [
      {
        offsetDays: 2,
        reminderType: 'follow_up_due',
        titleTemplate: 'Referral / hiring manager ping for {{company}}',
        descriptionTemplate: 'Send concise 3-sentence alignment note for {{role}}.',
        priority: 'normal',
        channels: ['in_app'],
      },
      {
        offsetDays: 7,
        reminderType: 'follow_up_due',
        titleTemplate: '7-day status follow-up: {{company}} ({{role}})',
        descriptionTemplate: 'Check status with recruiter and share portfolio or project link.',
        priority: 'high',
        channels: ['in_app', 'email'],
      },
      {
        offsetDays: 14,
        reminderType: 'stage_sla_stale',
        titleTemplate: '14-day stale pipeline triage: {{company}}',
        descriptionTemplate: 'Close loop or archive stale lead to keep focus on high-probability loops.',
        priority: 'low',
        channels: ['in_app'],
      },
    ],
  },
  {
    id: 'playbook_interview_loop',
    name: 'Interview Loop Prep & Thank-You Sequence',
    description: 'Pre-interview prep audit, post-interview thank-you note, and debrief check-in.',
    targetStage: 'interviewing',
    estimatedLiftPct: 18,
    steps: [
      {
        offsetDays: 0,
        reminderType: 'interview_prep',
        titleTemplate: 'Prep audit & STAR drill: {{company}} {{role}}',
        descriptionTemplate: 'Review role rubric, architecture trade-offs, and 3 clarifying questions.',
        priority: 'high',
        channels: ['in_app', 'email'],
      },
      {
        offsetDays: 1,
        reminderType: 'thank_you_note',
        titleTemplate: 'Send tailored thank-you note to {{company}} panel',
        descriptionTemplate: 'Reference one concrete topic discussed in the {{role}} interview.',
        priority: 'high',
        channels: ['in_app'],
      },
      {
        offsetDays: 5,
        reminderType: 'follow_up_due',
        titleTemplate: 'Debrief timeline check-in: {{company}}',
        descriptionTemplate: 'Follow up politely on hiring committee decision window.',
        priority: 'normal',
        channels: ['in_app', 'email'],
      },
    ],
  },
  {
    id: 'playbook_offer_window',
    name: 'Offer Evaluation & Negotiation Countdown',
    description: 'Protects offer deadlines with COLA benchmark audit and structured counter-offer checkpoint.',
    targetStage: 'offer_received',
    estimatedLiftPct: 31,
    steps: [
      {
        offsetDays: 1,
        reminderType: 'offer_expiry',
        titleTemplate: 'Total comp & COLA audit for {{company}} offer',
        descriptionTemplate: 'Compare 4-year vesting, tax, and market P75 bands for {{role}}.',
        priority: 'urgent',
        channels: ['in_app', 'email'],
      },
      {
        offsetDays: 3,
        reminderType: 'offer_expiry',
        titleTemplate: 'Deliver written counter-offer to {{company}}',
        descriptionTemplate: 'Anchor counter-offer with competing timelines and market benchmarks.',
        priority: 'urgent',
        channels: ['in_app', 'email'],
      },
    ],
  },
];

export function scoreReminderUrgency(input: {
  dueAtIso: string;
  priority: ReminderPriority;
  reminderType: ReminderType;
  snoozeCount: number;
  referenceIso?: string;
}): { urgencyScore: number; isOverdue: boolean; hoursUntilDue: number } {
  const refMs = new Date(input.referenceIso ?? nowIso()).getTime();
  const dueMs = new Date(input.dueAtIso).getTime();
  const hoursUntilDue = Math.round(((dueMs - refMs) / 3600000) * 10) / 10;
  const isOverdue = hoursUntilDue < 0;

  const priorityBase: Record<ReminderPriority, number> = {
    low: 20,
    normal: 42,
    high: 66,
    urgent: 86,
  };
  const typeBoost: Record<ReminderType, number> = {
    offer_expiry: 14,
    interview_prep: 10,
    application_deadline: 9,
    thank_you_note: 7,
    follow_up_due: 4,
    stage_sla_stale: 2,
    custom_cadence: 0,
  };

  let timeScore = 0;
  if (hoursUntilDue <= 0) {
    timeScore = Math.min(25, 15 + Math.abs(hoursUntilDue) * 0.4);
  } else if (hoursUntilDue <= 6) {
    timeScore = 14;
  } else if (hoursUntilDue <= 24) {
    timeScore = 9;
  } else if (hoursUntilDue <= 72) {
    timeScore = 3;
  } else {
    timeScore = -Math.min(18, (hoursUntilDue - 72) * 0.12);
  }

  const snoozePenalty = Math.min(12, input.snoozeCount * 4);
  const score = Math.round(
    Math.max(5, Math.min(100, priorityBase[input.priority] + typeBoost[input.reminderType] + timeScore + snoozePenalty)) * 10
  ) / 10;

  return { urgencyScore: score, isOverdue, hoursUntilDue };
}

export function scheduleRespectingQuietHours(
  dueAtIso: string,
  quiet: Pick<QuietWindowsRow, 'quiet_start_hour' | 'quiet_end_hour' | 'weekend_digest_only' | 'daily_digest_hour'>,
  businessDaysOnly = true
): { scheduledSendAtIso: string; deferredReason: string | null } {
  const d = new Date(dueAtIso);
  let deferredReason: string | null = null;

  if (businessDaysOnly || quiet.weekend_digest_only === 1) {
    const day = d.getUTCDay();
    if (day === 6) {
      d.setUTCDate(d.getUTCDate() + 2);
      d.setUTCHours(quiet.daily_digest_hour, 0, 0, 0);
      deferredReason = 'weekend_shifted_to_monday';
    } else if (day === 0) {
      d.setUTCDate(d.getUTCDate() + 1);
      d.setUTCHours(quiet.daily_digest_hour, 0, 0, 0);
      deferredReason = 'weekend_shifted_to_monday';
    }
  }

  const hr = d.getUTCHours();
  const wraps = quiet.quiet_start_hour > quiet.quiet_end_hour;
  const inQuiet = wraps
    ? hr >= quiet.quiet_start_hour || hr < quiet.quiet_end_hour
    : hr >= quiet.quiet_start_hour && hr < quiet.quiet_end_hour;

  if (inQuiet) {
    if (wraps && hr >= quiet.quiet_start_hour) {
      d.setUTCDate(d.getUTCDate() + 1);
    }
    d.setUTCHours(quiet.quiet_end_hour, 5, 0, 0);
    deferredReason = deferredReason ?? 'deferred_past_quiet_hours';
  }

  return { scheduledSendAtIso: d.toISOString(), deferredReason };
}

export function computeNextRecurrenceIso(currentDueIso: string, recurrenceRule: string | null): string | null {
  if (!recurrenceRule || recurrenceRule === 'none') return null;
  if (recurrenceRule === 'daily') return addDays(currentDueIso, 1);
  if (recurrenceRule === 'every_3_days') return addDays(currentDueIso, 3);
  if (recurrenceRule === 'weekly') return addDays(currentDueIso, 7);
  return null;
}

export function buildDailyDigestMarkdown(
  dateKey: string,
  reminders: readonly ReminderInstanceRecord[]
): {
  reminderCount: number;
  urgentCount: number;
  overdueCount: number;
  summaryMarkdown: string;
} {
  const active = reminders
    .filter((r) => r.status === 'pending' || r.status === 'overdue' || r.status === 'snoozed')
    .sort((a, b) => b.urgencyScore - a.urgencyScore);

  const urgentCount = active.filter((r) => r.priority === 'urgent' || r.priority === 'high').length;
  const overdueCount = active.filter((r) => r.status === 'overdue').length;

  const lines: string[] = [
    `# JobTrack Action Digest — ${dateKey}`,
    `**Active Reminders:** ${active.length} | **High/Urgent:** ${urgentCount} | **Overdue:** ${overdueCount}`,
    '',
  ];

  if (active.length === 0) {
    lines.push('All caught up! No pending application reminders for this window.');
  } else {
    for (const rem of active.slice(0, 20)) {
      const ctx = rem.companyName ? `[${rem.companyName}${rem.roleTitle ? ` — ${rem.roleTitle}` : ''}] ` : '';
      lines.push(
        `- **(${rem.priority.toUpperCase()} | Urgency ${rem.urgencyScore})** ${ctx}${rem.title} — Due ${rem.dueAt.slice(0, 16).replace('T', ' ')} UTC`
      );
    }
  }

  return {
    reminderCount: active.length,
    urgentCount,
    overdueCount,
    summaryMarkdown: lines.join('\n'),
  };
}

export function computeAdherenceAnalytics(reminders: readonly ReminderInstanceRecord[]): {
  total: number;
  completedCount: number;
  overdueCount: number;
  pendingCount: number;
  snoozedCount: number;
  dismissedCount: number;
  onTimeAdherencePct: number;
  avgSnoozesPerReminder: number;
  byType: Array<{ reminderType: ReminderType; count: number; completed: number; avgUrgency: number }>;
  upcoming14DaysForecast: Array<{ date: string; count: number; urgentCount: number }>;
} {
  const total = reminders.length;
  const completedCount = reminders.filter((r) => r.status === 'completed').length;
  const overdueCount = reminders.filter((r) => r.status === 'overdue').length;
  const pendingCount = reminders.filter((r) => r.status === 'pending').length;
  const snoozedCount = reminders.filter((r) => r.status === 'snoozed').length;
  const dismissedCount = reminders.filter((r) => r.status === 'dismissed').length;

  const resolvedDenom = Math.max(1, completedCount + overdueCount);
  const onTimeAdherencePct =
    completedCount + overdueCount > 0 ? Math.round((completedCount / resolvedDenom) * 1000) / 10 : 100;
  const avgSnoozesPerReminder =
    total > 0 ? Math.round((reminders.reduce((s, r) => s + r.snoozeCount, 0) / total) * 100) / 100 : 0;

  const byTypeMap = new Map<ReminderType, { count: number; completed: number; urgencySum: number }>();
  for (const r of reminders) {
    const entry = byTypeMap.get(r.reminderType) ?? { count: 0, completed: 0, urgencySum: 0 };
    entry.count += 1;
    if (r.status === 'completed') entry.completed += 1;
    entry.urgencySum += r.urgencyScore;
    byTypeMap.set(r.reminderType, entry);
  }

  const byType = Array.from(byTypeMap.entries()).map(([reminderType, agg]) => ({
    reminderType,
    count: agg.count,
    completed: agg.completed,
    avgUrgency: Math.round((agg.urgencySum / Math.max(1, agg.count)) * 10) / 10,
  }));

  const today = nowIso();
  const upcoming14DaysForecast: Array<{ date: string; count: number; urgentCount: number }> = [];
  for (let d = 0; d < 14; d += 1) {
    const dateKey = addDays(today, d).slice(0, 10);
    const matching = reminders.filter(
      (r) => (r.status === 'pending' || r.status === 'snoozed') && r.dueAt.slice(0, 10) === dateKey
    );
    upcoming14DaysForecast.push({
      date: dateKey,
      count: matching.length,
      urgentCount: matching.filter((r) => r.priority === 'urgent' || r.priority === 'high').length,
    });
  }

  return {
    total,
    completedCount,
    overdueCount,
    pendingCount,
    snoozedCount,
    dismissedCount,
    onTimeAdherencePct,
    avgSnoozesPerReminder,
    byType,
    upcoming14DaysForecast,
  };
}

export function buildRemindersIcsCalendar(reminders: readonly ReminderInstanceRecord[]): string {
  const fmtUtc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const esc = (txt: string) => txt.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JobTrack//Application Reminders v2//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const rem of reminders) {
    if (rem.status === 'dismissed') continue;
    const start = fmtUtc(rem.dueAt);
    const end = fmtUtc(addDays(rem.dueAt, 0.02));
    const prio = rem.priority === 'urgent' ? 1 : rem.priority === 'high' ? 3 : rem.priority === 'normal' ? 5 : 9;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${rem.id}@jobtrack.local`,
      `DTSTAMP:${fmtUtc(nowIso())}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${esc(rem.title)}`,
      `DESCRIPTION:${esc(`${rem.companyName ? `[${rem.companyName}] ` : ''}${rem.description}`)}`,
      `PRIORITY:${prio}`,
      `STATUS:${rem.status === 'completed' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(rem.title)}`,
      'TRIGGER:-PT30M',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function buildRemindersCsvExport(reminders: readonly ReminderInstanceRecord[]): string {
  const header = 'id,company_name,role_title,reminder_type,priority,urgency_score,status,due_at,snooze_count,title';
  const esc = (v: string | number) => {
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const rows = reminders.map((r) =>
    [r.id, r.companyName, r.roleTitle, r.reminderType, r.priority, r.urgencyScore, r.status, r.dueAt, r.snoozeCount, r.title]
      .map(esc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}
