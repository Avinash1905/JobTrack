import { z } from 'zod';

export const DATE_FORMATS_V2 = ['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY', 'DD MMM YYYY'] as const;
export type DateFormatV2 = (typeof DATE_FORMATS_V2)[number];

export const TIME_FORMATS_V2 = ['12h', '24h'] as const;
export type TimeFormatV2 = (typeof TIME_FORMATS_V2)[number];

export const WEEK_START_DAYS_V2 = ['sunday', 'monday', 'saturday'] as const;
export type WeekStartDayV2 = (typeof WEEK_START_DAYS_V2)[number];

export const THEME_MODES_V2 = ['light', 'dark', 'system', 'high_contrast'] as const;
export type ThemeModeV2 = (typeof THEME_MODES_V2)[number];

export const ACCENT_PALETTES_V2 = ['indigo', 'emerald', 'amber', 'rose', 'slate', 'cyan'] as const;
export type AccentPaletteV2 = (typeof ACCENT_PALETTES_V2)[number];

export const DENSITY_MODES_V2 = ['compact', 'comfortable', 'spacious'] as const;
export type DensityModeV2 = (typeof DENSITY_MODES_V2)[number];

export const JOB_SEARCH_STATUSES_V2 = [
  'actively_looking',
  'open_to_offers',
  'casual_browsing',
  'not_looking',
  'paused',
] as const;
export type JobSearchStatusV2 = (typeof JOB_SEARCH_STATUSES_V2)[number];

export const SALARY_VISIBILITIES_V2 = ['public', 'recruiters_only', 'masked', 'private'] as const;
export type SalaryVisibilityV2 = (typeof SALARY_VISIBILITIES_V2)[number];

export const PROFILE_DISCOVERABILITIES_V2 = [
  'public',
  'verified_employers',
  'connections_only',
  'hidden',
] as const;
export type ProfileDiscoverabilityV2 = (typeof PROFILE_DISCOVERABILITIES_V2)[number];

export const AI_AUTO_TAILOR_MODES_V2 = ['off', 'assist', 'proactive'] as const;
export type AiAutoTailorModeV2 = (typeof AI_AUTO_TAILOR_MODES_V2)[number];

export const COLOR_BLIND_FILTERS_V2 = [
  'none',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
] as const;
export type ColorBlindFilterV2 = (typeof COLOR_BLIND_FILTERS_V2)[number];

