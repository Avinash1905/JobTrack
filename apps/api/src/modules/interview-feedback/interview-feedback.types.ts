import { z } from 'zod';

export const RecommendationSchema = z.enum([
  'strong_hire',
  'hire',
  'lean_hire',
  'lean_no',
  'no_hire',
]);
export type Recommendation = z.infer<typeof RecommendationSchema>;

export const CompetencySignalSchema = z.enum([
  'strong_positive',
  'positive',
  'mixed',
  'negative',
  'red_flag',
]);
export type CompetencySignal = z.infer<typeof CompetencySignalSchema>;

export const ConsensusDecisionStatusSchema = z.enum([
  'offer_approved',
  'hold_additional_round',
  'reject',
  'pending_debrief',
]);
export type ConsensusDecisionStatus = z.infer<typeof ConsensusDecisionStatusSchema>;

export const RubricCompetencyInputSchema = z.object({
  key: z.string().trim().min(2).max(60),
  label: z.string().trim().min(2).max(120),
  weight: z.coerce.number().min(0.25).max(3.0).default(1.0),
  description: z.string().max(500).default(''),
});

export const CreateRubricTemplateSchema = z.object({
  name: z.string().trim().min(3).max(160),
  roleFamily: z.string().trim().min(2).max(80),
  seniority: z.string().trim().min(2).max(60),
  interviewRound: z.string().trim().min(2).max(100),
  competencies: z.array(RubricCompetencyInputSchema).min(1).max(12),
  passingThreshold: z.coerce.number().min(1).max(5).default(3.5),
  requireEvidenceQuotes: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});
export type CreateRubricTemplateInput = z.infer<typeof CreateRubricTemplateSchema>;

export const CompetencyRatingInputSchema = z.object({
  competencyKey: z.string().trim().min(2).max(60),
  competencyLabel: z.string().trim().min(2).max(120),
  weight: z.coerce.number().min(0.25).max(3.0).default(1.0),
  score: z.coerce.number().int().min(1).max(5),
  signalType: CompetencySignalSchema.default('positive'),
  evidenceNote: z.string().max(2000).default(''),
});
export type CompetencyRatingInput = z.infer<typeof CompetencyRatingInputSchema>;

export const CreateScorecardPacketSchema = z.object({
  applicationId: z.string().optional(),
  interviewId: z.string().optional(),
  rubricTemplateId: z.string().optional(),
  candidateName: z.string().trim().min(2).max(140),
  candidateEmail: z.string().trim().email().optional(),
  roleTitle: z.string().trim().min(2).max(160),
  companyName: z.string().trim().min(1).max(160),
  interviewRound: z.string().trim().min(2).max(100),
  interviewerName: z.string().trim().min(2).max(140),
  interviewerRole: z.string().trim().min(2).max(100).default('Staff Engineer'),
  recommendation: RecommendationSchema,
  confidenceLevel: z.coerce.number().int().min(1).max(5).default(3),
  blindLocked: z.boolean().default(true),
  strengthsSummary: z.string().max(6000).default(''),
  concernsSummary: z.string().max(6000).default(''),
  followUpProbes: z.array(z.string().trim().min(1)).max(15).default([]),
  evidenceQuotes: z.array(z.string().trim().min(1)).max(20).default([]),
  ratings: z.array(CompetencyRatingInputSchema).min(1).max(12),
});
export type CreateScorecardPacketInput = z.infer<typeof CreateScorecardPacketSchema>;

export const UpdateScorecardPacketSchema = CreateScorecardPacketSchema.partial().extend({
  blindLocked: z.boolean().optional(),
});
export type UpdateScorecardPacketInput = z.infer<typeof UpdateScorecardPacketSchema>;

export const CreateCalibrationSessionSchema = z.object({
  title: z.string().trim().min(3).max(160),
  roleFamily: z.string().trim().min(2).max(80),
  facilitatorName: z.string().trim().min(2).max(120),
  participantCount: z.coerce.number().int().min(2).max(50).default(4),
  baselineMeanScore: z.coerce.number().min(1).max(5).default(3.4),
  varianceThreshold: z.coerce.number().min(0.2).max(2.5).default(0.85),
  scheduledAt: z.string().datetime(),
});
export type CreateCalibrationSessionInput = z.infer<typeof CreateCalibrationSessionSchema>;

