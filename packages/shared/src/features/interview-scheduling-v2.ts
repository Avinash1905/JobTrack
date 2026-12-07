import { z } from 'zod';

export const LoopStageSchema = z.enum([
  'recruiter_screen',
  'technical_screen',
  'onsite_loop',
  'executive_final',
  'team_match',
]);
export type LoopStage = z.infer<typeof LoopStageSchema>;

export const SessionTypeSchema = z.enum([
  'recruiter_screen',
  'coding',
  'system_design',
  'architecture_deep_dive',
  'behavioral',
  'hiring_manager',
  'bar_raiser',
]);
export type SessionType = z.infer<typeof SessionTypeSchema>;

export const SessionStatusSchema = z.enum([
  'proposed',
  'scheduled',
  'confirmed',
  'rescheduled',
  'completed',
  'cancelled',
]);
export type SessionStatus = z.infer<typeof SessionStatusSchema>;

export const PerceivedSignalSchema = z.enum(['strong_yes', 'yes', 'mixed', 'no', 'unclear']);
export type PerceivedSignal = z.infer<typeof PerceivedSignalSchema>;

export interface PrepBlueprintItem {
  title: string;
  category: 'coding_drill' | 'system_design' | 'star_story' | 'company_research' | 'tech_setup';
  hoursBefore: number;
  estimatedMinutes: number;
}

export const SESSION_PREP_BLUEPRINTS: Record<SessionType, readonly PrepBlueprintItem[]> = {
  recruiter_screen: [
    { title: 'Review role description and prepare 90-second career arc', category: 'company_research', hoursBefore: 24, estimatedMinutes: 25 },
    { title: 'Verify target compensation range and work-auth talking points', category: 'company_research', hoursBefore: 12, estimatedMinutes: 15 },
  ],
  coding: [
    { title: 'Complete 2 timed data-structure & concurrency drills', category: 'coding_drill', hoursBefore: 48, estimatedMinutes: 60 },
    { title: 'Test IDE/CoderPad audio, mic, and screen-share permissions', category: 'tech_setup', hoursBefore: 4, estimatedMinutes: 10 },
  ],
  system_design: [
    { title: 'Practice back-of-the-envelope capacity & latency estimation', category: 'system_design', hoursBefore: 48, estimatedMinutes: 45 },
    { title: 'Review distributed caching, partitioning, and replication trade-offs', category: 'system_design', hoursBefore: 24, estimatedMinutes: 45 },
  ],
  architecture_deep_dive: [
    { title: 'Prepare architecture diagram & failure-mode retrospective of flagship project', category: 'system_design', hoursBefore: 48, estimatedMinutes: 50 },
    { title: 'List 3 quantified latency/cost/reliability trade-offs you drove', category: 'star_story', hoursBefore: 18, estimatedMinutes: 25 },
  ],
  behavioral: [
    { title: 'Map 5 STAR stories to conflict, ownership, ambiguity, and mentoring', category: 'star_story', hoursBefore: 36, estimatedMinutes: 45 },
    { title: 'Draft 3 thoughtful questions for interviewers', category: 'company_research', hoursBefore: 12, estimatedMinutes: 15 },
  ],
  hiring_manager: [
    { title: 'Research team roadmap, product releases, and engineering blog posts', category: 'company_research', hoursBefore: 36, estimatedMinutes: 35 },
    { title: 'Prepare 30/60/90-day onboarding impact thesis', category: 'star_story', hoursBefore: 16, estimatedMinutes: 30 },
  ],
  bar_raiser: [
    { title: 'Audit leadership principles & high-stakes incident resolution stories', category: 'star_story', hoursBefore: 48, estimatedMinutes: 50 },
    { title: 'Rehearse concise metric-backed answers under 3 minutes each', category: 'star_story', hoursBefore: 12, estimatedMinutes: 25 },
  ],
};

export const COMMON_TIMEZONES: readonly { id: string; label: string; utcOffsetHours: number }[] = [
  { id: 'UTC', label: 'UTC (Coordinated Universal Time)', utcOffsetHours: 0 },
  { id: 'America/Los_Angeles', label: 'US Pacific (PST/PDT)', utcOffsetHours: -8 },
  { id: 'America/Denver', label: 'US Mountain (MST/MDT)', utcOffsetHours: -7 },
  { id: 'America/Chicago', label: 'US Central (CST/CDT)', utcOffsetHours: -6 },
  { id: 'America/New_York', label: 'US Eastern (EST/EDT)', utcOffsetHours: -5 },
  { id: 'Europe/London', label: 'London (GMT/BST)', utcOffsetHours: 0 },
  { id: 'Europe/Berlin', label: 'Central Europe (CET/CEST)', utcOffsetHours: 1 },
  { id: 'Asia/Kolkata', label: 'India (IST)', utcOffsetHours: 5.5 },
  { id: 'Asia/Singapore', label: 'Singapore (SGT)', utcOffsetHours: 8 },
];

export const CreateAvailabilityWindowSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startMinuteUtc: z.number().int().min(0).max(1439),
  endMinuteUtc: z.number().int().min(1).max(1440),
  timezone: z.string().trim().min(2).max(60).default('UTC'),
  bufferMinutes: z.number().int().min(0).max(120).default(15),
  maxDailySessions: z.number().int().min(1).max(10).default(3),
});
export type CreateAvailabilityWindowInput = z.infer<typeof CreateAvailabilityWindowSchema>;

