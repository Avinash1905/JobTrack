import { z } from 'zod';

export const REPORT_DATASETS = [
  'applications_funnel',
  'interview_loops',
  'compensation_offers',
  'source_attribution',
  'career_velocity',
  'cohort_retention',
] as const;
export const REPORT_CHART_TYPES = ['bar', 'line', 'funnel', 'table', 'area', 'kpi_grid'] as const;
export const REPORT_EXPORT_FORMATS = ['csv', 'json', 'markdown', 'html'] as const;
export const REPORT_CADENCES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;

export type ReportDataset = (typeof REPORT_DATASETS)[number];
export type ReportChartType = (typeof REPORT_CHART_TYPES)[number];
export type ReportExportFormat = (typeof REPORT_EXPORT_FORMATS)[number];
export type ReportCadence = (typeof REPORT_CADENCES)[number];

export const createReportDefSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().max(400).default(''),
  templateKey: z.string().max(80).default('custom'),
  dataset: z.enum(REPORT_DATASETS),
  metrics: z.array(z.string().min(2).max(60)).min(1).max(12),
  dimensions: z.array(z.string().min(2).max(60)).min(1).max(6),
  filters: z.record(z.unknown()).default({}),
  chartType: z.enum(REPORT_CHART_TYPES).default('bar'),
  sortBy: z.string().max(60).default('period'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  isStarred: z.boolean().default(false),
});
export type CreateReportDefBody = z.infer<typeof createReportDefSchema>;

export const updateReportDefSchema = z.object({
  name: z.string().min(3).max(120).optional(),
  description: z.string().max(400).optional(),
  metrics: z.array(z.string().min(2).max(60)).min(1).max(12).optional(),
  dimensions: z.array(z.string().min(2).max(60)).min(1).max(6).optional(),
  filters: z.record(z.unknown()).optional(),
  chartType: z.enum(REPORT_CHART_TYPES).optional(),
  isStarred: z.boolean().optional(),
});
export type UpdateReportDefBody = z.infer<typeof updateReportDefSchema>;

export const runReportSchema = z.object({
  exportFormat: z.enum(REPORT_EXPORT_FORMATS).default('json'),
  triggerSource: z.enum(['manual', 'schedule', 'api']).default('manual'),
});
export type RunReportBody = z.infer<typeof runReportSchema>;

export const createScheduleSchema = z.object({
  cadence: z.enum(REPORT_CADENCES),
  dayOfWeek: z.number().int().min(0).max(6).nullable().optional(),
  hourUtc: z.number().int().min(0).max(23).default(8),
  exportFormat: z.enum(REPORT_EXPORT_FORMATS).default('markdown'),
  recipients: z.array(z.string().email()).max(15).default([]),
  enabled: z.boolean().default(true),
});
export type CreateScheduleBody = z.infer<typeof createScheduleSchema>;

export const ingestSnapshotSchema = z.object({
  periodLabel: z.string().min(2).max(32),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dataset: z.enum(REPORT_DATASETS),
  dimensionKey: z.string().min(1).max(60).default('all'),
  applicationsCount: z.number().int().min(0).default(0),
  responsesCount: z.number().int().min(0).default(0),
  interviewsCount: z.number().int().min(0).default(0),
  offersCount: z.number().int().min(0).default(0),
  avgCycleDays: z.number().min(0).max(365).default(0),
  medianCompUsd: z.number().int().min(0).default(0),
  satisfactionScore: z.number().min(0).max(5).default(0),
});
export type IngestSnapshotBody = z.infer<typeof ingestSnapshotSchema>;

export const createShareLinkSchema = z.object({
  label: z.string().min(2).max(100),
  allowCsvDownload: z.boolean().default(true),
  expiresInDays: z.number().int().min(1).max(90).default(14),
});
export type CreateShareLinkBody = z.infer<typeof createShareLinkSchema>;

export const kpiThresholdAlertSchema = z.object({
  metric: z.enum(['response_rate_pct', 'interview_to_offer_pct', 'avg_cycle_days', 'median_comp_usd']),
  operator: z.enum(['lt', 'lte', 'gt', 'gte']),
  threshold: z.number().min(0),
  severity: z.enum(['info', 'warning', 'critical']).default('warning'),
});
export type KpiThresholdAlertRule = z.infer<typeof kpiThresholdAlertSchema>;

export const reportIdParamSchema = z.object({ reportId: z.string().min(4).max(64) });
export const scheduleIdParamSchema = z.object({ scheduleId: z.string().min(4).max(64) });
export const runIdParamSchema = z.object({ runId: z.string().min(4).max(64) });

export interface ReportDefinitionRow {
  id: string;
  owner_user_id: string;
  name: string;
  description: string;
  template_key: string;
  dataset: ReportDataset;
  metrics_json: string;
  dimensions_json: string;
  filters_json: string;
  chart_type: ReportChartType;
  sort_by: string;
  sort_dir: 'asc' | 'desc';
  is_starred: number;
  run_count: number;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportScheduleRow {
  id: string;
  report_id: string;
  owner_user_id: string;
  cadence: ReportCadence;
  day_of_week: number | null;
  hour_utc: number;
  export_format: ReportExportFormat;
  recipients_json: string;
  enabled: number;
  next_run_at: string;
  last_run_at: string | null;
  last_status: string;
  created_at: string;
  updated_at: string;
}

export interface ReportRunRow {
  id: string;
  report_id: string;
  owner_user_id: string;
  trigger_source: string;
  export_format: ReportExportFormat;
  status: string;
  row_count: number;
  execution_ms: number;
  summary_kpis_json: string;
  anomalies_json: string;
  rows_json: string;
  rendered_artifact: string;
  checksum: string;
  created_at: string;
}

export interface ReportMetricSnapshotRow {
  id: string;
  owner_user_id: string;
  period_label: string;
  period_start: string;
  dataset: ReportDataset;
  dimension_key: string;
  applications_count: number;
  responses_count: number;
  interviews_count: number;
  offers_count: number;
  avg_cycle_days: number;
  median_comp_usd: number;
  satisfaction_score: number;
  created_at: string;
}
