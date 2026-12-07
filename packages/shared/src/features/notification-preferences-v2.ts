import { z } from 'zod';

export const NOTIFICATION_CHANNEL_TYPES = [
  'in_app',
  'email',
  'sms',
  'slack',
  'discord',
  'webhook',
  'mobile_push',
] as const;

export type NotificationChannelType = (typeof NOTIFICATION_CHANNEL_TYPES)[number];

export const NOTIFICATION_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];

export const DELIVERY_MODES = [
  'realtime',
  'digest_hourly',
  'digest_daily',
  'digest_weekly',
  'muted',
] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

export const CATEGORY_GROUPS = [
  'applications',
  'interviews',
  'alerts',
  'placement',
  'outreach',
  'security',
  'billing',
] as const;
export type CategoryGroup = (typeof CATEGORY_GROUPS)[number];

export interface NotificationCategorySpec {
  categoryKey: string;
  group: CategoryGroup;
  title: string;
  description: string;
  recommendedMode: DeliveryMode;
  recommendedPriority: NotificationPriority;
  supportsQuietBypass: boolean;
  defaultChannels: readonly NotificationChannelType[];
}

export const NOTIFICATION_CATEGORY_CATALOG: readonly NotificationCategorySpec[] = [
  {
    categoryKey: 'application_stage_changed',
    group: 'applications',
    title: 'Application Stage Transitions',
    description: 'Notifies when an application advances or moves to a new pipeline stage.',
    recommendedMode: 'realtime',
    recommendedPriority: 'normal',
    supportsQuietBypass: false,
    defaultChannels: ['in_app', 'email'],
  },
  {
    categoryKey: 'application_deadline_approaching',
    group: 'applications',
    title: 'Application Deadline Guard',
    description: '24-hour and 4-hour warnings before saved job submission deadlines close.',
    recommendedMode: 'realtime',
    recommendedPriority: 'high',
    supportsQuietBypass: true,
    defaultChannels: ['in_app', 'email', 'mobile_push'],
  },
  {
    categoryKey: 'application_sla_overdue',
    group: 'applications',
    title: 'Pipeline Stage SLA Overdue',
    description: 'Fires when an active application exceeds your configured stage SLA days.',
    recommendedMode: 'digest_daily',
    recommendedPriority: 'normal',
    supportsQuietBypass: false,
    defaultChannels: ['in_app'],
  },
  {
    categoryKey: 'interview_scheduled',
    group: 'interviews',
    title: 'Interview Scheduled / Updated',
    description: 'Immediate confirmation and calendar sync notices for newly booked loops.',
    recommendedMode: 'realtime',
    recommendedPriority: 'high',
    supportsQuietBypass: true,
    defaultChannels: ['in_app', 'email', 'slack', 'mobile_push'],
  },
  {
    categoryKey: 'interview_starting_soon',
    group: 'interviews',
    title: 'Interview T-30 Minute Reminder',
    description: 'High-urgency pre-interview alert with prep briefing link.',
    recommendedMode: 'realtime',
    recommendedPriority: 'urgent',
    supportsQuietBypass: true,
    defaultChannels: ['in_app', 'sms', 'mobile_push'],
  },
  {
    categoryKey: 'interview_debrief_pending',
    group: 'interviews',
    title: 'Post-Interview Scorecard Nudge',
    description: 'Reminds you to log interview questions and scorecard notes within 12 hours.',
    recommendedMode: 'digest_daily',
    recommendedPriority: 'normal',
    supportsQuietBypass: false,
    defaultChannels: ['in_app', 'email'],
  },
  {
    categoryKey: 'job_alert_instant_match',
    group: 'alerts',
    title: 'High-Score Job Alert Match',
    description: 'Triggers when a newly indexed posting exceeds your alert score threshold.',
    recommendedMode: 'realtime',
    recommendedPriority: 'high',
    supportsQuietBypass: false,
    defaultChannels: ['in_app', 'slack'],
  },
  {
    categoryKey: 'job_alert_digest_bundle',
    group: 'alerts',
    title: 'Job Alert Digest Batch',
    description: 'Consolidated daily or weekly digest of matched postings grouped by rule.',
    recommendedMode: 'digest_daily',
    recommendedPriority: 'low',
    supportsQuietBypass: false,
    defaultChannels: ['email'],
  },
  {
    categoryKey: 'placement_drive_opened',
    group: 'placement',
    title: 'Campus Placement Drive Opened',
    description: 'Notifies eligible students when a new employer drive opens registration.',
    recommendedMode: 'realtime',
    recommendedPriority: 'high',
    supportsQuietBypass: false,
    defaultChannels: ['in_app', 'email', 'mobile_push'],
  },
  {
    categoryKey: 'placement_slot_assigned',
    group: 'placement',
    title: 'Placement Interview Slot Assigned',
    description: 'Room, panel, and reporting time notifications for campus drive rounds.',
    recommendedMode: 'realtime',
    recommendedPriority: 'urgent',
    supportsQuietBypass: true,
    defaultChannels: ['in_app', 'email', 'sms'],
  },
  {
    categoryKey: 'offer_extended',
    group: 'applications',
    title: 'Offer Letter & Comp Package Logged',
    description: 'Alerts when an employer offer or campus PPO package is recorded.',
    recommendedMode: 'realtime',
    recommendedPriority: 'urgent',
    supportsQuietBypass: true,
    defaultChannels: ['in_app', 'email', 'mobile_push'],
  },
  {
    categoryKey: 'recruiter_reply_received',
    group: 'outreach',
    title: 'Recruiter / Referral Reply',
    description: 'Alerts when a recruiter or referrer replies to an outreach thread.',
    recommendedMode: 'realtime',
    recommendedPriority: 'high',
    supportsQuietBypass: false,
    defaultChannels: ['in_app', 'email', 'slack'],
  },
  {
    categoryKey: 'outreach_followup_due',
    group: 'outreach',
    title: 'Scheduled Follow-Up Due',
    description: 'Daily cue for recruiter contacts whose follow-up window has arrived.',
    recommendedMode: 'digest_daily',
    recommendedPriority: 'normal',
    supportsQuietBypass: false,
    defaultChannels: ['in_app'],
  },
  {
    categoryKey: 'security_new_session',
    group: 'security',
    title: 'New Sign-In & API Key Created',
    description: 'Mandatory security telemetry for unfamiliar devices or new token grants.',
    recommendedMode: 'realtime',
    recommendedPriority: 'urgent',
    supportsQuietBypass: true,
    defaultChannels: ['in_app', 'email'],
  },
  {
    categoryKey: 'billing_invoice_receipt',
    group: 'billing',
    title: 'Subscription Invoice & Renewal',
    description: 'Billing receipts, payment retries, and quota threshold notices.',
    recommendedMode: 'realtime',
    recommendedPriority: 'normal',
    supportsQuietBypass: false,
    defaultChannels: ['email'],
  },
];

