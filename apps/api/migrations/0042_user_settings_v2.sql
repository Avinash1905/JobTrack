-- User Settings V2: Comprehensive preferences, notification policies, privacy & GDPR controls,
-- accessibility profiles, workspace presets, and preference audit trail.

CREATE TABLE IF NOT EXISTS user_settings_profiles_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  locale TEXT NOT NULL DEFAULT 'en-US',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  currency TEXT NOT NULL DEFAULT 'USD',
  date_format TEXT NOT NULL DEFAULT 'YYYY-MM-DD' CHECK (date_format IN ('YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY', 'DD MMM YYYY')),
  time_format TEXT NOT NULL DEFAULT '24h' CHECK (time_format IN ('12h', '24h')),
  week_start_day TEXT NOT NULL DEFAULT 'monday' CHECK (week_start_day IN ('sunday', 'monday', 'saturday')),
  theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('light', 'dark', 'system', 'high_contrast')),
  accent_palette TEXT NOT NULL DEFAULT 'indigo' CHECK (accent_palette IN ('indigo', 'emerald', 'amber', 'rose', 'slate', 'cyan')),
  density_mode TEXT NOT NULL DEFAULT 'comfortable' CHECK (density_mode IN ('compact', 'comfortable', 'spacious')),
  sidebar_collapsed INTEGER NOT NULL DEFAULT 0 CHECK (sidebar_collapsed IN (0, 1)),
  default_landing_route TEXT NOT NULL DEFAULT '/dashboard',
  job_search_status TEXT NOT NULL DEFAULT 'actively_looking' CHECK (job_search_status IN ('actively_looking', 'open_to_offers', 'casual_browsing', 'not_looking', 'paused')),
  salary_visibility TEXT NOT NULL DEFAULT 'masked' CHECK (salary_visibility IN ('public', 'recruiters_only', 'masked', 'private')),
  profile_discoverability TEXT NOT NULL DEFAULT 'verified_employers' CHECK (profile_discoverability IN ('public', 'verified_employers', 'connections_only', 'hidden')),
  ai_copilot_enabled INTEGER NOT NULL DEFAULT 1 CHECK (ai_copilot_enabled IN (0, 1)),
  ai_auto_tailor_mode TEXT NOT NULL DEFAULT 'assist' CHECK (ai_auto_tailor_mode IN ('off', 'assist', 'proactive')),
  telemetry_opt_in INTEGER NOT NULL DEFAULT 1 CHECK (telemetry_opt_in IN (0, 1)),
  marketing_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (marketing_opt_in IN (0, 1)),
  data_retention_days INTEGER NOT NULL DEFAULT 365 CHECK (data_retention_days BETWEEN 30 AND 3650),
  session_timeout_minutes INTEGER NOT NULL DEFAULT 480 CHECK (session_timeout_minutes BETWEEN 15 AND 10080),
  require_mfa_for_exports INTEGER NOT NULL DEFAULT 1 CHECK (require_mfa_for_exports IN (0, 1)),
  keyboard_shortcuts_json TEXT NOT NULL DEFAULT '{}',
  custom_metadata_json TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_settings_v2_locale ON user_settings_profiles_v2(locale, timezone);
CREATE INDEX IF NOT EXISTS idx_user_settings_v2_search_status ON user_settings_profiles_v2(job_search_status);

CREATE TABLE IF NOT EXISTS user_accessibility_profiles_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  reduced_motion INTEGER NOT NULL DEFAULT 0 CHECK (reduced_motion IN (0, 1)),
  high_contrast_borders INTEGER NOT NULL DEFAULT 0 CHECK (high_contrast_borders IN (0, 1)),
  font_scale_pct INTEGER NOT NULL DEFAULT 100 CHECK (font_scale_pct BETWEEN 85 AND 200),
  line_height_scale REAL NOT NULL DEFAULT 1.5 CHECK (line_height_scale BETWEEN 1.15 AND 2.2),
  dyslexia_friendly_font INTEGER NOT NULL DEFAULT 0 CHECK (dyslexia_friendly_font IN (0, 1)),
  screen_reader_hints INTEGER NOT NULL DEFAULT 1 CHECK (screen_reader_hints IN (0, 1)),
  focus_ring_thickness_px INTEGER NOT NULL DEFAULT 2 CHECK (focus_ring_thickness_px BETWEEN 1 AND 6),
  color_blind_filter TEXT NOT NULL DEFAULT 'none' CHECK (color_blind_filter IN ('none', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia')),
  caption_auto_enable INTEGER NOT NULL DEFAULT 0 CHECK (caption_auto_enable IN (0, 1)),
  sticky_toolbars INTEGER NOT NULL DEFAULT 1 CHECK (sticky_toolbars IN (0, 1)),
  keyboard_nav_only INTEGER NOT NULL DEFAULT 0 CHECK (keyboard_nav_only IN (0, 1)),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_notification_policies_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'application_updates',
    'interview_reminders',
    'offer_alerts',
    'job_match_digests',
    'recruiter_messages',
    'career_milestones',
    'security_alerts',
    'billing_notices',
    'system_announcements'
  )),
  in_app_enabled INTEGER NOT NULL DEFAULT 1 CHECK (in_app_enabled IN (0, 1)),
  email_enabled INTEGER NOT NULL DEFAULT 1 CHECK (email_enabled IN (0, 1)),
  push_enabled INTEGER NOT NULL DEFAULT 0 CHECK (push_enabled IN (0, 1)),
  slack_webhook_enabled INTEGER NOT NULL DEFAULT 0 CHECK (slack_webhook_enabled IN (0, 1)),
  sms_enabled INTEGER NOT NULL DEFAULT 0 CHECK (sms_enabled IN (0, 1)),
  cadence TEXT NOT NULL DEFAULT 'immediate' CHECK (cadence IN ('immediate', 'hourly_batch', 'daily_digest', 'weekly_digest', 'muted')),
  digest_hour_utc INTEGER NOT NULL DEFAULT 9 CHECK (digest_hour_utc BETWEEN 0 AND 23),
  quiet_hours_start_min INTEGER NOT NULL DEFAULT 1320 CHECK (quiet_hours_start_min BETWEEN 0 AND 1439),
  quiet_hours_end_min INTEGER NOT NULL DEFAULT 420 CHECK (quiet_hours_end_min BETWEEN 0 AND 1439),
  quiet_hours_enabled INTEGER NOT NULL DEFAULT 1 CHECK (quiet_hours_enabled IN (0, 1)),
  priority_threshold TEXT NOT NULL DEFAULT 'normal' CHECK (priority_threshold IN ('all', 'normal', 'high', 'critical')),
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, category)
);

