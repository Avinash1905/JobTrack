import { z } from 'zod';
import { addDays, nowIso } from '../utils/ids-and-dates.js';

export const ReminderTriggerTypeSchema = z.enum([
  'application_deadline',
  'follow_up_due',
  'interview_prep',
  'thank_you_note',
  'offer_expiry',
  'stage_sla_stale',
  'custom_cadence',
]);
export type ReminderTriggerType = z.infer<typeof ReminderTriggerTypeSchema>;

export const ReminderPrioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);
export type ReminderPriority = z.infer<typeof ReminderPrioritySchema>;

export const ReminderStatusSchema = z.enum([
  'pending',
  'snoozed',
  'completed',
  'dismissed',
  'overdue',
]);
export type ReminderStatus = z.infer<typeof ReminderStatusSchema>;

export const EscalationTierSchema = z.enum(['gentle', 'standard', 'aggressive']);
export type EscalationTier = z.infer<typeof EscalationTierSchema>;

export interface CadencePlaybookStep {
  offsetDays: number;
  reminderType: ReminderTriggerType;
  titleTemplate: string;
  descriptionTemplate: string;
  priority: ReminderPriority;
  channels: readonly ('in_app' | 'email' | 'webhook')[];
}

export interface CadencePlaybook {
  id: string;
  name: string;
  description: string;
  targetStage: string;
  estimatedResponseLiftPct: number;
  steps: readonly CadencePlaybookStep[];
}

export const REMINDER_CADENCE_PLAYBOOKS: readonly CadencePlaybook[] = [
  {
    id: 'playbook_post_apply',
    name: 'High-Signal Post-Application Cadence',
    description: 'Structured 3-touch follow-up sequence after submitting an application without spam.',
    targetStage: 'applied',
    estimatedResponseLiftPct: 24,
    steps: [
      {
        offsetDays: 2,
        reminderType: 'follow_up_due',
        titleTemplate: 'Verify referral or hiring manager outreach for {{company}}',
        descriptionTemplate: 'Send a concise 3-sentence note highlighting role alignment for {{role}}.',
        priority: 'normal',
        channels: ['in_app'],
      },
      {
        offsetDays: 7,
        reminderType: 'follow_up_due',
        titleTemplate: '7-day polite status check: {{company}} ({{role}})',
        descriptionTemplate: 'Follow up with recruiter contact and reference a recent product or engineering milestone.',
        priority: 'high',
        channels: ['in_app', 'email'],
      },
      {
        offsetDays: 14,
        reminderType: 'stage_sla_stale',
        titleTemplate: '14-day stale triage: {{company}}',
        descriptionTemplate: 'Decide whether to send final close-the-loop note or reallocate energy to active leads.',
        priority: 'low',
        channels: ['in_app'],
      },
    ],
  },
  {
    id: 'playbook_interview_loop',
    name: 'Interview Loop Prep & Thank-You Sequence',
    description: 'Ensures structured prep 48h prior and high-impact thank-you notes within 18h post-loop.',
    targetStage: 'interviewing',
    estimatedResponseLiftPct: 18,
    steps: [
      {
        offsetDays: -2,
        reminderType: 'interview_prep',
        titleTemplate: '48h Prep Audit: {{company}} {{role}}',
        descriptionTemplate: 'Review STAR stories, company architecture blog, and 3 clarifying questions.',
        priority: 'high',
        channels: ['in_app', 'email'],
      },
      {
        offsetDays: 1,
        reminderType: 'thank_you_note',
        titleTemplate: 'Send tailored thank-you follow-up to {{company}} panel',
        descriptionTemplate: 'Reference one concrete technical or product trade-off discussed during the interview.',
        priority: 'high',
        channels: ['in_app'],
      },
      {
        offsetDays: 5,
        reminderType: 'follow_up_due',
        titleTemplate: 'Check debrief timeline with {{company}} recruiter',
        descriptionTemplate: 'Reiterate enthusiasm and share any updated competing timeline constraints.',
        priority: 'normal',
        channels: ['in_app', 'email'],
      },
    ],
  },
  {
    id: 'playbook_offer_window',
    name: 'Offer Evaluation & Negotiation Countdown',
    description: 'Protects offer expiration deadlines with staged benchmark review and counter-offer checkpoints.',
    targetStage: 'offer_received',
    estimatedResponseLiftPct: 31,
    steps: [
      {
        offsetDays: 1,
        reminderType: 'offer_expiry',
        titleTemplate: 'Benchmark & COLA audit for {{company}} offer',
        descriptionTemplate: 'Run 4-year total comp comparison and identify base/equity negotiation levers.',
        priority: 'urgent',
        channels: ['in_app', 'email'],
      },
      {
        offsetDays: 3,
        reminderType: 'offer_expiry',
        titleTemplate: 'Deliver structured counter-offer to {{company}}',
        descriptionTemplate: 'Send written comp counter anchored to market P75 and competing timelines.',
        priority: 'urgent',
        channels: ['in_app', 'email'],
      },
    ],
  },
];

