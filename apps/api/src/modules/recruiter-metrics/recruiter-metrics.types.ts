import { z } from 'zod';

export const RoleFamilySchema = z.enum([
  'engineering',
  'product',
  'design',
  'data_ml',
  'gtm_sales',
  'operations',
  'executive',
]);
export type RoleFamily = z.infer<typeof RoleFamilySchema>;

export const SenioritySchema = z.enum([
  'intern',
  'entry',
  'mid',
  'senior',
  'staff',
  'principal',
  'director',
  'vp',
]);
export type Seniority = z.infer<typeof SenioritySchema>;

export const RequisitionStatusSchema = z.enum(['draft', 'open', 'on_hold', 'filled', 'cancelled']);
export type RequisitionStatus = z.infer<typeof RequisitionStatusSchema>;

export const RequisitionPrioritySchema = z.enum(['p0_critical', 'p1_high', 'p2', 'p3_low']);
export type RequisitionPriority = z.infer<typeof RequisitionPrioritySchema>;

export const SourceChannelSchema = z.enum([
  'linkedin_outbound',
  'inbound_career_site',
  'employee_referral',
  'github_sourcing',
  'agency_partner',
  'university_drive',
  'job_board',
  'talent_community',
]);
export type SourceChannel = z.infer<typeof SourceChannelSchema>;

export const AttributionModelSchema = z.enum([
  'first_touch',
  'last_touch',
  'linear',
  'time_decay',
  'u_shaped',
]);
export type AttributionModel = z.infer<typeof AttributionModelSchema>;

export const CreateRequisitionInputSchema = z.object({
  reqCode: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(160),
  department: z.string().trim().min(2).max(100),
  roleFamily: RoleFamilySchema,
  seniority: SenioritySchema,
  location: z.string().trim().min(2).max(120).default('Remote'),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).default('hybrid'),
  priority: RequisitionPrioritySchema.default('p2'),
  headcountTarget: z.coerce.number().int().min(1).max(200).default(1),
  targetSlaDays: z.coerce.number().int().min(7).max(365).default(45),
  complexityWeight: z.coerce.number().min(0.4).max(3.5).default(1.0),
  budgetAnnualMin: z.coerce.number().min(0).optional(),
  budgetAnnualMax: z.coerce.number().min(0).optional(),
  currency: z.string().trim().length(3).default('USD'),
  hiringManagerName: z.string().trim().max(120).default(''),
  openedAt: z.string().datetime().optional(),
  targetFillAt: z.string().datetime().optional(),
});
export type CreateRequisitionInput = z.infer<typeof CreateRequisitionInputSchema>;

export const UpdateRequisitionInputSchema = CreateRequisitionInputSchema.partial().extend({
  status: RequisitionStatusSchema.optional(),
  headcountFilled: z.coerce.number().int().min(0).max(200).optional(),
  filledAt: z.string().datetime().optional(),
});
export type UpdateRequisitionInput = z.infer<typeof UpdateRequisitionInputSchema>;

export const RecordPipelineSnapshotInputSchema = z.object({
  snapshotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourcedCount: z.coerce.number().int().min(0).default(0),
  appliedCount: z.coerce.number().int().min(0).default(0),
  screenedCount: z.coerce.number().int().min(0).default(0),
  assessmentCount: z.coerce.number().int().min(0).default(0),
  onsiteCount: z.coerce.number().int().min(0).default(0),
  offerExtendedCount: z.coerce.number().int().min(0).default(0),
  offerAcceptedCount: z.coerce.number().int().min(0).default(0),
  offerDeclinedCount: z.coerce.number().int().min(0).default(0),
  rejectedCount: z.coerce.number().int().min(0).default(0),
  withdrawnCount: z.coerce.number().int().min(0).default(0),
  medianStageDays: z.record(z.string(), z.coerce.number().min(0)).default({}),
  notes: z.string().max(2000).default(''),
});
export type RecordPipelineSnapshotInput = z.infer<typeof RecordPipelineSnapshotInputSchema>;

export const RecordSourceAttributionInputSchema = z.object({
  requisitionId: z.string().min(4),
  sourceChannel: SourceChannelSchema,
  attributionModel: AttributionModelSchema.default('linear'),
  candidatesSourced: z.coerce.number().int().min(0).default(0),
  qualifiedScreens: z.coerce.number().int().min(0).default(0),
  onsitesReached: z.coerce.number().int().min(0).default(0),
  offersExtended: z.coerce.number().int().min(0).default(0),
  hiresAccepted: z.coerce.number().int().min(0).default(0),
  spendUsd: z.coerce.number().min(0).default(0),
  qualityScoreAvg: z.coerce.number().min(0).max(5).default(3.5),
  retention90dRate: z.coerce.number().min(0).max(100).default(95),
  periodStart: z.string().min(4),
  periodEnd: z.string().min(4),
});
export type RecordSourceAttributionInput = z.infer<typeof RecordSourceAttributionInputSchema>;

