import { z } from 'zod';

export const ReminderTypeSchema = z.enum([
  'application_deadline',
  'follow_up_due',
  'interview_prep',
  'thank_you_note',
  'offer_expiry',
  'stage_sla_stale',
  'custom_cadence',
]);
export type ReminderType = z.infer<typeof ReminderTypeSchema>;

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

export const ChannelSchema = z.enum(['in_app', 'email', 'webhook']);
export type DeliveryChannel = z.infer<typeof ChannelSchema>;

export const CreateReminderRuleInputSchema = z.object({
  name: z.string().trim().min(2).max(140),
  triggerType: ReminderTypeSchema,
  leadHours: z.coerce.number().int().min(1).max(720).default(24),
  repeatIntervalHours: z.coerce.number().int().min(1).max(720).optional(),
  maxRepeats: z.coerce.number().int().min(1).max(10).default(3),
  channels: z.array(ChannelSchema).min(1).default(['in_app']),
  escalationTier: z.enum(['gentle', 'standard', 'aggressive']).default('standard'),
  businessDaysOnly: z.boolean().default(true),
  targetStages: z.array(z.string().trim().min(1)).default(['applied', 'screening', 'interviewing']),
  enabled: z.boolean().default(true),
});
export type CreateReminderRuleInput = z.infer<typeof CreateReminderRuleInputSchema>;

export const UpdateReminderRuleInputSchema = CreateReminderRuleInputSchema.partial();
export type UpdateReminderRuleInput = z.infer<typeof UpdateReminderRuleInputSchema>;

export const CreateReminderInputSchema = z.object({
  applicationId: z.string().optional(),
  companyName: z.string().trim().max(160).default(''),
  roleTitle: z.string().trim().max(160).default(''),
  reminderType: ReminderTypeSchema.default('follow_up_due'),
  title: z.string().trim().min(3).max(200),
  description: z.string().max(4000).default(''),
  priority: ReminderPrioritySchema.default('normal'),
  channels: z.array(ChannelSchema).min(1).default(['in_app']),
  dueAt: z.string().datetime(),
  recurrenceRule: z.enum(['none', 'daily', 'every_3_days', 'weekly']).default('none'),
  actionUrl: z.string().max(400).optional(),
});
export type CreateReminderInput = z.infer<typeof CreateReminderInputSchema>;

export const SnoozeReminderInputSchema = z.object({
  hours: z.coerce.number().min(0.5).max(336).default(24),
  reason: z.string().max(400).optional(),
});
export type SnoozeReminderInput = z.infer<typeof SnoozeReminderInputSchema>;

export const ApplyPlaybookInputSchema = z.object({
  playbookId: z.string().min(3),
  applicationId: z.string().optional(),
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(1).max(160),
  anchorDateIso: z.string().datetime().optional(),
});
export type ApplyPlaybookInput = z.infer<typeof ApplyPlaybookInputSchema>;

export const UpsertQuietWindowsInputSchema = z.object({
  timezone: z.string().trim().min(2).max(80).default('UTC'),
  quietStartHour: z.coerce.number().int().min(0).max(23).default(22),
  quietEndHour: z.coerce.number().int().min(0).max(23).default(8),
  weekendDigestOnly: z.boolean().default(true),
  dailyDigestHour: z.coerce.number().int().min(0).max(23).default(9),
  maxDailyAlerts: z.coerce.number().int().min(1).max(100).default(12),
  channelsPriority: z.array(ChannelSchema).min(1).default(['in_app', 'email', 'webhook']),
});
export type UpsertQuietWindowsInput = z.infer<typeof UpsertQuietWindowsInputSchema>;

export const ListRemindersQuerySchema = z.object({
  status: ReminderStatusSchema.optional(),
  priority: ReminderPrioritySchema.optional(),
  reminderType: ReminderTypeSchema.optional(),
  applicationId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListRemindersQuery = z.infer<typeof ListRemindersQuerySchema>;

export interface ReminderRuleRow {
  id: string;
  user_id: string;
  name: string;
  trigger_type: ReminderType;
  lead_hours: number;
  repeat_interval_hours: number | null;
  max_repeats: number;
  channels_json: string;
  escalation_tier: 'gentle' | 'standard' | 'aggressive';
  business_days_only: number;
  target_stages_json: string;
  enabled: number;
  last_evaluated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReminderInstanceRow {
  id: string;
  user_id: string;
  rule_id: string | null;
  application_id: string | null;
  company_name: string;
  role_title: string;
  reminder_type: ReminderType;
  title: string;
  description: string;
  priority: ReminderPriority;
  urgency_score: number;
  status: ReminderStatus;
  channels_json: string;
  due_at: string;
  scheduled_send_at: string;
  snoozed_until: string | null;
  snooze_count: number;
  recurrence_rule: string | null;
  completed_at: string | null;
  dismissed_at: string | null;
  action_url: string | null;
  metadata_json: string;
  created_at: string;
  updated_at: string;
}

export interface QuietWindowsRow {
  user_id: string;
  timezone: string;
  quiet_start_hour: number;
  quiet_end_hour: number;
  weekend_digest_only: number;
  daily_digest_hour: number;
  max_daily_alerts: number;
  channels_priority_json: string;
  updated_at: string;
}

export interface ReminderInstanceRecord {
  id: string;
  userId: string;
  ruleId: string | null;
  applicationId: string | null;
  companyName: string;
  roleTitle: string;
  reminderType: ReminderType;
  title: string;
  description: string;
  priority: ReminderPriority;
  urgencyScore: number;
  status: ReminderStatus;
  channels: DeliveryChannel[];
  dueAt: string;
  scheduledSendAt: string;
  snoozedUntil: string | null;
  snoozeCount: number;
  recurrenceRule: string | null;
  completedAt: string | null;
  dismissedAt: string | null;
  actionUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderRuleRecord {
  id: string;
  userId: string;
  name: string;
  triggerType: ReminderType;
  leadHours: number;
  repeatIntervalHours: number | null;
  maxRepeats: number;
  channels: DeliveryChannel[];
  escalationTier: 'gentle' | 'standard' | 'aggressive';
  businessDaysOnly: boolean;
  targetStages: string[];
  enabled: boolean;
  lastEvaluatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
