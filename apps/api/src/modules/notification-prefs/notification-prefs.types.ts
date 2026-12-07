export type NotificationChannelType =
  | 'in_app'
  | 'email'
  | 'sms'
  | 'slack'
  | 'discord'
  | 'webhook'
  | 'mobile_push';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export type DeliveryMode = 'realtime' | 'digest_hourly' | 'digest_daily' | 'digest_weekly' | 'muted';

export type CategoryGroup =
  | 'applications'
  | 'interviews'
  | 'alerts'
  | 'placement'
  | 'outreach'
  | 'security'
  | 'billing';

export interface ChannelEndpointRow {
  id: string;
  user_id: string;
  channel_type: NotificationChannelType;
  label: string;
  destination: string;
  verified: number;
  enabled: number;
  is_primary: number;
  max_per_hour: number;
  failure_streak: number;
  last_delivered_at: string | null;
  last_error: string | null;
  metadata_json: string;
  created_at: string;
  updated_at: string;
}

export interface CategoryMatrixRow {
  id: string;
  user_id: string;
  category_key: string;
  category_group: CategoryGroup;
  in_app_enabled: number;
  email_enabled: number;
  sms_enabled: number;
  slack_enabled: number;
  push_enabled: number;
  webhook_enabled: number;
  delivery_mode: DeliveryMode;
  min_priority: NotificationPriority;
  bypass_quiet_hours: number;
  updated_at: string;
}

export interface QuietScheduleRow {
  id: string;
  user_id: string;
  name: string;
  timezone: string;
  days_of_week_json: string;
  start_hhmm: string;
  end_hhmm: string;
  allow_urgent_bypass: number;
  hold_strategy: 'queue_until_end' | 'roll_into_digest' | 'drop_low_priority';
  enabled: number;
  created_at: string;
  updated_at: string;
}

export interface EscalationStep {
  delayMinutes: number;
  channelType: NotificationChannelType;
  messagePrefix: string;
}

export interface EscalationPolicyRow {
  id: string;
  user_id: string;
  name: string;
  trigger_category: string;
  min_priority: 'normal' | 'high' | 'urgent';
  steps_json: string;
  ack_timeout_minutes: number;
  enabled: number;
  created_at: string;
  updated_at: string;
}

export interface RoutingRuleRow {
  id: string;
  user_id: string;
  rule_name: string;
  priority_order: number;
  match_category_pattern: string;
  match_keyword: string;
  match_min_priority: NotificationPriority;
  target_channel_types_json: string;
  override_mode: 'inherit' | 'force_realtime' | 'force_digest' | 'suppress';
  tag_label: string | null;
  enabled: number;
  hit_count: number;
  created_at: string;
  updated_at: string;
}

export interface DigestConfigRow {
  user_id: string;
  cadence: 'hourly' | 'daily' | 'weekly' | 'off';
  send_hour_utc: number;
  send_day_of_week: number;
  group_by: 'category' | 'priority' | 'company';
  max_items_per_digest: number;
  include_summary_metrics: number;
  updated_at: string;
}

export interface DeliveryAuditRow {
  id: string;
  user_id: string;
  endpoint_id: string | null;
  category_key: string;
  channel_type: string;
  priority: NotificationPriority;
  decision: 'delivered' | 'queued_quiet_hours' | 'batched_digest' | 'rate_limited' | 'suppressed' | 'bounced';
  reason: string;
  latency_ms: number;
  created_at: string;
}

export interface DispatchSimulationInput {
  categoryKey: string;
  priority: NotificationPriority;
  title: string;
  body: string;
  simulatedIsoTimestamp: string;
  recentHourlyCount?: number;
}

export interface ChannelDispatchDecision {
  channelType: NotificationChannelType;
  endpointId: string | null;
  endpointLabel: string;
  decision: 'delivered' | 'queued_quiet_hours' | 'batched_digest' | 'rate_limited' | 'suppressed';
  reason: string;
  formattedPreview: string;
}

export interface DispatchSimulationResult {
  categoryKey: string;
  priority: NotificationPriority;
  matchedRuleName: string | null;
  activeQuietSchedule: string | null;
  escalationPolicyApplied: string | null;
  decisions: ChannelDispatchDecision[];
}

export interface NotificationPreferenceBundle {
  endpoints: ChannelEndpointRow[];
  matrix: CategoryMatrixRow[];
  quietSchedules: QuietScheduleRow[];
  escalationPolicies: EscalationPolicyRow[];
  routingRules: RoutingRuleRow[];
  digestConfig: DigestConfigRow;
  telemetrySummary: {
    totalAttempts: number;
    deliveredRatePct: number;
    suppressedCount: number;
    quietQueuedCount: number;
    avgLatencyMs: number;
  };
}