export function computeReminderUrgencyScore(input: {
  dueAtIso: string;
  priority: ReminderPriority;
  reminderType: ReminderTriggerType;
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
  const typeBoost: Record<ReminderTriggerType, number> = {
    offer_expiry: 14,
    interview_prep: 10,
    application_deadline: 9,
    thank_you_note: 7,
    follow_up_due: 4,
    stage_sla_stale: 2,
    custom_cadence: 0,
  };

  let timeFactor = 0;
  if (hoursUntilDue <= 0) {
    timeFactor = Math.min(25, 15 + Math.abs(hoursUntilDue) * 0.4);
  } else if (hoursUntilDue <= 6) {
    timeFactor = 14;
  } else if (hoursUntilDue <= 24) {
    timeFactor = 9;
  } else if (hoursUntilDue <= 72) {
    timeFactor = 3;
  } else {
    timeFactor = -Math.min(18, (hoursUntilDue - 72) * 0.12);
  }

  const snoozePenalty = Math.min(12, input.snoozeCount * 4);
  const rawScore = priorityBase[input.priority] + typeBoost[input.reminderType] + timeFactor + snoozePenalty;
  const urgencyScore = Math.round(Math.max(5, Math.min(100, rawScore)) * 10) / 10;

  return { urgencyScore, isOverdue, hoursUntilDue };
}

export function adjustForQuietHoursAndBusinessDays(
  targetIso: string,
  options: {
    quietStartHour: number;
    quietEndHour: number;
    businessDaysOnly: boolean;
    weekendDigestOnly: boolean;
    dailyDigestHour: number;
  }
): { adjustedIso: string; deferredReason: string | null } {
  const d = new Date(targetIso);
  let deferredReason: string | null = null;

  if (options.businessDaysOnly || options.weekendDigestOnly) {
    const day = d.getUTCDay();
    if (day === 6) {
      d.setUTCDate(d.getUTCDate() + 2);
      d.setUTCHours(options.dailyDigestHour, 0, 0, 0);
      deferredReason = 'shifted_from_saturday_to_monday_digest';
    } else if (day === 0) {
      d.setUTCDate(d.getUTCDate() + 1);
      d.setUTCHours(options.dailyDigestHour, 0, 0, 0);
      deferredReason = 'shifted_from_sunday_to_monday_digest';
    }
  }

  const hour = d.getUTCHours();
  const wrapsMidnight = options.quietStartHour > options.quietEndHour;
  const inQuiet = wrapsMidnight
    ? hour >= options.quietStartHour || hour < options.quietEndHour
    : hour >= options.quietStartHour && hour < options.quietEndHour;

  if (inQuiet) {
    if (wrapsMidnight && hour >= options.quietStartHour) {
      d.setUTCDate(d.getUTCDate() + 1);
    }
    d.setUTCHours(options.quietEndHour, 5, 0, 0);
    deferredReason = deferredReason ?? 'deferred_past_quiet_hours';
  }

  return { adjustedIso: d.toISOString(), deferredReason };
}

export function renderPlaybookStepTemplate(
  template: string,
  vars: { company: string; role: string }
): string {
  return template
    .replaceAll('{{company}}', vars.company)
    .replaceAll('{{role}}', vars.role);
}

export function generateRemindersIcsFeed(
  reminders: ReadonlyArray<{
    id: string;
    title: string;
    description: string;
    companyName: string;
    roleTitle: string;
    priority: ReminderPriority;
    dueAt: string;
    status: ReminderStatus;
  }>
): string {
  const formatIcsUtc = (iso: string): string =>
    new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (text: string): string =>
    text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JobTrack//Application Reminders v2//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const rem of reminders) {
    if (rem.status === 'dismissed') continue;
    const startUtc = formatIcsUtc(rem.dueAt);
    const endUtc = formatIcsUtc(addDays(rem.dueAt, 0.02));
    const icsPriority = rem.priority === 'urgent' ? 1 : rem.priority === 'high' ? 3 : rem.priority === 'normal' ? 5 : 9;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${rem.id}@jobtrack.local`,
      `DTSTAMP:${formatIcsUtc(nowIso())}`,
      `DTSTART:${startUtc}`,
      `DTEND:${endUtc}`,
      `SUMMARY:${escapeIcs(rem.title)}`,
      `DESCRIPTION:${escapeIcs(`${rem.companyName ? `[${rem.companyName} - ${rem.roleTitle}] ` : ''}${rem.description}`)}`,
      `PRIORITY:${icsPriority}`,
      `STATUS:${rem.status === 'completed' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcs(rem.title)}`,
      'TRIGGER:-PT30M',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
