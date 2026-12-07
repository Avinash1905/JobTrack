import { z } from 'zod';
import { NotificationChannelSchema, type NotificationChannel } from '@jobtrack/shared';

export const ReminderRuleInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  triggerType: z.enum([
    'application_deadline',
    'interview_upcoming',
    'follow_up_due',
    'stage_sla_overdue',
    'saved_search_digest',
  ]),
  leadHours: z.coerce.number().int().min(1).max(720).default(24),
  channels: z.array(NotificationChannelSchema).min(1).default(['in_app']),
  enabled: z.boolean().default(true),
});

export const NotificationPreferenceInputSchema = z.object({
  emailEnabled: z.boolean().default(true),
  inAppEnabled: z.boolean().default(true),
  digestFrequency: z.enum(['instant', 'daily', 'weekly', 'off']).default('daily'),
  quietHoursStart: z.string().max(10).nullable().optional(),
  quietHoursEnd: z.string().max(10).nullable().optional(),
  mutedTypes: z.array(z.string()).default([]),
});

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  channel: NotificationChannel;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  entityType: string | null;
  entityId: string | null;
  actionUrl: string | null;
  readAt: string | null;
  snoozedUntil: string | null;
  createdAt: string;
}

export interface ReminderRuleRecord {
  id: string;
  userId: string;
  name: string;
  triggerType:
    | 'application_deadline'
    | 'interview_upcoming'
    | 'follow_up_due'
    | 'stage_sla_overdue'
    | 'saved_search_digest';
  leadHours: number;
  channels: NotificationChannel[];
  enabled: boolean;
  lastEvaluatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPreferenceRecord {
  userId: string;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  digestFrequency: 'instant' | 'daily' | 'weekly' | 'off';
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  mutedTypes: string[];
  updatedAt: string;
}
