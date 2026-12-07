export type FunnelStageKey =
  | 'saved'
  | 'applied'
  | 'screening'
  | 'technical_assessment'
  | 'onsite_interview'
  | 'final_round'
  | 'offer_received'
  | 'offer_accepted';

export type AttributionModel = 'first_touch' | 'last_touch' | 'linear' | 'time_decay' | 'u_shaped';

export type ExperimentDimension =
  | 'resume_variant'
  | 'cover_letter'
  | 'outreach_channel'
  | 'apply_timing'
  | 'referral_strategy'
  | 'portfolio_link';

export type GoalMetricKey =
  | 'weekly_applications'
  | 'response_rate_pct'
  | 'interview_conversion_pct'
  | 'referral_share_pct'
  | 'offer_count'
  | 'max_ghosted_pct'
  | 'median_prep_hours';

export interface FunnelSnapshotRow {
  id: string;
  user_id: string;
  snapshot_name: string;
  window_start: string;
  window_end: string;
  role_family: string;
  work_mode: string;
  total_applications: number;
  response_rate: number;
  interview_rate: number;
  offer_rate: number;
  acceptance_rate: number;
  median_days_to_response: number;
  median_days_to_offer: number;
  stage_counts_json: string;
  source_breakdown_json: string;
  bottleneck_stage: string | null;
  health_score: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface StageSlaRow {
  id: string;
  user_id: string;
  stage_key: string;
  stage_label: string;
  target_days: number;
  warning_days: number;
  critical_days: number;
  expected_conversion_pct: number;
  auto_nudge_enabled: number;
  escalation_channel: string;
  created_at: string;
  updated_at: string;
}

export interface ExperimentRow {
  id: string;
  user_id: string;
  title: string;
  hypothesis: string;
  dimension: ExperimentDimension;
  control_label: string;
  variant_label: string;
  control_trials: number;
  control_successes: number;
  variant_trials: number;
  variant_successes: number;
  confidence_level: number;
  status: 'draft' | 'running' | 'paused' | 'concluded' | 'archived';
  winner: 'control' | 'variant' | 'inconclusive';
  p_value: number | null;
  uplift_pct: number | null;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CohortMetricRow {
  id: string;
  user_id: string;
  cohort_label: string;
  cohort_start: string;
  cohort_end: string;
  applications_count: number;
  week_1_active: number;
  week_2_active: number;
  week_4_active: number;
  week_8_active: number;
  week_12_active: number;
  offers_count: number;
  rejections_count: number;
  ghosted_count: number;
  avg_match_score: number;
  created_at: string;
  updated_at: string;
}

export interface GoalTargetRow {
  id: string;
  user_id: string;
  metric_key: GoalMetricKey;
  target_value: number;
  current_value: number;
  period: 'weekly' | 'monthly' | 'quarterly';
  status: 'on_track' | 'at_risk' | 'behind' | 'achieved';
  due_at: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AttributionEventRow {
  id: string;
  user_id: string;
  application_id: string | null;
  touchpoint_channel: string;
  touchpoint_stage: string;
  touchpoint_order: number;
  weight_first_touch: number;
  weight_last_touch: number;
  weight_linear: number;
  weight_time_decay: number;
  weight_u_shaped: number;
  outcome_reached: number;
  occurred_at: string;
  created_at: string;
}

export interface AnomalyAlertRow {
  id: string;
  user_id: string;
  severity: 'info' | 'warning' | 'critical';
  category: 'conversion_drop' | 'sla_breach' | 'velocity_stall' | 'ghosting_spike' | 'source_decay';
  metric_name: string;
  observed_value: number;
  baseline_value: number;
  z_score: number;
  summary: string;
  recommendation: string;
  acknowledged_at: string | null;
  detected_at: string;
}

export interface ApplicationTelemetryRecord {
  id: string;
  companyName: string;
  jobTitle: string;
  stageKey: string;
  status: string;
  workMode: string;
  source: string;
  matchScore: number;
  appliedAt: string | null;
  stageEnteredAt: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  offeredSalary: number | null;
}

export interface StageConversionMetric {
  stageKey: string;
  label: string;
  count: number;
  cumulativeReached: number;
  stepConversionPct: number;
  wilsonLowerPct: number;
  wilsonUpperPct: number;
  benchmarkPct: number;
  avgDaysInStage: number;
  p90DaysInStage: number;
  slaTargetDays: number;
  slaBreachCount: number;
  dropOffCount: number;
  hazardRatePct: number;
}

export interface SourceAttributionSummary {
  channel: string;
  applicationsCount: number;
  outcomesCount: number;
  firstTouchCredit: number;
  lastTouchCredit: number;
  linearCredit: number;
  timeDecayCredit: number;
  uShapedCredit: number;
  conversionPct: number;
  avgMatchScore: number;
}

export interface WeeklyVelocityPoint {
  weekStart: string;
  applicationsSubmitted: number;
  responsesReceived: number;
  interviewsBooked: number;
  offersReceived: number;
  rollingFourWeekAvg: number;
  forecastApplications: number;
}

export interface CohortSurvivalRow {
  cohortLabel: string;
  applicationsCount: number;
  week1RetentionPct: number;
  week2RetentionPct: number;
  week4RetentionPct: number;
  week8RetentionPct: number;
  week12RetentionPct: number;
  offerConversionPct: number;
  ghostedPct: number;
  avgMatchScore: number;
}

export interface FunnelAnalyticsOverview {
  generatedAt: string;
  windowStart: string;
  windowEnd: string;
  roleFamily: string;
  workMode: string;
  totalApplications: number;
  activePipelineCount: number;
  responseRatePct: number;
  interviewRatePct: number;
  offerRatePct: number;
  acceptanceRatePct: number;
  ghostedRatePct: number;
  medianDaysToResponse: number;
  p90DaysToResponse: number;
  healthScore: number;
  bottleneckStage: string | null;
  stages: StageConversionMetric[];
  velocitySeries: WeeklyVelocityPoint[];
  sourceAttribution: SourceAttributionSummary[];
  cohorts: CohortSurvivalRow[];
  anomalies: AnomalyAlertRow[];
  recommendations: string[];
}

export interface CreateSnapshotInput {
  snapshotName: string;
  windowStart: string;
  windowEnd: string;
  roleFamily: string;
  workMode: 'all' | 'remote' | 'hybrid' | 'onsite';
  notes: string;
}

export interface UpsertStageSlaInput {
  stageKey: string;
  stageLabel: string;
  targetDays: number;
  warningDays: number;
  criticalDays: number;
  expectedConversionPct: number;
  autoNudgeEnabled: boolean;
  escalationChannel: 'in_app' | 'email' | 'slack' | 'none';
}

export interface CreateExperimentInput {
  title: string;
  hypothesis: string;
  dimension: ExperimentDimension;
  controlLabel: string;
  variantLabel: string;
  controlTrials: number;
  controlSuccesses: number;
  variantTrials: number;
  variantSuccesses: number;
  confidenceLevel: number;
}

export interface CreateGoalTargetInput {
  metricKey: GoalMetricKey;
  targetValue: number;
  currentValue: number;
  period: 'weekly' | 'monthly' | 'quarterly';
  dueAt: string;
  notes: string;
}
