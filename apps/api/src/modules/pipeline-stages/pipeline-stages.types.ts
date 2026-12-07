import { z } from 'zod';

export const PipelineStageKeySchema = z.enum([
  'saved',
  'applied',
  'recruiter_screen',
  'technical_screen',
  'onsite_loop',
  'offer_received',
  'offer_accepted',
  'rejected',
  'withdrawn',
]);
export type PipelineStageKey = z.infer<typeof PipelineStageKeySchema>;

export const ActionItemTypeSchema = z.enum([
  'follow_up',
  'resume_tailor',
  'referral_ping',
  'take_home',
  'thank_you',
  'offer_review',
]);
export type ActionItemType = z.infer<typeof ActionItemTypeSchema>;

export const PriorityLevelSchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type PriorityLevel = z.infer<typeof PriorityLevelSchema>;

export const ActionItemStatusSchema = z.enum(['open', 'completed', 'snoozed', 'cancelled']);
export type ActionItemStatus = z.infer<typeof ActionItemStatusSchema>;

export const UpsertStageConfigBodySchema = z.object({
  stageKey: PipelineStageKeySchema,
  label: z.string().trim().min(2).max(80),
  sortOrder: z.number().int().min(1).max(30),
  wipLimit: z.number().int().min(1).max(200).nullable().optional(),
  slaDays: z.number().int().min(1).max(180).default(7),
  colorHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#4f46e5'),
  isTerminal: z.boolean().default(false),
  exitCriteria: z.array(z.string().trim().min(1).max(160)).max(10).default([]),
});
export type UpsertStageConfigBody = z.infer<typeof UpsertStageConfigBodySchema>;

export const TransitionApplicationBodySchema = z.object({
  applicationId: z.string().trim().min(4).max(80),
  toStage: PipelineStageKeySchema,
  transitionReason: z.string().trim().max(500).default(''),
  enforceWipLimit: z.boolean().default(true),
  bypassStateCheck: z.boolean().default(false),
});
export type TransitionApplicationBody = z.infer<typeof TransitionApplicationBodySchema>;

export const CreateActionItemBodySchema = z.object({
  applicationId: z.string().trim().min(4).max(80),
  stageKey: PipelineStageKeySchema,
  title: z.string().trim().min(3).max(160),
  itemType: ActionItemTypeSchema,
  dueAt: z.string().trim().min(10).max(40),
  priority: PriorityLevelSchema.default('medium'),
  notes: z.string().trim().max(1000).default(''),
});
export type CreateActionItemBody = z.infer<typeof CreateActionItemBodySchema>;

export const UpdateActionItemBodySchema = z.object({
  status: ActionItemStatusSchema.optional(),
  priority: PriorityLevelSchema.optional(),
  dueAt: z.string().trim().min(10).max(40).optional(),
  notes: z.string().trim().max(1000).optional(),
});
export type UpdateActionItemBody = z.infer<typeof UpdateActionItemBodySchema>;

export const UpsertOfferScenarioBodySchema = z.object({
  applicationId: z.string().trim().min(4).max(80),
  companyName: z.string().trim().min(1).max(120),
  roleTitle: z.string().trim().min(2).max(140),
  baseSalaryUsd: z.number().min(0).max(2_000_000),
  annualBonusUsd: z.number().min(0).max(2_000_000).default(0),
  equityAnnualUsd: z.number().min(0).max(5_000_000).default(0),
  signOnBonusUsd: z.number().min(0).max(1_000_000).default(0),
  colaIndex: z.number().min(0.2).max(3.0).default(1.0),
  growthProbability: z.number().min(0.1).max(1.0).default(0.85),
  decisionStatus: z.enum(['evaluating', 'countered', 'accepted', 'declined']).default('evaluating'),
  notes: z.string().trim().max(2000).default(''),
});
export type UpsertOfferScenarioBody = z.infer<typeof UpsertOfferScenarioBodySchema>;

export const IdParamSchema = z.object({
  id: z.string().trim().min(4).max(80),
});

export interface PipelineStageConfigRow {
  id: string;
  user_id: string;
  stage_key: PipelineStageKey;
  label: string;
  sort_order: number;
  wip_limit: number | null;
  sla_days: number;
  color_hex: string;
  is_terminal: number;
  exit_criteria_json: string;
  created_at: string;
  updated_at: string;
}

export interface ApplicationBoardRow {
  id: string;
  user_id: string;
  company_name: string;
  job_title: string;
  location: string | null;
  work_mode: string;
  status: string;
  stage_key: string;
  priority: PriorityLevel;
  expected_salary: number | null;
  offered_salary: number | null;
  match_score: number | null;
  applied_at: string | null;
  deadline_at: string | null;
  follow_up_at: string | null;
  stage_entered_at: string;
  archived_at: string | null;
  updated_at: string;
}

export interface StageTransitionRow {
  id: string;
  user_id: string;
  application_id: string;
  from_stage: string;
  to_stage: string;
  dwell_hours: number;
  sla_breached: number;
  transition_reason: string;
  actor_role: string;
  transitioned_at: string;
}

export interface ActionItemRow {
  id: string;
  user_id: string;
  application_id: string;
  stage_key: string;
  title: string;
  item_type: ActionItemType;
  due_at: string;
  priority: PriorityLevel;
  status: ActionItemStatus;
  completed_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface OfferScenarioRow {
  id: string;
  user_id: string;
  application_id: string;
  company_name: string;
  role_title: string;
  base_salary_usd: number;
  annual_bonus_usd: number;
  equity_annual_usd: number;
  sign_on_bonus_usd: number;
  cola_index: number;
  growth_probability: number;
  effective_total_comp_usd: number;
  cola_adjusted_comp_usd: number;
  decision_status: 'evaluating' | 'countered' | 'accepted' | 'declined';
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface StageHealthSnapshot {
  stageKey: PipelineStageKey;
  label: string;
  sortOrder: number;
  wipLimit: number | null;
  slaDays: number;
  colorHex: string;
  isTerminal: boolean;
  cardCount: number;
  wipExceeded: boolean;
  slaBreachedCards: number;
  avgDwellHours: number;
}

export interface PipelineVelocityReport {
  totalActiveApplications: number;
  totalTerminalApplications: number;
  overallConversionRatePct: number;
  offerConversionRatePct: number;
  slaBreachCount: number;
  bottleneckStage: string | null;
  stageHealth: StageHealthSnapshot[];
  funnelConversions: Array<{ stageKey: string; count: number; pctOfTotal: number }>;
}

export const CreateAutomationRuleBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  triggerEvent: z.enum(['on_stage_enter', 'on_sla_warning', 'on_sla_breach', 'on_offer_received']),
  sourceStageKey: PipelineStageKeySchema.nullable().optional(),
  actionType: z.enum(['create_action_item', 'flag_priority_urgent', 'send_reminder_digest', 'archive_stale']),
  actionConfig: z.record(z.unknown()).default({}),
  isEnabled: z.boolean().default(true),
});
export type CreateAutomationRuleBody = z.infer<typeof CreateAutomationRuleBodySchema>;

export interface AutomationRuleRow {
  id: string;
  user_id: string;
  name: string;
  trigger_event: 'on_stage_enter' | 'on_sla_warning' | 'on_sla_breach' | 'on_offer_received';
  source_stage_key: string | null;
  action_type: 'create_action_item' | 'flag_priority_urgent' | 'send_reminder_digest' | 'archive_stale';
  action_config_json: string;
  is_enabled: number;
  execution_count: number;
  created_at: string;
  updated_at: string;
}
