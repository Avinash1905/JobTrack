import { z } from 'zod';

export const WORK_MODES = ['remote', 'hybrid', 'onsite'] as const;
export const LEVEL_BANDS = ['L3', 'L4', 'L5', 'L6', 'L7', 'M1', 'M2', 'EXEC'] as const;
export const REQ_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export const REQ_STATUSES = ['draft', 'open', 'on_hold', 'filled', 'cancelled'] as const;

export const PIPELINE_STAGES = [
  'sourced',
  'applied',
  'recruiter_screen',
  'hiring_manager',
  'technical_loop',
  'final_panel',
  'offer',
  'hired',
  'rejected',
  'withdrawn',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const SOURCE_CHANNELS = [
  'direct',
  'referral',
  'linkedin_outbound',
  'github_sourcing',
  'agency',
  'campus',
  'internal_transfer',
  'talent_pool',
] as const;

export type SourceChannel = (typeof SOURCE_CHANNELS)[number];

export const PANEL_ROUND_TYPES = [
  'recruiter_screen',
  'coding',
  'system_design',
  'architecture',
  'behavioral',
  'hiring_manager',
  'bar_raiser',
] as const;

export const PANEL_RECOMMENDATIONS = [
  'strong_hire',
  'hire',
  'lean_hire',
  'lean_no',
  'no_hire',
] as const;

export type PanelRecommendation = (typeof PANEL_RECOMMENDATIONS)[number];

export const CreateRequisitionInputSchema = z.object({
  reqCode: z.string().min(3).max(40),
  title: z.string().min(3).max(160),
  department: z.string().min(2).max(100),
  hiringManagerName: z.string().min(2).max(120),
  location: z.string().min(2).max(120),
  workMode: z.enum(WORK_MODES).default('hybrid'),
  levelBand: z.enum(LEVEL_BANDS).default('L5'),
  headcountTarget: z.number().int().min(1).max(100).default(1),
  compBandMin: z.number().min(0),
  compBandMax: z.number().min(0),
  currency: z.string().min(3).max(8).default('USD'),
  slaDaysTarget: z.number().int().min(7).max(180).default(35),
  priority: z.enum(REQ_PRIORITIES).default('high'),
  targetStartDate: z.string().optional(),
  jobId: z.string().optional(),
});

export const UpdateRequisitionInputSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  hiringManagerName: z.string().min(2).max(120).optional(),
  headcountTarget: z.number().int().min(1).max(100).optional(),
  compBandMin: z.number().min(0).optional(),
  compBandMax: z.number().min(0).optional(),
  slaDaysTarget: z.number().int().min(7).max(180).optional(),
  priority: z.enum(REQ_PRIORITIES).optional(),
  status: z.enum(REQ_STATUSES).optional(),
  targetStartDate: z.string().nullable().optional(),
});