export interface ChannelCapabilitySpec {
  channelType: NotificationChannelType;
  label: string;
  supportsRichCards: boolean;
  supportsHtmlBody: boolean;
  maxBodyChars: number;
  typicalLatencyMs: number;
  recommendedHourlyCap: number;
}

export const CHANNEL_CAPABILITY_MATRIX: Record<NotificationChannelType, ChannelCapabilitySpec> = {
  in_app: {
    channelType: 'in_app',
    label: 'In-App Inbox',
    supportsRichCards: true,
    supportsHtmlBody: false,
    maxBodyChars: 2000,
    typicalLatencyMs: 25,
    recommendedHourlyCap: 200,
  },
  email: {
    channelType: 'email',
    label: 'Email',
    supportsRichCards: true,
    supportsHtmlBody: true,
    maxBodyChars: 32000,
    typicalLatencyMs: 650,
    recommendedHourlyCap: 30,
  },
  sms: {
    channelType: 'sms',
    label: 'SMS Text',
    supportsRichCards: false,
    supportsHtmlBody: false,
    maxBodyChars: 306,
    typicalLatencyMs: 900,
    recommendedHourlyCap: 6,
  },
  slack: {
    channelType: 'slack',
    label: 'Slack Webhook',
    supportsRichCards: true,
    supportsHtmlBody: false,
    maxBodyChars: 4000,
    typicalLatencyMs: 320,
    recommendedHourlyCap: 40,
  },
  discord: {
    channelType: 'discord',
    label: 'Discord Webhook',
    supportsRichCards: true,
    supportsHtmlBody: false,
    maxBodyChars: 2000,
    typicalLatencyMs: 340,
    recommendedHourlyCap: 40,
  },
  webhook: {
    channelType: 'webhook',
    label: 'Signed Custom Webhook',
    supportsRichCards: false,
    supportsHtmlBody: false,
    maxBodyChars: 16000,
    typicalLatencyMs: 280,
    recommendedHourlyCap: 120,
  },
  mobile_push: {
    channelType: 'mobile_push',
    label: 'Mobile / Web Push',
    supportsRichCards: false,
    supportsHtmlBody: false,
    maxBodyChars: 240,
    typicalLatencyMs: 180,
    recommendedHourlyCap: 25,
  },
};

