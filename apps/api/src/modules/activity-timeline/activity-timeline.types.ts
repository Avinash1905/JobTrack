import { z } from 'zod';

export const ActivityCategoryEnum = z.enum([
  'application',
  'interview',
  'resume',
  'skill_prep',
  'outreach',
  'search',
  'offer',
  'system',
]);
export type ActivityCategory = z.infer<typeof ActivityCategoryEnum>;

export const ActivityEntityTypeEnum = z.enum([
  'job',
  'application',
  'interview',
  'resume',
  'skill',
  'company',
  'preset',
  'offer',
]);
export type ActivityEntityType = z.infer<typeof ActivityEntityTypeEnum>;

export const ActivityVisibilityEnum = z.enum(['private', 'mentor_shared', 'team_shared']);

export const CreateActivityEventBodySchema = z.object({
  category: ActivityCategoryEnum,
  actionCode: z.string().trim().min(2).max(64),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).default(''),
  entityType: ActivityEntityTypeEnum.nullable().optional(),
  entityId: z.string().min(2).max(64).nullable().optional(),
  entityLabel: z.string().trim().max(140).nullable().optional(),
  impactScore: z.number().int().min(0).max(100).optional(),
  xpAwarded: z.number().int().min(0).max(500).optional(),
  durationMinutes: z.number().int().min(0).max(600).default(0),
  visibility: ActivityVisibilityEnum.default('private'),
  isMilestone: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  correlationId: z.string().max(64).nullable().optional(),
  metadata: z.record(z.unknown()).default({}),
  occurredAt: z.string().optional(),
});
export type CreateActivityEventBody = z.infer<typeof CreateActivityEventBodySchema>;

export const UpdateActivityEventBodySchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(1500).optional(),
  visibility: ActivityVisibilityEnum.optional(),
  isMilestone: z.boolean().optional(),
  isPinned: z.boolean().optional(),
});
export type UpdateActivityEventBody = z.infer<typeof UpdateActivityEventBodySchema>;

export const AnnotateEventBodySchema = z.object({
  noteText: z.string().trim().min(1).max(1000),
  sentiment: z.enum(['positive', 'neutral', 'blocked', 'win']).default('neutral'),
});
export type AnnotateEventBody = z.infer<typeof AnnotateEventBodySchema>;

export const UpdateCadenceTargetsBodySchema = z.object({
  dailyMinEvents: z.number().int().min(1).max(30).default(3),
  weeklyTargetXp: z.number().int().min(50).max(5000).default(350),
  weeklyTargetMinutes: z.number().int().min(30).max(3000).default(420),
  focusCategories: z.array(ActivityCategoryEnum).min(1).max(8).default(['application', 'interview', 'skill_prep']),
  digestEnabled: z.boolean().default(true),
});
export type UpdateCadenceTargetsBody = z.infer<typeof UpdateCadenceTargetsBodySchema>;

export const ListActivityTimelineQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
  category: ActivityCategoryEnum.optional(),
  entityType: ActivityEntityTypeEnum.optional(),
  entityId: z.string().optional(),
  milestonesOnly: z.coerce.boolean().optional(),
  pinnedOnly: z.coerce.boolean().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  search: z.string().max(120).optional(),
});

export const ActivityEventIdParamSchema = z.object({
  eventId: z.string().min(4).max(64),
});

export interface ActivityTimelineEventRow {
  id: string;
  user_id: string;
  organization_id: string | null;
  category: ActivityCategory;
  action_code: string;
  title: string;
  description: string;
  entity_type: ActivityEntityType | null;
  entity_id: string | null;
  entity_label: string | null;
  impact_score: number;
  xp_awarded: number;
  duration_minutes: number;
  visibility: z.infer<typeof ActivityVisibilityEnum>;
  is_milestone: number;
  is_pinned: number;
  correlation_id: string | null;
  metadata_json: string;
  occurred_at: string;
  occurred_date: string;
  created_at: string;
}

export interface ActivityDailyRollupRow {
  user_id: string;
  activity_date: string;
  total_events: number;
  total_xp: number;
  total_minutes: number;
  applications_count: number;
  interviews_count: number;
  outreach_count: number;
  prep_count: number;
  intensity_level: number;
  updated_at: string;
}

export interface ActivityAnnotationRow {
  id: string;
  event_id: string;
  user_id: string;
  note_text: string;
  sentiment: 'positive' | 'neutral' | 'blocked' | 'win';
  created_at: string;
  updated_at: string;
}

export interface ActivityTimelineEventDto {
  id: string;
  userId: string;
  category: ActivityCategory;
  actionCode: string;
  title: string;
  description: string;
  entityType: ActivityEntityType | null;
  entityId: string | null;
  entityLabel: string | null;
  impactScore: number;
  xpAwarded: number;
  durationMinutes: number;
  visibility: z.infer<typeof ActivityVisibilityEnum>;
  isMilestone: boolean;
  isPinned: boolean;
  correlationId: string | null;
  metadata: Record<string, unknown>;
  occurredAt: string;
  occurredDate: string;
  annotations: ActivityAnnotationRow[];
}

export interface ActivityHeatmapCell {
  date: string;
  totalEvents: number;
  totalXp: number;
  totalMinutes: number;
  intensityLevel: 0 | 1 | 2 | 3 | 4;
}

export interface ActivityVelocitySummary {
  totalEvents: number;
  totalXp: number;
  totalHours: number;
  currentStreakDays: number;
  longestStreakDays: number;
  activeDaysLast30: number;
  weeklyXpProgressPct: number;
  weeklyMinutesProgressPct: number;
  momentumTrend: 'accelerating' | 'steady' | 'cooling';
  categoryBreakdown: Array<{
    category: ActivityCategory;
    events: number;
    xp: number;
    minutes: number;
    sharePct: number;
  }>;
  heatmapLast60Days: ActivityHeatmapCell[];
  insights: string[];
}
