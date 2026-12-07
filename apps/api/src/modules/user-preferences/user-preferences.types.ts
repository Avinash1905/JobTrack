import { z } from 'zod';

export const DATE_FORMATS = ['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY', 'DD MMM YYYY'] as const;
export const TIME_FORMATS = ['12h', '24h'] as const;
export const WEEK_START_DAYS = ['sunday', 'monday', 'saturday'] as const;
export const THEME_MODES = ['light', 'dark', 'system', 'high_contrast'] as const;
export const ACCENT_PALETTES = ['indigo', 'emerald', 'amber', 'rose', 'slate', 'cyan'] as const;
export const DENSITY_MODES = ['compact', 'comfortable', 'spacious'] as const;
export const JOB_SEARCH_STATUSES = [
  'actively_looking',
  'open_to_offers',
  'casual_browsing',
  'not_looking',
  'paused',
] as const;
export const SALARY_VISIBILITIES = ['public', 'recruiters_only', 'masked', 'private'] as const;
export const PROFILE_DISCOVERABILITIES = [
  'public',
  'verified_employers',
  'connections_only',
  'hidden',
] as const;
export const AI_AUTO_TAILOR_MODES = ['off', 'assist', 'proactive'] as const;
export const COLOR_BLIND_FILTERS = [
  'none',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
] as const;
export const NOTIFICATION_CATEGORIES = [
  'application_updates',
  'interview_reminders',
  'offer_alerts',
  'job_match_digests',
  'recruiter_messages',
  'career_milestones',
  'security_alerts',
  'billing_notices',
  'system_announcements',
] as const;
export const NOTIFICATION_CADENCES = [
  'immediate',
  'hourly_batch',
  'daily_digest',
  'weekly_digest',
  'muted',
] as const;
export const NOTIFICATION_PRIORITIES = ['all', 'normal', 'high', 'critical'] as const;
export const PRIVACY_CONSENT_KEYS = [
  'essential_operations',
  'product_analytics',
  'ai_resume_training',
  'recruiter_network_sharing',
  'benchmark_aggregation',
  'third_party_calendar_sync',
  'marketing_communications',
] as const;
export const PRESET_TYPES = [
  'focus_sprint',
  'privacy_lockdown',
  'accessibility_boost',
  'active_hunt',
  'passive_mode',
  'custom',
] as const;
export const CHANNEL_TYPES = [
  'email_secondary',
  'slack_dm',
  'discord_webhook',
  'calendar_ics',
  'mobile_push',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
export type NotificationCadence = (typeof NOTIFICATION_CADENCES)[number];
export type PrivacyConsentKey = (typeof PRIVACY_CONSENT_KEYS)[number];
export type PresetType = (typeof PRESET_TYPES)[number];
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const updateProfileSettingsSchema = z.object({
  locale: z.string().min(2).max(16).optional(),
  timezone: z.string().min(1).max(64).optional(),
  currency: z.string().length(3).optional(),
  dateFormat: z.enum(DATE_FORMATS).optional(),
  timeFormat: z.enum(TIME_FORMATS).optional(),
  weekStartDay: z.enum(WEEK_START_DAYS).optional(),
  themeMode: z.enum(THEME_MODES).optional(),
  accentPalette: z.enum(ACCENT_PALETTES).optional(),
  densityMode: z.enum(DENSITY_MODES).optional(),
  sidebarCollapsed: z.boolean().optional(),
  defaultLandingRoute: z.string().min(1).max(120).optional(),
  jobSearchStatus: z.enum(JOB_SEARCH_STATUSES).optional(),
  salaryVisibility: z.enum(SALARY_VISIBILITIES).optional(),
  profileDiscoverability: z.enum(PROFILE_DISCOVERABILITIES).optional(),
  aiCopilotEnabled: z.boolean().optional(),
  aiAutoTailorMode: z.enum(AI_AUTO_TAILOR_MODES).optional(),
  telemetryOptIn: z.boolean().optional(),
  marketingOptIn: z.boolean().optional(),
  dataRetentionDays: z.number().int().min(30).max(3650).optional(),
  sessionTimeoutMinutes: z.number().int().min(15).max(10080).optional(),
  requireMfaForExports: z.boolean().optional(),
  keyboardShortcuts: z.record(z.string().min(1).max(40)).optional(),
  customMetadata: z.record(z.unknown()).optional(),
  reason: z.string().max(240).optional(),
});
export type UpdateProfileSettingsBody = z.infer<typeof updateProfileSettingsSchema>;

export const updateAccessibilitySchema = z.object({
  reducedMotion: z.boolean().optional(),
  highContrastBorders: z.boolean().optional(),
  fontScalePct: z.number().int().min(85).max(200).optional(),
  lineHeightScale: z.number().min(1.15).max(2.2).optional(),
  dyslexiaFriendlyFont: z.boolean().optional(),
  screenReaderHints: z.boolean().optional(),
  focusRingThicknessPx: z.number().int().min(1).max(6).optional(),
  colorBlindFilter: z.enum(COLOR_BLIND_FILTERS).optional(),
  captionAutoEnable: z.boolean().optional(),
  stickyToolbars: z.boolean().optional(),
  keyboardNavOnly: z.boolean().optional(),
});
export type UpdateAccessibilityBody = z.infer<typeof updateAccessibilitySchema>;

export const upsertNotificationPoliciesSchema = z.object({
  policies: z
    .array(
      z.object({
        category: z.enum(NOTIFICATION_CATEGORIES),
        inAppEnabled: z.boolean(),
        emailEnabled: z.boolean(),
        pushEnabled: z.boolean(),
        slackWebhookEnabled: z.boolean(),
        smsEnabled: z.boolean(),
        cadence: z.enum(NOTIFICATION_CADENCES),
        digestHourUtc: z.number().int().min(0).max(23),
        quietHoursStartMin: z.number().int().min(0).max(1439),
        quietHoursEndMin: z.number().int().min(0).max(1439),
        quietHoursEnabled: z.boolean(),
        priorityThreshold: z.enum(NOTIFICATION_PRIORITIES),
      })
    )
    .min(1)
    .max(20),
});
export type UpsertNotificationPoliciesBody = z.infer<typeof upsertNotificationPoliciesSchema>;

export const updatePrivacyConsentsSchema = z.object({
  consents: z
    .array(
      z.object({
        consentKey: z.enum(PRIVACY_CONSENT_KEYS),
        granted: z.boolean(),
        policyVersion: z.string().min(1).max(32).default('2026.1'),
      })
    )
    .min(1)
    .max(10),
});
export type UpdatePrivacyConsentsBody = z.infer<typeof updatePrivacyConsentsSchema>;

export const createPresetSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(300).default(''),
  presetType: z.enum(PRESET_TYPES).default('custom'),
  payload: z.record(z.unknown()).optional(),
});
export type CreatePresetBody = z.infer<typeof createPresetSchema>;