export const FinalizeConsensusDecisionSchema = z.object({
  applicationId: z.string().optional(),
  candidateName: z.string().trim().min(2).max(140),
  roleTitle: z.string().trim().min(2).max(160),
  finalDecision: ConsensusDecisionStatusSchema,
  decidedBy: z.string().trim().min(2).max(140),
  rationaleMarkdown: z.string().trim().min(10).max(10000),
});
export type FinalizeConsensusDecisionInput = z.infer<typeof FinalizeConsensusDecisionSchema>;

export const ListPacketsQuerySchema = z.object({
  candidateName: z.string().optional(),
  roleTitle: z.string().optional(),
  recommendation: RecommendationSchema.optional(),
  viewerInterviewer: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListPacketsQuery = z.infer<typeof ListPacketsQuerySchema>;

export interface RubricTemplateRow {
  id: string;
  owner_user_id: string;
  organization_id: string | null;
  name: string;
  role_family: string;
  seniority: string;
  interview_round: string;
  competencies_json: string;
  passing_threshold: number;
  require_evidence_quotes: number;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface ScorecardPacketRow {
  id: string;
  owner_user_id: string;
  application_id: string | null;
  interview_id: string | null;
  rubric_template_id: string | null;
  candidate_name: string;
  candidate_email: string | null;
  role_title: string;
  company_name: string;
  interview_round: string;
  interviewer_name: string;
  interviewer_role: string;
  recommendation: Recommendation;
  confidence_level: number;
  overall_score: number;
  blind_locked: number;
  strengths_summary: string;
  concerns_summary: string;
  follow_up_probes_json: string;
  evidence_quotes_json: string;
  linter_score: number;
  linter_flags_json: string;
  submitted_at: string;
  created_at: string;
  updated_at: string;
}

export interface CompetencyRatingRow {
  id: string;
  packet_id: string;
  competency_key: string;
  competency_label: string;
  weight: number;
  score: number;
  signal_type: CompetencySignal;
  evidence_note: string;
  created_at: string;
}

export interface CalibrationSessionRow {
  id: string;
  owner_user_id: string;
  title: string;
  role_family: string;
  facilitator_name: string;
  participant_count: number;
  baseline_mean_score: number;
  variance_threshold: number;
  findings_json: string;
  action_items_json: string;
  status: 'scheduled' | 'in_review' | 'calibrated' | 'archived';
  scheduled_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface ConsensusDecisionRow {
  id: string;
  owner_user_id: string;
  application_id: string | null;
  candidate_name: string;
  role_title: string;
  final_decision: ConsensusDecisionStatus;
  weighted_panel_score: number;
  agreement_index: number;
  split_panel_detected: number;
  decided_by: string;
  rationale_markdown: string;
  packet_ids_json: string;
  decided_at: string;
  created_at: string;
}

export interface ScorecardPacketRecord {
  id: string;
  ownerUserId: string;
  applicationId: string | null;
  interviewId: string | null;
  rubricTemplateId: string | null;
  candidateName: string;
  candidateEmail: string | null;
  roleTitle: string;
  companyName: string;
  interviewRound: string;
  interviewerName: string;
  interviewerRole: string;
  recommendation: Recommendation | 'redacted_blind';
  confidenceLevel: number;
  overallScore: number | null;
  blindLocked: boolean;
  blindRedactedForViewer: boolean;
  strengthsSummary: string;
  concernsSummary: string;
  followUpProbes: string[];
  evidenceQuotes: string[];
  linterScore: number;
  linterFlags: Array<{ ruleCode: string; severity: string; matchedPhrase: string; suggestion: string }>;
  ratings: Array<{
    competencyKey: string;
    competencyLabel: string;
    weight: number;
    score: number | null;
    signalType: CompetencySignal;
    evidenceNote: string;
  }>;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
}
