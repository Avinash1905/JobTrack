import { z } from 'zod';

export const WIDGET_TYPES = [
  'pipeline_funnel',
  'weekly_velocity_spark',
  'upcoming_interviews',
  'offer_comp_radar',
  'career_readiness_gauge',
  'company_watchlist_pulse',
  'action_inbox',
  'streak_xp_ring',
  'goal_pacing_meter',
  'recent_notes_feed',
] as const;
export type WidgetType = (typeof WIDGET_TYPES)[number];

export const ACTION_CATEGORIES = [
  'interview_prep',
  'follow_up',
  'offer_deadline',
  'skill_gap',
  'profile_hygiene',
] as const;

export const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(80),
  templateKey: z
    .enum(['active_job_seeker', 'interview_sprint_war_room', 'passive_benchmark_cockpit', 'custom'])
    .default('active_job_seeker'),
  columnsCount: z.union([z.literal(4), z.literal(6), z.literal(12)]).default(12),
  refreshIntervalSec: z.number().int().min(30).max(3600).default(300),
  density: z.enum(['compact', 'comfortable', 'spacious']).default('comfortable'),
  setAsDefault: z.boolean().default(true),
});
export type CreateWorkspaceBody = z.infer<typeof createWorkspaceSchema>;

export const addWidgetSchema = z.object({
  widgetType: z.enum(WIDGET_TYPES),
  title: z.string().min(2).max(80).optional(),
  gridX: z.number().int().min(0).max(11).default(0),
  gridY: z.number().int().min(0).default(0),
  gridW: z.number().int().min(2).max(12).default(4),
  gridH: z.number().int().min(1).max(8).default(2),
  config: z.record(z.unknown()).default({}),
  isPinned: z.boolean().default(false),
});
export type AddWidgetBody = z.infer<typeof addWidgetSchema>;

export const updateWidgetSchema = z.object({
  title: z.string().min(2).max(80).optional(),
  gridX: z.number().int().min(0).max(11).optional(),
  gridY: z.number().int().min(0).optional(),
  gridW: z.number().int().min(2).max(12).optional(),
  gridH: z.number().int().min(1).max(8).optional(),
  config: z.record(z.unknown()).optional(),
  isPinned: z.boolean().optional(),
  isVisible: z.boolean().optional(),
});
export type UpdateWidgetBody = z.infer<typeof updateWidgetSchema>;

export const batchLayoutSchema = z.object({
  widgets: z
    .array(
      z.object({
        id: z.string().min(4).max(64),
        gridX: z.number().int().min(0).max(11),
        gridY: z.number().int().min(0),
        gridW: z.number().int().min(2).max(12),
        gridH: z.number().int().min(1).max(8),
      })
    )
    .min(1)
    .max(30),
  autoPack: z.boolean().default(true),
});
export type BatchLayoutBody = z.infer<typeof batchLayoutSchema>;

export const createPinSchema = z.object({
  entityType: z.enum(['job', 'application', 'company', 'report', 'career_track', 'interview']),
  entityId: z.string().min(2).max(64),
  label: z.string().min(2).max(100),
  subtitle: z.string().max(140).default(''),
  targetRoute: z.string().min(1).max(160),
});
export type CreatePinBody = z.infer<typeof createPinSchema>;

export const createActionSchema = z.object({
  category: z.enum(ACTION_CATEGORIES),
  title: z.string().min(3).max(140),
  description: z.string().max(500).default(''),
  dueAt: z.string().datetime().nullable().optional(),
  actionRoute: z.string().min(1).max(160).default('/dashboard'),
});
export type CreateActionBody = z.infer<typeof createActionSchema>;

export const updateActionStatusSchema = z.object({
  status: z.enum(['open', 'snoozed', 'completed', 'dismissed']),
});
export type UpdateActionStatusBody = z.infer<typeof updateActionStatusSchema>;

export const telemetryEventSchema = z.object({
  workspaceId: z.string().optional(),
  widgetId: z.string().optional(),
  widgetType: z.enum(WIDGET_TYPES),
  eventType: z.enum(['impression', 'click', 'expand', 'refresh', 'reposition', 'hide']),
  renderMs: z.number().int().min(0).max(60000).default(12),
});
export type TelemetryEventBody = z.infer<typeof telemetryEventSchema>;

export const workspaceIdParamSchema = z.object({ workspaceId: z.string().min(4).max(64) });
export const widgetParamSchema = z.object({
  workspaceId: z.string().min(4).max(64),
  widgetId: z.string().min(4).max(64),
});
export const pinIdParamSchema = z.object({ pinId: z.string().min(4).max(64) });
export const actionIdParamSchema = z.object({ actionId: z.string().min(4).max(64) });

export interface WorkspaceRow {
  id: string;
  user_id: string;
  name: string;
  template_key: string;
  columns_count: number;
  refresh_interval_sec: number;
  density: string;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface WidgetRow {
  id: string;
  workspace_id: string;
  user_id: string;
  widget_type: WidgetType;
  title: string;
  grid_x: number;
  grid_y: number;
  grid_w: number;
  grid_h: number;
  config_json: string;
  is_pinned: number;
  is_visible: number;
  created_at: string;
  updated_at: string;
}

export interface PinnedItemRow {
  id: string;
  user_id: string;
  entity_type: string;
  entity_id: string;
  label: string;
  subtitle: string;
  target_route: string;
  sort_order: number;
  created_at: string;
}

export interface ActionFeedRow {
  id: string;
  user_id: string;
  category: string;
  title: string;
  description: string;
  urgency_score: number;
  due_at: string | null;
  action_route: string;
  status: string;
  created_at: string;
  updated_at: string;
}