export const PRIORITY_WEIGHT_MAP: Record<NotificationPriority, number> = {
  low: 1,
  normal: 2,
  high: 3,
  urgent: 4,
};

export const createEndpointSchema = z.object({
  channelType: z.enum(NOTIFICATION_CHANNEL_TYPES),
  label: z.string().trim().min(2).max(80),
  destination: z.string().trim().min(3).max(240),
  isPrimary: z.boolean().default(false),
  maxPerHour: z.number().int().min(1).max(500).default(20),
});

export const upsertCategoryPrefSchema = z.object({
  categoryKey: z.string().trim().min(2).max(80),
  categoryGroup: z.enum(CATEGORY_GROUPS),
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  smsEnabled: z.boolean(),
  slackEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  webhookEnabled: z.boolean(),
  deliveryMode: z.enum(DELIVERY_MODES),
  minPriority: z.enum(NOTIFICATION_PRIORITIES),
  bypassQuietHours: z.boolean().default(false),
});

export const createQuietScheduleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  timezone: z.string().trim().min(2).max(60).default('UTC'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  startHhmm: z.string().regex(/^\d{2}:\d{2}$/),
  endHhmm: z.string().regex(/^\d{2}:\d{2}$/),
  allowUrgentBypass: z.boolean().default(true),
  holdStrategy: z.enum(['queue_until_end', 'roll_into_digest', 'drop_low_priority']).default('queue_until_end'),
  enabled: z.boolean().default(true),
});

export const createRoutingRuleSchema = z.object({
  ruleName: z.string().trim().min(2).max(100),
  priorityOrder: z.number().int().min(1).max(1000).default(100),
  matchCategoryPattern: z.string().trim().min(1).max(100).default('*'),
  matchKeyword: z.string().max(100).default(''),
  matchMinPriority: z.enum(NOTIFICATION_PRIORITIES).default('low'),
  targetChannelTypes: z.array(z.enum(NOTIFICATION_CHANNEL_TYPES)).min(1).max(7),
  overrideMode: z.enum(['inherit', 'force_realtime', 'force_digest', 'suppress']).default('inherit'),
  tagLabel: z.string().max(40).optional(),
  enabled: z.boolean().default(true),
});

export const createEscalationPolicySchema = z.object({
  name: z.string().trim().min(2).max(100),
  triggerCategory: z.string().trim().min(2).max(80),
  minPriority: z.enum(['normal', 'high', 'urgent']).default('high'),
  ackTimeoutMinutes: z.number().int().min(1).max(1440).default(30),
  steps: z
    .array(
      z.object({
        delayMinutes: z.number().int().min(0).max(1440),
        channelType: z.enum(NOTIFICATION_CHANNEL_TYPES),
        messagePrefix: z.string().max(80).default('[ESCALATION]'),
      })
    )
    .min(1)
    .max(5),
  enabled: z.boolean().default(true),
});

export const updateDigestConfigSchema = z.object({
  cadence: z.enum(['hourly', 'daily', 'weekly', 'off']),
  sendHourUtc: z.number().int().min(0).max(23),
  sendDayOfWeek: z.number().int().min(0).max(6),
  groupBy: z.enum(['category', 'priority', 'company']),
  maxItemsPerDigest: z.number().int().min(5).max(100),
  includeSummaryMetrics: z.boolean(),
});

export function parseHhmmToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function isMinuteInQuietWindow(minuteOfDay: number, startHhmm: string, endHhmm: string): boolean {
  const start = parseHhmmToMinutes(startHhmm);
  const end = parseHhmmToMinutes(endHhmm);
  if (start === end) return false;
  if (start < end) {
    return minuteOfDay >= start && minuteOfDay < end;
  }
  return minuteOfDay >= start || minuteOfDay < end;
}

export function matchesWildcardPattern(pattern: string, value: string): boolean {
  if (pattern === '*') return true;
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(value);
}

export function computeFatigueScore(
  hourlyAttemptCount: number,
  mutedCategoryRatio: number,
  quietHoursCoverageHours: number
): { score: number; status: 'healthy' | 'noisy' | 'overloaded' } {
  const volumePenalty = Math.max(0, hourlyAttemptCount - 8) * 3.5;
  const protectionBonus = mutedCategoryRatio * 15 + Math.min(8, quietHoursCoverageHours) * 2;
  const raw = Math.round(85 - volumePenalty + protectionBonus);
  const score = Math.max(0, Math.min(100, raw));
  const status = score >= 70 ? 'healthy' : score >= 45 ? 'noisy' : 'overloaded';
  return { score, status };
}
