import { z } from 'zod';

export const CandidateReportTypeEnum = z.enum([
  'executive_funnel',
  'interview_conversion',
  'compensation_benchmark',
  'skill_gap_readiness',
  'weekly_digest',
  'mentor_review',
]);
export type CandidateReportType = z.infer<typeof CandidateReportTypeEnum>;

export const ReportSectionEnum = z.enum([
  'kpi_summary',
  'funnel_conversion',
  'source_attribution',
  'interview_outcomes',
  'compensation_positioning',
  'skill_readiness',
  'action_plan',
]);

export const GenerateReportBodySchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  reportType: CandidateReportTypeEnum.default('executive_funnel'),
  periodDays: z.number().int().min(7).max(365).default(30),
  templateId: z.string().min(4).max(64).optional(),
  sections: z.array(ReportSectionEnum).min(1).max(7).optional(),
  enableShareLink: z.boolean().default(false),
});
export type GenerateReportBody = z.infer<typeof GenerateReportBodySchema>;

export const CreateScheduleBodySchema = z.object({
  reportType: CandidateReportTypeEnum,
  cadence: z.enum(['weekly', 'biweekly', 'monthly']).default('weekly'),
  deliveryChannel: z.enum(['in_app', 'email', 'json_webhook']).default('in_app'),
  recipientEmail: z.string().email().max(180).nullable().optional(),
  templateId: z.string().min(4).max(64).optional(),
});
export type CreateScheduleBody = z.infer<typeof CreateScheduleBodySchema>;

export const CreateTemplateBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  reportType: CandidateReportTypeEnum,
  description: z.string().trim().max(400).default(''),
  sections: z.array(ReportSectionEnum).min(1).max(7),
  defaultPeriodDays: z.number().int().min(7).max(365).default(30),
});
export type CreateTemplateBody = z.infer<typeof CreateTemplateBodySchema>;

export const ListReportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  reportType: CandidateReportTypeEnum.optional(),
});

export const ReportIdParamSchema = z.object({
  reportId: z.string().min(4).max(64),
});

export const ScheduleIdParamSchema = z.object({
  scheduleId: z.string().min(4).max(64),
});

export interface ReportApplicationRow {
  id: string;
  company_name: string;
  job_title: string;
  status: string;
  stage_key: string;
  source: string;
  expected_salary: number | null;
  offered_salary: number | null;
  match_score: number | null;
  applied_at: string | null;
  created_at: string;
}

export interface ReportInterviewRow {
  id: string;
  application_id: string;
  round_type: string;
  status: string;
  outcome: string | null;
  scheduled_at: string;
}

export interface CandidateReportTemplateRow {
  id: string;
  user_id: string | null;
  name: string;
  report_type: CandidateReportType;
  description: string;
  sections_json: string;
  default_period_days: number;
  is_system_preset: number;
  created_at: string;
  updated_at: string;
}

export interface CandidateReportSnapshotRow {
  id: string;
  user_id: string;
  template_id: string | null;
  title: string;
  report_type: CandidateReportType;
  period_start: string;
  period_end: string;
  metrics_json: string;
  funnel_stages_json: string;
  recommendations_json: string;
  narrative_markdown: string;
  readiness_index: number;
  generation_status: 'generating' | 'ready' | 'failed' | 'archived';
  share_token: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CandidateReportScheduleRow {
  id: string;
  user_id: string;
  template_id: string | null;
  report_type: CandidateReportType;
  cadence: 'weekly' | 'biweekly' | 'monthly';
  delivery_channel: 'in_app' | 'email' | 'json_webhook';
  recipient_email: string | null;
  is_enabled: number;
  last_run_at: string | null;
  next_run_at: string;
  created_at: string;
  updated_at: string;
}

export interface FunnelStageMetric {
  stage: string;
  label: string;
  count: number;
  conversionFromPrevPct: number;
  conversionFromStartPct: number;
  benchmarkStatus: 'top_quartile' | 'above_median' | 'below_median' | 'needs_attention';
}

export interface SourceAttributionMetric {
  source: string;
  applications: number;
  interviews: number;
  offers: number;
  callbackRatePct: number;
}

export interface CompensationSummaryMetrics {
  avgExpectedSalary: number;
  maxExpectedSalary: number;
  avgOfferedSalary: number;
  maxOfferedSalary: number;
  offerCount: number;
  deltaVsTargetPct: number;
}

export interface ReportActionRecommendation {
  priority: 'high' | 'medium' | 'low';
  area: 'top_of_funnel' | 'interview_prep' | 'referrals' | 'compensation' | 'follow_up';
  title: string;
  rationale: string;
  expectedImpact: string;
}

export interface CandidateReportMetricsPayload {
  totalApplications: number;
  activeApplications: number;
  interviewsScheduled: number;
  interviewsCompleted: number;
  offersReceived: number;
  avgMatchScore: number;
  screenCallbackRatePct: number;
  interviewToOfferPct: number;
  referralSharePct: number;
  sourceAttribution: SourceAttributionMetric[];
  compensation: CompensationSummaryMetrics;
}

export interface CandidateReportSnapshotDto {
  id: string;
  userId: string;
  templateId: string | null;
  title: string;
  reportType: CandidateReportType;
  periodStart: string;
  periodEnd: string;
  metrics: CandidateReportMetricsPayload;
  funnelStages: FunnelStageMetric[];
  recommendations: ReportActionRecommendation[];
  narrativeMarkdown: string;
  readinessIndex: number;
  generationStatus: 'generating' | 'ready' | 'failed' | 'archived';
  shareToken: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}