export const ListRequisitionsQuerySchema = z.object({
  status: z.enum(REQ_STATUSES).optional(),
  priority: z.enum(REQ_PRIORITIES).optional(),
  department: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const AddPipelineCandidateInputSchema = z.object({
  requisitionId: z.string().min(4),
  candidateUserId: z.string().optional(),
  candidateName: z.string().min(2).max(140),
  candidateEmail: z.string().email(),
  currentTitle: z.string().max(140).default(''),
  currentCompany: z.string().max(140).default(''),
  stage: z.enum(PIPELINE_STAGES).default('applied'),
  sourceChannel: z.enum(SOURCE_CHANNELS).default('direct'),
  matchScore: z.number().min(0).max(100).default(70),
  expectedComp: z.number().min(0).optional(),
  noticePeriodDays: z.number().int().min(0).max(180).default(14),
  priorityFlag: z.boolean().default(false),
  tags: z.array(z.string().max(40)).max(20).default([]),
  recruiterNotes: z.string().max(5000).default(''),
});

export const MoveCandidateStageInputSchema = z.object({
  toStage: z.enum(PIPELINE_STAGES),
  rationale: z.string().max(2000).default(''),
  rejectionReason: z.string().max(500).optional(),
});

export const BatchMoveCandidatesInputSchema = z.object({
  candidateIds: z.array(z.string().min(4)).min(1).max(50),
  toStage: z.enum(PIPELINE_STAGES),
  rationale: z.string().max(1000).default('Batch pipeline update'),
});

export const SubmitPanelScorecardInputSchema = z.object({
  requisitionId: z.string().min(4),
  candidateId: z.string().min(4),
  panelistName: z.string().min(2).max(120),
  panelistRole: z.string().min(2).max(100),
  roundType: z.enum(PANEL_ROUND_TYPES),
  technicalScore: z.number().int().min(1).max(5),
  communicationScore: z.number().int().min(1).max(5),
  ownershipScore: z.number().int().min(1).max(5),
  problemSolvingScore: z.number().int().min(1).max(5),
  recommendation: z.enum(PANEL_RECOMMENDATIONS),
  calibrationWeight: z.number().min(0.5).max(2.0).default(1.0),
  strengths: z.array(z.string().max(240)).max(10).default([]),
  concerns: z.array(z.string().max(240)).max(10).default([]),
  feedbackSummary: z.string().max(5000).default(''),
});

export const CreateOfferApprovalInputSchema = z.object({
  requisitionId: z.string().min(4),
  candidateId: z.string().min(4),
  baseSalary: z.number().positive(),
  equityAnnualValue: z.number().min(0).default(0),
  signOnBonus: z.number().min(0).default(0),
  currency: z.string().min(3).max(8).default('USD'),
  expiresInDays: z.number().int().min(1).max(60).default(7),
  approverNotes: z.string().max(2000).default(''),
});

export const DecideOfferInputSchema = z.object({
  approvalStatus: z.enum(['pending_approval', 'approved', 'extended', 'accepted', 'declined', 'revoked']),
  approverNotes: z.string().max(2000).optional(),
});

export const FinalizeCalibrationInputSchema = z.object({
  consensusDecision: z.enum(['pending', 'strong_hire', 'hire', 'hold_for_debrief', 'no_hire']),
  dissentNotes: z.string().max(3000).default(''),
  actionItems: z.array(z.string().max(240)).max(12).default([]),
});

export interface RequisitionRow {
  id: string;
  owner_user_id: string;
  organization_id: string | null;
  job_id: string | null;
  req_code: string;
  title: string;
  department: string;
  hiring_manager_name: string;
  location: string;
  work_mode: 'remote' | 'hybrid' | 'onsite';
  level_band: 'L3' | 'L4' | 'L5' | 'L6' | 'L7' | 'M1' | 'M2' | 'EXEC';
  headcount_target: number;
  headcount_filled: number;
  comp_band_min: number;
  comp_band_max: number;
  currency: string;
  sla_days_target: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'draft' | 'open' | 'on_hold' | 'filled' | 'cancelled';
  target_start_date: string | null;
  opened_at: string;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PipelineCandidateRow {
  id: string;
  requisition_id: string;
  owner_user_id: string;
  candidate_user_id: string | null;
  candidate_name: string;
  candidate_email: string;
  current_title: string;
  current_company: string;
  stage: PipelineStage;
  source_channel: SourceChannel;
  match_score: number;
  expected_comp: number | null;
  notice_period_days: number;
  priority_flag: number;
  sla_deadline_at: string;
  stage_entered_at: string;
  last_activity_at: string;
  tags_json: string;
  recruiter_notes: string;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface PanelScorecardRow {
  id: string;
  requisition_id: string;
  candidate_id: string;
  reviewer_user_id: string;
  panelist_name: string;
  panelist_role: string;
  round_type: (typeof PANEL_ROUND_TYPES)[number];
  technical_score: number;
  communication_score: number;
  ownership_score: number;
  problem_solving_score: number;
  recommendation: PanelRecommendation;
  calibration_weight: number;
  strengths_json: string;
  concerns_json: string;
  feedback_summary: string;
  submitted_at: string;
  updated_at: string;
}

export interface SlaAlertRow {
  id: string;
  requisition_id: string;
  candidate_id: string;
  owner_user_id: string;
  alert_type: 'stage_sla_warning' | 'stage_sla_breach' | 'feedback_overdue' | 'offer_expiring';
  severity: 'info' | 'warning' | 'critical';
  stage_name: string;
  hours_overdue: number;
  status: 'open' | 'acknowledged' | 'resolved';
  escalation_note: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OfferApprovalRow {
  id: string;
  requisition_id: string;
  candidate_id: string;
  owner_user_id: string;
  base_salary: number;
  equity_annual_value: number;
  sign_on_bonus: number;
  total_first_year_comp: number;
  currency: string;
  compa_ratio: number;
  required_approval_tier: 'recruiter' | 'hiring_manager' | 'vp_finance';
  approval_status: 'draft' | 'pending_approval' | 'approved' | 'extended' | 'accepted' | 'declined' | 'revoked';
  approver_notes: string;
  expires_at: string;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShortlistRankedCandidate {
  candidateId: string;
  candidateName: string;
  stage: PipelineStage;
  sourceChannel: SourceChannel;
  compositeRankScore: number;
  matchScore: number;
  panelWeightedScore: number;
  slaUrgencyBoost: number;
  riskFlags: string[];
}

export interface FunnelStageMetric {
  stage: PipelineStage;
  count: number;
  conversionFromPreviousPct: number;
  avgDwellHours: number;
  slaTargetHours: number;
  bottleneckSeverity: 'healthy' | 'watch' | 'critical';
}

export interface SourceRoiMetric {
  sourceChannel: SourceChannel;
  totalApplicants: number;
  onsiteReached: number;
  offersExtended: number;
  hiredCount: number;
  onsiteYieldPct: number;
  hireYieldPct: number;
  avgMatchScore: number;
  estimatedCostPerHireUsd: number;
  efficiencyScore: number;
}