export const NOTIFICATION_CATEGORIES_V2 = [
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
export type NotificationCategoryV2 = (typeof NOTIFICATION_CATEGORIES_V2)[number];

export const NOTIFICATION_CADENCES_V2 = [
  'immediate',
  'hourly_batch',
  'daily_digest',
  'weekly_digest',
  'muted',
] as const;
export type NotificationCadenceV2 = (typeof NOTIFICATION_CADENCES_V2)[number];

export const NOTIFICATION_PRIORITIES_V2 = ['all', 'normal', 'high', 'critical'] as const;
export type NotificationPriorityV2 = (typeof NOTIFICATION_PRIORITIES_V2)[number];

export const PRIVACY_CONSENT_KEYS_V2 = [
  'essential_operations',
  'product_analytics',
  'ai_resume_training',
  'recruiter_network_sharing',
  'benchmark_aggregation',
  'third_party_calendar_sync',
  'marketing_communications',
] as const;
export type PrivacyConsentKeyV2 = (typeof PRIVACY_CONSENT_KEYS_V2)[number];

export const PRESET_TYPES_V2 = [
  'focus_sprint',
  'privacy_lockdown',
  'accessibility_boost',
  'active_hunt',
  'passive_mode',
  'custom',
] as const;
export type PresetTypeV2 = (typeof PRESET_TYPES_V2)[number];

export interface LocaleDefinitionV2 {
  code: string;
  label: string;
  nativeLabel: string;
  defaultCurrency: string;
  defaultDateFormat: DateFormatV2;
  defaultTimeFormat: TimeFormatV2;
  defaultWeekStart: WeekStartDayV2;
  rtl: boolean;
}

export const SUPPORTED_LOCALES_CATALOG_V2: readonly LocaleDefinitionV2[] = [
  {
    code: 'en-US',
    label: 'English (United States)',
    nativeLabel: 'English (US)',
    defaultCurrency: 'USD',
    defaultDateFormat: 'MM/DD/YYYY',
    defaultTimeFormat: '12h',
    defaultWeekStart: 'sunday',
    rtl: false,
  },
  {
    code: 'en-GB',
    label: 'English (United Kingdom)',
    nativeLabel: 'English (UK)',
    defaultCurrency: 'GBP',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '24h',
    defaultWeekStart: 'monday',
    rtl: false,
  },
  {
    code: 'en-CA',
    label: 'English (Canada)',
    nativeLabel: 'English (Canada)',
    defaultCurrency: 'CAD',
    defaultDateFormat: 'YYYY-MM-DD',
    defaultTimeFormat: '12h',
    defaultWeekStart: 'sunday',
    rtl: false,
  },
  {
    code: 'de-DE',
    label: 'German (Germany)',
    nativeLabel: 'Deutsch',
    defaultCurrency: 'EUR',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '24h',
    defaultWeekStart: 'monday',
    rtl: false,
  },
  {
    code: 'fr-FR',
    label: 'French (France)',
    nativeLabel: 'Français',
    defaultCurrency: 'EUR',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '24h',
    defaultWeekStart: 'monday',
    rtl: false,
  },
  {
    code: 'es-ES',
    label: 'Spanish (Spain)',
    nativeLabel: 'Español',
    defaultCurrency: 'EUR',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '24h',
    defaultWeekStart: 'monday',
    rtl: false,
  },
  {
    code: 'ja-JP',
    label: 'Japanese (Japan)',
    nativeLabel: '日本語',
    defaultCurrency: 'JPY',
    defaultDateFormat: 'YYYY-MM-DD',
    defaultTimeFormat: '24h',
    defaultWeekStart: 'sunday',
    rtl: false,
  },
  {
    code: 'pt-BR',
    label: 'Portuguese (Brazil)',
    nativeLabel: 'Português (Brasil)',
    defaultCurrency: 'BRL',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '24h',
    defaultWeekStart: 'sunday',
    rtl: false,
  },
  {
    code: 'ar-AE',
    label: 'Arabic (UAE)',
    nativeLabel: 'العربية',
    defaultCurrency: 'AED',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '12h',
    defaultWeekStart: 'saturday',
    rtl: true,
  },
  {
    code: 'en-IN',
    label: 'English (India)',
    nativeLabel: 'English (India)',
    defaultCurrency: 'INR',
    defaultDateFormat: 'DD/MM/YYYY',
    defaultTimeFormat: '12h',
    defaultWeekStart: 'monday',
    rtl: false,
  },
];

export interface AccentPaletteSpecV2 {
  id: AccentPaletteV2;
  label: string;
  primaryHex: string;
  hoverHex: string;
  softBgHex: string;
  contrastOnPrimary: string;
  wcagAaRatio: number;
}

export const ACCENT_PALETTE_MATRIX_V2: Record<AccentPaletteV2, AccentPaletteSpecV2> = {
  indigo: {
    id: 'indigo',
    label: 'Indigo Focus',
    primaryHex: '#4338CA',
    hoverHex: '#3730A3',
    softBgHex: '#EEF2FF',
    contrastOnPrimary: '#FFFFFF',
    wcagAaRatio: 7.4,
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Growth',
    primaryHex: '#047857',
    hoverHex: '#065F46',
    softBgHex: '#ECFDF5',
    contrastOnPrimary: '#FFFFFF',
    wcagAaRatio: 5.5,
  },
  amber: {
    id: 'amber',
    label: 'Amber Signal',
    primaryHex: '#B45309',
    hoverHex: '#92400E',
    softBgHex: '#FFFBEB',
    contrastOnPrimary: '#FFFFFF',
    wcagAaRatio: 5.0,
  },
  rose: {
    id: 'rose',
    label: 'Rose Pulse',
    primaryHex: '#BE123C',
    hoverHex: '#9F1239',
    softBgHex: '#FFF1F2',
    contrastOnPrimary: '#FFFFFF',
    wcagAaRatio: 6.1,
  },
  slate: {
    id: 'slate',
    label: 'Slate Precision',
    primaryHex: '#334155',
    hoverHex: '#1E293B',
    softBgHex: '#F1F5F9',
    contrastOnPrimary: '#FFFFFF',
    wcagAaRatio: 10.6,
  },
  cyan: {
    id: 'cyan',
    label: 'Cyan Horizon',
    primaryHex: '#0E7490',
    hoverHex: '#155E75',
    softBgHex: '#ECFEFF',
    contrastOnPrimary: '#FFFFFF',
    wcagAaRatio: 5.4,
  },
};

export interface NotificationCategoryMetadataV2 {
  category: NotificationCategoryV2;
  label: string;
  description: string;
  criticalSecurityLocked: boolean;
  defaultCadence: NotificationCadenceV2;
  recommendedChannels: readonly ('in_app' | 'email' | 'push' | 'slack_webhook' | 'sms')[];
}

export const NOTIFICATION_POLICY_CATALOG_V2: Record<NotificationCategoryV2, NotificationCategoryMetadataV2> = {
  application_updates: {
    category: 'application_updates',
    label: 'Application Stage Updates',
    description: 'Status transitions, recruiter views, and ATS acknowledgements.',
    criticalSecurityLocked: false,
    defaultCadence: 'immediate',
    recommendedChannels: ['in_app', 'email'],
  },
  interview_reminders: {
    category: 'interview_reminders',
    label: 'Interview & Prep Reminders',
    description: 'Upcoming interview countdowns, prep checklist nudges, and reschedule alerts.',
    criticalSecurityLocked: false,
    defaultCadence: 'immediate',
    recommendedChannels: ['in_app', 'email', 'push'],
  },
  offer_alerts: {
    category: 'offer_alerts',
    label: 'Offer & Deadline Alerts',
    description: 'Compensation offers, counter-offer updates, and expiration deadlines.',
    criticalSecurityLocked: false,
    defaultCadence: 'immediate',
    recommendedChannels: ['in_app', 'email', 'sms'],
  },
  job_match_digests: {
    category: 'job_match_digests',
    label: 'Curated Job Match Digests',
    description: 'High-fit role matches ranked against your target profile and skills.',
    criticalSecurityLocked: false,
    defaultCadence: 'daily_digest',
    recommendedChannels: ['email', 'in_app'],
  },
  recruiter_messages: {
    category: 'recruiter_messages',
    label: 'Recruiter & Mentor Messages',
    description: 'Direct inbound outreach, referral responses, and mentor feedback.',
    criticalSecurityLocked: false,
    defaultCadence: 'hourly_batch',
    recommendedChannels: ['in_app', 'email'],
  },
  career_milestones: {
    category: 'career_milestones',
    label: 'Career Goals & Streaks',
    description: 'Weekly XP milestones, skill badge completions, and readiness threshold crossings.',
    criticalSecurityLocked: false,
    defaultCadence: 'weekly_digest',
    recommendedChannels: ['in_app'],
  },
  security_alerts: {
    category: 'security_alerts',
    label: 'Security & Sign-In Alerts',
    description: 'New device logins, MFA changes, API key issuance, and export requests.',
    criticalSecurityLocked: true,
    defaultCadence: 'immediate',
    recommendedChannels: ['in_app', 'email'],
  },
  billing_notices: {
    category: 'billing_notices',
    label: 'Subscription & Invoices',
    description: 'Plan renewals, invoice receipts, and payment failure warnings.',
    criticalSecurityLocked: false,
    defaultCadence: 'immediate',
    recommendedChannels: ['email'],
  },
  system_announcements: {
    category: 'system_announcements',
    label: 'Platform Releases & Changelog',
    description: 'New feature launches, scheduled maintenance windows, and API deprecations.',
    criticalSecurityLocked: false,
    defaultCadence: 'weekly_digest',
    recommendedChannels: ['in_app'],
  },
};

export interface PrivacyConsentCatalogEntryV2 {
  key: PrivacyConsentKeyV2;
  title: string;
  description: string;
  legalBasis: 'consent' | 'contract' | 'legitimate_interest' | 'legal_obligation';
  requiredForService: boolean;
  defaultGranted: boolean;
  policyVersion: string;
}

export const PRIVACY_CONSENT_CATALOG_V2: Record<PrivacyConsentKeyV2, PrivacyConsentCatalogEntryV2> = {
  essential_operations: {
    key: 'essential_operations',
    title: 'Essential Platform Operations',
    description: 'Session persistence, CSRF protection, authentication state, and core application storage.',
    legalBasis: 'contract',
    requiredForService: true,
    defaultGranted: true,
    policyVersion: '2026.1',
  },
  product_analytics: {
    key: 'product_analytics',
    title: 'Product Telemetry & Diagnostics',
    description: 'Anonymized latency, error traces, and feature adoption telemetry to improve reliability.',
    legalBasis: 'legitimate_interest',
    requiredForService: false,
    defaultGranted: true,
    policyVersion: '2026.1',
  },
  ai_resume_training: {
    key: 'ai_resume_training',
    title: 'AI Copilot Personalization',
    description: 'Use your own resume & application outcomes to calibrate personal match scoring.',
    legalBasis: 'consent',
    requiredForService: false,
    defaultGranted: false,
    policyVersion: '2026.1',
  },
  recruiter_network_sharing: {
    key: 'recruiter_network_sharing',
    title: 'Verified Recruiter Network Visibility',
    description: 'Allow vetted hiring teams to discover your anonymized readiness profile.',
    legalBasis: 'consent',
    requiredForService: false,
    defaultGranted: false,
    policyVersion: '2026.1',
  },
  benchmark_aggregation: {
    key: 'benchmark_aggregation',
    title: 'Aggregated Salary & Funnel Benchmarks',
    description: 'Contribute de-identified compensation and stage conversion metrics to market benchmarks.',
    legalBasis: 'consent',
    requiredForService: false,
    defaultGranted: true,
    policyVersion: '2026.1',
  },
  third_party_calendar_sync: {
    key: 'third_party_calendar_sync',
    title: 'External Calendar & Webhook Sync',
    description: 'Transmit interview slots and reminder summaries to user-linked calendar endpoints.',
    legalBasis: 'consent',
    requiredForService: false,
    defaultGranted: false,
    policyVersion: '2026.1',
  },
  marketing_communications: {
    key: 'marketing_communications',
    title: 'Career Playbooks & Product Updates',
    description: 'Periodic curated salary guides, interview market briefs, and product announcements.',
    legalBasis: 'consent',
    requiredForService: false,
    defaultGranted: false,
    policyVersion: '2026.1',
  },
};

export interface BuiltInSettingsPresetV2 {
  presetType: Exclude<PresetTypeV2, 'custom'>;
  name: string;
  description: string;
  profilePatch: {
    themeMode?: ThemeModeV2;
    densityMode?: DensityModeV2;
    jobSearchStatus?: JobSearchStatusV2;
    salaryVisibility?: SalaryVisibilityV2;
    profileDiscoverability?: ProfileDiscoverabilityV2;
    aiCopilotEnabled?: boolean;
    aiAutoTailorMode?: AiAutoTailorModeV2;
    sessionTimeoutMinutes?: number;
    requireMfaForExports?: boolean;
  };
  accessibilityPatch: {
    reducedMotion?: boolean;
    highContrastBorders?: boolean;
    fontScalePct?: number;
    focusRingThicknessPx?: number;
    keyboardNavOnly?: boolean;
  };
  notificationCadenceOverride?: NotificationCadenceV2;
}

export const BUILTIN_SETTINGS_PRESETS_V2: readonly BuiltInSettingsPresetV2[] = [
  {
    presetType: 'focus_sprint',
    name: 'Deep Focus Job Sprint',
    description: 'Batches non-urgent notifications, hides distractions, and enables proactive AI tailoring.',
    profilePatch: {
      densityMode: 'compact',
      jobSearchStatus: 'actively_looking',
      aiCopilotEnabled: true,
      aiAutoTailorMode: 'proactive',
    },
    accessibilityPatch: {
      reducedMotion: true,
    },
    notificationCadenceOverride: 'daily_digest',
  },
  {
    presetType: 'privacy_lockdown',
    name: 'Maximum Privacy Lockdown',
    description: 'Hides profile & salary, enforces 60m session timeout, MFA for exports, and strict opt-outs.',
    profilePatch: {
      salaryVisibility: 'private',
      profileDiscoverability: 'hidden',
      sessionTimeoutMinutes: 60,
      requireMfaForExports: true,
      aiAutoTailorMode: 'off',
    },
    accessibilityPatch: {},
  },
  {
    presetType: 'accessibility_boost',
    name: 'High-Clarity Accessibility Mode',
    description: 'High contrast theme, 115% typography scale, reduced motion, and 4px keyboard focus rings.',
    profilePatch: {
      themeMode: 'high_contrast',
      densityMode: 'spacious',
    },
    accessibilityPatch: {
      reducedMotion: true,
      highContrastBorders: true,
      fontScalePct: 115,
      focusRingThicknessPx: 4,
      keyboardNavOnly: true,
    },
  },
  {
    presetType: 'active_hunt',
    name: 'Active Search Command',
    description: 'Immediate alerts for interviews & offers, verified employer visibility, and assist copilot.',
    profilePatch: {
      jobSearchStatus: 'actively_looking',
      profileDiscoverability: 'verified_employers',
      salaryVisibility: 'recruiters_only',
      aiCopilotEnabled: true,
      aiAutoTailorMode: 'assist',
    },
    accessibilityPatch: {},
    notificationCadenceOverride: 'immediate',
  },
  {
    presetType: 'passive_mode',
    name: 'Passive Market Monitor',
    description: 'Low-noise weekly digest mode for employed candidates casually tracking target offers.',
    profilePatch: {
      jobSearchStatus: 'open_to_offers',
      salaryVisibility: 'masked',
      profileDiscoverability: 'connections_only',
    },
    accessibilityPatch: {},
    notificationCadenceOverride: 'weekly_digest',
  },
];

export const UserSettingsProfileSchemaV2 = z.object({
  locale: z.string().min(2).max(16).default('en-US'),
  timezone: z.string().min(1).max(64).default('UTC'),
  currency: z.string().length(3).default('USD'),
  dateFormat: z.enum(DATE_FORMATS_V2).default('YYYY-MM-DD'),
  timeFormat: z.enum(TIME_FORMATS_V2).default('24h'),
  weekStartDay: z.enum(WEEK_START_DAYS_V2).default('monday'),
  themeMode: z.enum(THEME_MODES_V2).default('system'),
  accentPalette: z.enum(ACCENT_PALETTES_V2).default('indigo'),
  densityMode: z.enum(DENSITY_MODES_V2).default('comfortable'),
  sidebarCollapsed: z.boolean().default(false),
  defaultLandingRoute: z.string().min(1).max(120).default('/dashboard'),
  jobSearchStatus: z.enum(JOB_SEARCH_STATUSES_V2).default('actively_looking'),
  salaryVisibility: z.enum(SALARY_VISIBILITIES_V2).default('masked'),
  profileDiscoverability: z.enum(PROFILE_DISCOVERABILITIES_V2).default('verified_employers'),
  aiCopilotEnabled: z.boolean().default(true),
  aiAutoTailorMode: z.enum(AI_AUTO_TAILOR_MODES_V2).default('assist'),
  telemetryOptIn: z.boolean().default(true),
  marketingOptIn: z.boolean().default(false),
  dataRetentionDays: z.number().int().min(30).max(3650).default(365),
  sessionTimeoutMinutes: z.number().int().min(15).max(10080).default(480),
  requireMfaForExports: z.boolean().default(true),
  keyboardShortcuts: z.record(z.string().min(1).max(40)).default({}),
});
export type UserSettingsProfileInputV2 = z.infer<typeof UserSettingsProfileSchemaV2>;

export const AccessibilityProfileSchemaV2 = z.object({
  reducedMotion: z.boolean().default(false),
  highContrastBorders: z.boolean().default(false),
  fontScalePct: z.number().int().min(85).max(200).default(100),
  lineHeightScale: z.number().min(1.15).max(2.2).default(1.5),
  dyslexiaFriendlyFont: z.boolean().default(false),
  screenReaderHints: z.boolean().default(true),
  focusRingThicknessPx: z.number().int().min(1).max(6).default(2),
  colorBlindFilter: z.enum(COLOR_BLIND_FILTERS_V2).default('none'),
  captionAutoEnable: z.boolean().default(false),
  stickyToolbars: z.boolean().default(true),
  keyboardNavOnly: z.boolean().default(false),
});
export type AccessibilityProfileInputV2 = z.infer<typeof AccessibilityProfileSchemaV2>;

export const NotificationPolicyItemSchemaV2 = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES_V2),
  inAppEnabled: z.boolean().default(true),
  emailEnabled: z.boolean().default(true),
  pushEnabled: z.boolean().default(false),
  slackWebhookEnabled: z.boolean().default(false),
  smsEnabled: z.boolean().default(false),
  cadence: z.enum(NOTIFICATION_CADENCES_V2).default('immediate'),
  digestHourUtc: z.number().int().min(0).max(23).default(9),
  quietHoursStartMin: z.number().int().min(0).max(1439).default(1320),
  quietHoursEndMin: z.number().int().min(0).max(1439).default(420),
  quietHoursEnabled: z.boolean().default(true),
  priorityThreshold: z.enum(NOTIFICATION_PRIORITIES_V2).default('normal'),
});
export type NotificationPolicyItemV2 = z.infer<typeof NotificationPolicyItemSchemaV2>;