export const createChannelSchema = z.object({
  channelType: z.enum(CHANNEL_TYPES),
  label: z.string().min(2).max(80),
  destination: z.string().min(4).max(255),
});
export type CreateChannelBody = z.infer<typeof createChannelSchema>;

export const simulateQuietHoursSchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES),
  utcTimestamp: z.string().datetime().optional(),
  priority: z.enum(['low', 'normal', 'high', 'critical']).default('normal'),
});
export type SimulateQuietHoursBody = z.infer<typeof simulateQuietHoursSchema>;

export const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  section: z
    .enum(['profile', 'accessibility', 'notifications', 'privacy', 'presets', 'security', 'import_export'])
    .optional(),
});
export type AuditQueryParams = z.infer<typeof auditQuerySchema>;

export const presetIdParamSchema = z.object({
  presetId: z.string().min(4).max(64),
});

export const channelIdParamSchema = z.object({
  channelId: z.string().min(4).max(64),
});

export interface UserSettingsProfileRow {
  id: string;
  user_id: string;
  locale: string;
  timezone: string;
  currency: string;
  date_format: string;
  time_format: string;
  week_start_day: string;
  theme_mode: string;
  accent_palette: string;
  density_mode: string;
  sidebar_collapsed: number;
  default_landing_route: string;
  job_search_status: string;
  salary_visibility: string;
  profile_discoverability: string;
  ai_copilot_enabled: number;
  ai_auto_tailor_mode: string;
  telemetry_opt_in: number;
  marketing_opt_in: number;
  data_retention_days: number;
  session_timeout_minutes: number;
  require_mfa_for_exports: number;
  keyboard_shortcuts_json: string;
  custom_metadata_json: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface AccessibilityProfileRow {
  id: string;
  user_id: string;
  reduced_motion: number;
  high_contrast_borders: number;
  font_scale_pct: number;
  line_height_scale: number;
  dyslexia_friendly_font: number;
  screen_reader_hints: number;
  focus_ring_thickness_px: number;
  color_blind_filter: string;
  caption_auto_enable: number;
  sticky_toolbars: number;
  keyboard_nav_only: number;
  updated_at: string;
}

export interface NotificationPolicyRow {
  id: string;
  user_id: string;
  category: NotificationCategory;
  in_app_enabled: number;
  email_enabled: number;
  push_enabled: number;
  slack_webhook_enabled: number;
  sms_enabled: number;
  cadence: NotificationCadence;
  digest_hour_utc: number;
  quiet_hours_start_min: number;
  quiet_hours_end_min: number;
  quiet_hours_enabled: number;
  priority_threshold: string;
  updated_at: string;
}

export interface PrivacyConsentRow {
  id: string;
  user_id: string;
  consent_key: PrivacyConsentKey;
  granted: number;
  policy_version: string;
  legal_basis: string;
  ip_address: string | null;
  user_agent: string | null;
  granted_at: string | null;
  revoked_at: string | null;
  updated_at: string;
}

export interface SettingsPresetRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  preset_type: PresetType;
  payload_json: string;
  is_active: number;
  applied_count: number;
  last_applied_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SettingsAuditRow {
  id: string;
  user_id: string;
  actor_user_id: string;
  section: string;
  action: string;
  changed_keys_json: string;
  previous_snapshot_json: string;
  next_snapshot_json: string;
  reason: string | null;
  request_id: string | null;
  created_at: string;
}

export interface ConnectedChannelRow {
  id: string;
  user_id: string;
  channel_type: ChannelType;
  label: string;
  destination_masked: string;
  verified: number;
  enabled: number;
  last_tested_at: string | null;
  last_status: string;
  created_at: string;
  updated_at: string;
}

export interface UserSettingsProfileDto {
  id: string;
  userId: string;
  locale: string;
  timezone: string;
  currency: string;
  dateFormat: string;
  timeFormat: string;
  weekStartDay: string;
  themeMode: string;
  accentPalette: string;
  densityMode: string;
  sidebarCollapsed: boolean;
  defaultLandingRoute: string;
  jobSearchStatus: string;
  salaryVisibility: string;
  profileDiscoverability: string;
  aiCopilotEnabled: boolean;
  aiAutoTailorMode: string;
  telemetryOptIn: boolean;
  marketingOptIn: boolean;
  dataRetentionDays: number;
  sessionTimeoutMinutes: number;
  requireMfaForExports: boolean;
  keyboardShortcuts: Record<string, string>;
  customMetadata: Record<string, unknown>;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AccessibilityProfileDto {
  id: string;
  userId: string;
  reducedMotion: boolean;
  highContrastBorders: boolean;
  fontScalePct: number;
  lineHeightScale: number;
  dyslexiaFriendlyFont: boolean;
  screenReaderHints: boolean;
  focusRingThicknessPx: number;
  colorBlindFilter: string;
  captionAutoEnable: boolean;
  stickyToolbars: boolean;
  keyboardNavOnly: boolean;
  updatedAt: string;
}

export interface NotificationPolicyDto {
  id: string;
  category: NotificationCategory;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  slackWebhookEnabled: boolean;
  smsEnabled: boolean;
  cadence: NotificationCadence;
  digestHourUtc: number;
  quietHoursStartMin: number;
  quietHoursEndMin: number;
  quietHoursEnabled: boolean;
  priorityThreshold: string;
  updatedAt: string;
}

export interface PrivacyConsentDto {
  id: string;
  consentKey: PrivacyConsentKey;
  granted: boolean;
  policyVersion: string;
  legalBasis: string;
  grantedAt: string | null;
  revokedAt: string | null;
  updatedAt: string;
}

export interface SettingsBundleDto {
  profile: UserSettingsProfileDto;
  accessibility: AccessibilityProfileDto;
  notificationPolicies: NotificationPolicyDto[];
  privacyConsents: PrivacyConsentDto[];
  posture: {
    overallScore: number;
    grade: 'A' | 'B' | 'C' | 'D';
    privacyScore: number;
    securityScore: number;
    accessibilityScore: number;
    findings: Array<{
      code: string;
      severity: 'info' | 'warning' | 'critical';
      message: string;
      remediation: string;
    }>;
  };
}