CREATE INDEX IF NOT EXISTS idx_notif_policies_v2_user ON user_notification_policies_v2(user_id, cadence);

CREATE TABLE IF NOT EXISTS user_privacy_consents_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_key TEXT NOT NULL CHECK (consent_key IN (
    'essential_operations',
    'product_analytics',
    'ai_resume_training',
    'recruiter_network_sharing',
    'benchmark_aggregation',
    'third_party_calendar_sync',
    'marketing_communications'
  )),
  granted INTEGER NOT NULL CHECK (granted IN (0, 1)),
  policy_version TEXT NOT NULL,
  legal_basis TEXT NOT NULL CHECK (legal_basis IN ('consent', 'contract', 'legitimate_interest', 'legal_obligation')),
  ip_address TEXT,
  user_agent TEXT,
  granted_at TEXT,
  revoked_at TEXT,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, consent_key)
);

CREATE INDEX IF NOT EXISTS idx_privacy_consents_v2_user ON user_privacy_consents_v2(user_id, granted);

CREATE TABLE IF NOT EXISTS user_settings_presets_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  preset_type TEXT NOT NULL DEFAULT 'custom' CHECK (preset_type IN ('focus_sprint', 'privacy_lockdown', 'accessibility_boost', 'active_hunt', 'passive_mode', 'custom')),
  payload_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  applied_count INTEGER NOT NULL DEFAULT 0,
  last_applied_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_settings_presets_v2_user ON user_settings_presets_v2(user_id, is_active);

CREATE TABLE IF NOT EXISTS user_settings_audit_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL,
  section TEXT NOT NULL CHECK (section IN ('profile', 'accessibility', 'notifications', 'privacy', 'presets', 'security', 'import_export')),
  action TEXT NOT NULL CHECK (action IN ('created', 'updated', 'preset_applied', 'consent_changed', 'exported', 'reset')),
  changed_keys_json TEXT NOT NULL DEFAULT '[]',
  previous_snapshot_json TEXT NOT NULL DEFAULT '{}',
  next_snapshot_json TEXT NOT NULL DEFAULT '{}',
  reason TEXT,
  request_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_settings_audit_v2_user_time ON user_settings_audit_v2(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_settings_audit_v2_section ON user_settings_audit_v2(section, created_at DESC);

CREATE TABLE IF NOT EXISTS user_connected_channels_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('email_secondary', 'slack_dm', 'discord_webhook', 'calendar_ics', 'mobile_push')),
  label TEXT NOT NULL,
  destination_masked TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  last_tested_at TEXT,
  last_status TEXT NOT NULL DEFAULT 'pending' CHECK (last_status IN ('pending', 'healthy', 'degraded', 'failed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_connected_channels_v2_user ON user_connected_channels_v2(user_id, channel_type);

CREATE VIEW IF NOT EXISTS v_user_settings_posture_v2 AS
SELECT
  p.user_id,
  p.locale,
  p.timezone,
  p.theme_mode,
  p.job_search_status,
  p.salary_visibility,
  p.profile_discoverability,
  p.require_mfa_for_exports,
  p.session_timeout_minutes,
  COALESCE(a.font_scale_pct, 100) AS font_scale_pct,
  COALESCE(a.reduced_motion, 0) AS reduced_motion,
  COALESCE(a.high_contrast_borders, 0) AS high_contrast_borders,
  (SELECT COUNT(*) FROM user_notification_policies_v2 n WHERE n.user_id = p.user_id AND n.cadence != 'muted') AS active_notification_categories,
  (SELECT COUNT(*) FROM user_privacy_consents_v2 c WHERE c.user_id = p.user_id AND c.granted = 1) AS granted_consents_count,
  (SELECT COUNT(*) FROM user_connected_channels_v2 ch WHERE ch.user_id = p.user_id AND ch.verified = 1 AND ch.enabled = 1) AS verified_channels_count,
  (SELECT MAX(au.created_at) FROM user_settings_audit_v2 au WHERE au.user_id = p.user_id) AS last_settings_change_at,
  p.version,
  p.updated_at
FROM user_settings_profiles_v2 p
LEFT JOIN user_accessibility_profiles_v2 a ON a.user_id = p.user_id;

CREATE TRIGGER IF NOT EXISTS trg_user_settings_v2_version
AFTER UPDATE ON user_settings_profiles_v2
FOR EACH ROW
WHEN NEW.version = OLD.version
BEGIN
  UPDATE user_settings_profiles_v2
  SET version = OLD.version + 1
  WHERE id = NEW.id;
END;