export interface SecurityPrivacyPostureResultV2 {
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
}

export function evaluateSettingsPostureV2(input: {
  salaryVisibility: SalaryVisibilityV2;
  profileDiscoverability: ProfileDiscoverabilityV2;
  requireMfaForExports: boolean;
  sessionTimeoutMinutes: number;
  telemetryOptIn: boolean;
  marketingOptIn: boolean;
  dataRetentionDays: number;
  fontScalePct: number;
  focusRingThicknessPx: number;
  screenReaderHints: boolean;
  themeMode: ThemeModeV2;
}): SecurityPrivacyPostureResultV2 {
  const findings: SecurityPrivacyPostureResultV2['findings'] = [];
  let privacyScore = 60;
  if (input.salaryVisibility === 'private' || input.salaryVisibility === 'masked') {
    privacyScore += 20;
  } else if (input.salaryVisibility === 'recruiters_only') {
    privacyScore += 10;
  } else {
    findings.push({
      code: 'PUBLIC_SALARY',
      severity: 'warning',
      message: 'Target salary expectations are visible publicly.',
      remediation: 'Switch salary visibility to masked or recruiters_only.',
    });
  }

  if (input.profileDiscoverability === 'hidden' || input.profileDiscoverability === 'connections_only') {
    privacyScore += 15;
  } else if (input.profileDiscoverability === 'verified_employers') {
    privacyScore += 10;
  } else {
    findings.push({
      code: 'PUBLIC_DISCOVERABILITY',
      severity: 'info',
      message: 'Profile is publicly discoverable across search directories.',
      remediation: 'Restrict discoverability to verified_employers if searching confidentially.',
    });
  }

  if (!input.marketingOptIn) privacyScore += 5;
  if (input.dataRetentionDays > 1095) {
    privacyScore -= 10;
    findings.push({
      code: 'LONG_RETENTION',
      severity: 'info',
      message: `Data retention is configured to ${input.dataRetentionDays} days.`,
      remediation: 'Consider lowering retention to 365-730 days for stricter hygiene.',
    });
  }

  let securityScore = 50;
  if (input.requireMfaForExports) {
    securityScore += 25;
  } else {
    findings.push({
      code: 'EXPORT_NO_MFA',
      severity: 'critical',
      message: 'GDPR and archive exports do not require step-up MFA verification.',
      remediation: 'Enable requireMfaForExports to protect sensitive career records.',
    });
  }

  if (input.sessionTimeoutMinutes <= 120) {
    securityScore += 25;
  } else if (input.sessionTimeoutMinutes <= 480) {
    securityScore += 15;
  } else {
    findings.push({
      code: 'LONG_SESSION_TIMEOUT',
      severity: 'warning',
      message: `Idle session timeout is ${input.sessionTimeoutMinutes} minutes.`,
      remediation: 'Set session timeout to 480 minutes or less on shared workstations.',
    });
  }

  let accessibilityScore = 70;
  if (input.fontScalePct >= 100) accessibilityScore += 10;
  if (input.focusRingThicknessPx >= 2) accessibilityScore += 10;
  if (input.screenReaderHints) accessibilityScore += 10;
  if (input.themeMode === 'high_contrast') accessibilityScore = Math.min(100, accessibilityScore + 10);

  const clampedPrivacy = Math.max(0, Math.min(100, privacyScore));
  const clampedSecurity = Math.max(0, Math.min(100, securityScore));
  const clampedA11y = Math.max(0, Math.min(100, accessibilityScore));
  const overallScore = Math.round(clampedPrivacy * 0.35 + clampedSecurity * 0.4 + clampedA11y * 0.25);

  const grade: 'A' | 'B' | 'C' | 'D' =
    overallScore >= 88 ? 'A' : overallScore >= 75 ? 'B' : overallScore >= 60 ? 'C' : 'D';

  return {
    overallScore,
    grade,
    privacyScore: clampedPrivacy,
    securityScore: clampedSecurity,
    accessibilityScore: clampedA11y,
    findings,
  };
}

export function isMinuteInQuietHoursV2(
  minuteOfDay: number,
  startMin: number,
  endMin: number
): boolean {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return m >= startMin && m < endMin;
  }
  return m >= startMin || m < endMin;
}

export function formatMinutesAsClockV2(minuteOfDay: number, format: TimeFormatV2 = '24h'): string {
  const normalized = ((Math.trunc(minuteOfDay) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const minStr = String(mins).padStart(2, '0');
  if (format === '24h') {
    return `${String(hours).padStart(2, '0')}:${minStr}`;
  }
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minStr} ${suffix}`;
}