export const CreateLoopSessionSchema = z.object({
  loopId: z.string().trim().min(4).max(80),
  roundTitle: z.string().trim().min(2).max(140),
  sessionType: SessionTypeSchema,
  startIso: z.string().trim().min(16).max(40),
  durationMinutes: z.number().int().min(15).max(240).default(60),
  meetingUrl: z.string().trim().url().max(500).nullable().optional(),
  panelists: z.array(z.string().trim().min(1).max(100)).max(12).default([]),
});
export type CreateLoopSessionInput = z.infer<typeof CreateLoopSessionSchema>;

export interface TimeInterval {
  startMs: number;
  endMs: number;
}

export function intervalsOverlapWithBuffer(
  a: TimeInterval,
  b: TimeInterval,
  bufferMs: number
): boolean {
  return a.startMs < b.endMs + bufferMs && a.endMs + bufferMs > b.startMs;
}

export function formatUtcIcsTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildIcsEventString(input: {
  uid: string;
  summary: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
}): string {
  const escapeText = (val: string) =>
    val.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replaceAll('\n', '\\n');

  return [
    'BEGIN:VEVENT',
    `UID:${input.uid}@jobtrack.local`,
    `DTSTAMP:${formatUtcIcsTimestamp(new Date().toISOString())}`,
    `DTSTART:${formatUtcIcsTimestamp(input.startIso)}`,
    `DTEND:${formatUtcIcsTimestamp(input.endIso)}`,
    `SUMMARY:${escapeText(input.summary)}`,
    `DESCRIPTION:${escapeText(input.description)}`,
    `LOCATION:${escapeText(input.location)}`,
    'END:VEVENT',
  ].join('\r\n');
}

export interface CrossTimezoneOverlapResult {
  candidateTimezone: string;
  interviewerTimezone: string;
  overlapStartMinuteUtc: number;
  overlapEndMinuteUtc: number;
  overlapDurationMinutes: number;
  candidateLocalRange: string;
  interviewerLocalRange: string;
}

function formatMinuteOfDay(minuteOfDay: number): string {
  const wrapped = ((minuteOfDay % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function computeCrossTimezoneWorkingOverlap(params: {
  candidateTimezoneId: string;
  interviewerTimezoneId: string;
  localWorkStartMinute?: number;
  localWorkEndMinute?: number;
}): CrossTimezoneOverlapResult | null {
  const candTz = COMMON_TIMEZONES.find((t) => t.id === params.candidateTimezoneId);
  const intTz = COMMON_TIMEZONES.find((t) => t.id === params.interviewerTimezoneId);
  if (!candTz || !intTz) return null;

  const workStart = params.localWorkStartMinute ?? 9 * 60;
  const workEnd = params.localWorkEndMinute ?? 17 * 60;
  const candOffsetMin = Math.round(candTz.utcOffsetHours * 60);
  const intOffsetMin = Math.round(intTz.utcOffsetHours * 60);

  const candUtcStart = workStart - candOffsetMin;
  const candUtcEnd = workEnd - candOffsetMin;
  const intUtcStart = workStart - intOffsetMin;
  const intUtcEnd = workEnd - intOffsetMin;

  let bestStart = 0;
  let bestEnd = 0;
  for (const shift of [-1440, 0, 1440]) {
    const s = Math.max(candUtcStart, intUtcStart + shift);
    const e = Math.min(candUtcEnd, intUtcEnd + shift);
    if (e - s > bestEnd - bestStart) {
      bestStart = s;
      bestEnd = e;
    }
  }

  if (bestEnd <= bestStart) return null;

  const normStartUtc = ((bestStart % 1440) + 1440) % 1440;
  const duration = bestEnd - bestStart;
  const normEndUtc = (normStartUtc + duration) % 1440;

  return {
    candidateTimezone: candTz.id,
    interviewerTimezone: intTz.id,
    overlapStartMinuteUtc: normStartUtc,
    overlapEndMinuteUtc: normEndUtc,
    overlapDurationMinutes: duration,
    candidateLocalRange: `${formatMinuteOfDay(bestStart + candOffsetMin)} - ${formatMinuteOfDay(bestEnd + candOffsetMin)}`,
    interviewerLocalRange: `${formatMinuteOfDay(bestStart + intOffsetMin)} - ${formatMinuteOfDay(bestEnd + intOffsetMin)}`,
  };
}

export function aggregateLoopSignal(
  debriefs: readonly { selfRating: number; perceivedSignal: PerceivedSignal }[]
): {
  totalDebriefs: number;
  averageSelfRating: number;
  positiveRatioPct: number;
  recommendation: 'strong_advance' | 'on_track' | 'needs_calibration' | 'insufficient_data';
} {
  if (debriefs.length === 0) {
    return {
      totalDebriefs: 0,
      averageSelfRating: 0,
      positiveRatioPct: 0,
      recommendation: 'insufficient_data',
    };
  }
  const ratingSum = debriefs.reduce((sum, d) => sum + d.selfRating, 0);
  const positiveCount = debriefs.filter(
    (d) => d.perceivedSignal === 'strong_yes' || d.perceivedSignal === 'yes'
  ).length;
  const avg = Math.round((ratingSum / debriefs.length) * 100) / 100;
  const posPct = Math.round((positiveCount / debriefs.length) * 1000) / 10;

  let recommendation: 'strong_advance' | 'on_track' | 'needs_calibration' = 'needs_calibration';
  if (avg >= 4.0 && posPct >= 75) recommendation = 'strong_advance';
  else if (avg >= 3.2 && posPct >= 50) recommendation = 'on_track';

  return {
    totalDebriefs: debriefs.length,
    averageSelfRating: avg,
    positiveRatioPct: posPct,
    recommendation,
  };
}