export const UpsertCapacityPlanInputSchema = z.object({
  recruiterName: z.string().trim().min(2).max(120),
  recruiterEmail: z.string().trim().email(),
  podName: z.string().trim().min(2).max(100).default('Core Engineering'),
  weeklyCapacityHours: z.coerce.number().min(5).max(80).default(40),
  maxReqLoadPoints: z.coerce.number().min(4).max(60).default(18),
  activeReqCount: z.coerce.number().int().min(0).max(100).default(0),
  currentLoadPoints: z.coerce.number().min(0).max(100).default(0),
  avgFeedbackTurnaroundHours: z.coerce.number().min(1).max(240).default(24),
});
export type UpsertCapacityPlanInput = z.infer<typeof UpsertCapacityPlanInputSchema>;

export const ListRequisitionsQuerySchema = z.object({
  status: RequisitionStatusSchema.optional(),
  department: z.string().optional(),
  roleFamily: RoleFamilySchema.optional(),
  priority: RequisitionPrioritySchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListRequisitionsQuery = z.infer<typeof ListRequisitionsQuerySchema>;

export interface RequisitionRow {
  id: string;
  owner_user_id: string;
  organization_id: string | null;
  req_code: string;
  title: string;
  department: string;
  role_family: RoleFamily;
  seniority: Seniority;
  location: string;
  work_mode: 'remote' | 'hybrid' | 'onsite';
  status: RequisitionStatus;
  priority: RequisitionPriority;
  headcount_target: number;
  headcount_filled: number;
  target_sla_days: number;
  complexity_weight: number;
  budget_annual_min: number | null;
  budget_annual_max: number | null;
  currency: string;
  hiring_manager_name: string;
  opened_at: string;
  target_fill_at: string | null;
  filled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PipelineSnapshotRow {
  id: string;
  requisition_id: string;
  owner_user_id: string;
  snapshot_date: string;
  sourced_count: number;
  applied_count: number;
  screened_count: number;
  assessment_count: number;
  onsite_count: number;
  offer_extended_count: number;
  offer_accepted_count: number;
  offer_declined_count: number;
  rejected_count: number;
  withdrawn_count: number;
  median_stage_days_json: string;
  notes: string;
  created_at: string;
}

export interface SourceAttributionRow {
  id: string;
  requisition_id: string;
  owner_user_id: string;
  source_channel: SourceChannel;
  attribution_model: AttributionModel;
  candidates_sourced: number;
  qualified_screens: number;
  onsites_reached: number;
  offers_extended: number;
  hires_accepted: number;
  spend_usd: number;
  quality_score_avg: number;
  retention_90d_rate: number;
  period_start: string;
  period_end: string;
  created_at: string;
  updated_at: string;
}

export interface SlaBreachRow {
  id: string;
  requisition_id: string;
  owner_user_id: string;
  stage_name: string;
  expected_days: number;
  actual_days: number;
  severity: 'warning' | 'breach' | 'critical';
  impacted_candidates: number;
  remediation_action: string;
  status: 'open' | 'acknowledged' | 'resolved';
  detected_at: string;
  resolved_at: string | null;
}

export interface CapacityPlanRow {
  id: string;
  owner_user_id: string;
  recruiter_name: string;
  recruiter_email: string;
  pod_name: string;
  weekly_capacity_hours: number;
  max_req_load_points: number;
  active_req_count: number;
  current_load_points: number;
  utilization_pct: number;
  avg_feedback_turnaround_hours: number;
  updated_at: string;
  created_at: string;
}

export interface RequisitionRecord {
  id: string;
  ownerUserId: string;
  organizationId: string | null;
  reqCode: string;
  title: string;
  department: string;
  roleFamily: RoleFamily;
  seniority: Seniority;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  status: RequisitionStatus;
  priority: RequisitionPriority;
  headcountTarget: number;
  headcountFilled: number;
  targetSlaDays: number;
  complexityWeight: number;
  budgetAnnualMin: number | null;
  budgetAnnualMax: number | null;
  currency: string;
  hiringManagerName: string;
  openedAt: string;
  targetFillAt: string | null;
  filledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineSnapshotRecord {
  id: string;
  requisitionId: string;
  snapshotDate: string;
  sourcedCount: number;
  appliedCount: number;
  screenedCount: number;
  assessmentCount: number;
  onsiteCount: number;
  offerExtendedCount: number;
  offerAcceptedCount: number;
  offerDeclinedCount: number;
  rejectedCount: number;
  withdrawnCount: number;
  medianStageDays: Record<string, number>;
  notes: string;
  createdAt: string;
}
