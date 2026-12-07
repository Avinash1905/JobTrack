import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { UserPreferencesEngine } from './user-preferences.engine.js';
import {
  NOTIFICATION_CATEGORIES,
  PRIVACY_CONSENT_KEYS,
  type AccessibilityProfileDto,
  type AccessibilityProfileRow,
  type AuditQueryParams,
  type ConnectedChannelRow,
  type CreateChannelBody,
  type CreatePresetBody,
  type NotificationCategory,
  type NotificationPolicyDto,
  type NotificationPolicyRow,
  type PrivacyConsentDto,
  type PrivacyConsentKey,
  type PrivacyConsentRow,
  type SettingsAuditRow,
  type SettingsBundleDto,
  type SettingsPresetRow,
  type SimulateQuietHoursBody,
  type UpdateAccessibilityBody,
  type UpdatePrivacyConsentsBody,
  type UpdateProfileSettingsBody,
  type UpsertNotificationPoliciesBody,
  type UserSettingsProfileDto,
  type UserSettingsProfileRow,
} from './user-preferences.types.js';

export class UserPreferencesService {
  private readonly engine = new UserPreferencesEngine();

  constructor(private readonly db: DatabaseConnection) {}

  getFullSettingsBundle(principal: AuthPrincipal): SettingsBundleDto {
    const profile = this.ensureAndGetProfile(principal.userId);
    const accessibility = this.ensureAndGetAccessibility(principal.userId);
    const notificationPolicies = this.ensureAndGetNotificationPolicies(principal.userId);
    const privacyConsents = this.ensureAndGetPrivacyConsents(principal.userId);
    const posture = this.engine.computePosture(profile, accessibility, privacyConsents);
    return {
      profile,
      accessibility,
      notificationPolicies,
      privacyConsents,
      posture,
    };
  }

  updateProfileSettings(
    principal: AuthPrincipal,
    body: UpdateProfileSettingsBody,
    requestId?: string
  ): SettingsBundleDto {
    const current = this.ensureAndGetProfile(principal.userId);
    const now = nowIso();

    const nextLocale = body.locale !== undefined ? this.engine.validateLocale(body.locale) : current.locale;
    const nextTimezone =
      body.timezone !== undefined ? this.engine.validateTimezone(body.timezone) : current.timezone;
    const nextCurrency =
      body.currency !== undefined ? body.currency.toUpperCase() : current.currency;
    const nextLanding =
      body.defaultLandingRoute !== undefined
        ? sanitizePlainTextField(body.defaultLandingRoute, 120)
        : current.defaultLandingRoute;

    const nextShortcuts = body.keyboardShortcuts ?? current.keyboardShortcuts;
    const nextMetadata = body.customMetadata ?? current.customMetadata;

    const nextValues = {
      locale: nextLocale,
      timezone: nextTimezone,
      currency: nextCurrency,
      dateFormat: body.dateFormat ?? current.dateFormat,
      timeFormat: body.timeFormat ?? current.timeFormat,
      weekStartDay: body.weekStartDay ?? current.weekStartDay,
      themeMode: body.themeMode ?? current.themeMode,
      accentPalette: body.accentPalette ?? current.accentPalette,
      densityMode: body.densityMode ?? current.densityMode,
      sidebarCollapsed: body.sidebarCollapsed ?? current.sidebarCollapsed,
      defaultLandingRoute: nextLanding,
      jobSearchStatus: body.jobSearchStatus ?? current.jobSearchStatus,
      salaryVisibility: body.salaryVisibility ?? current.salaryVisibility,
      profileDiscoverability: body.profileDiscoverability ?? current.profileDiscoverability,
      aiCopilotEnabled: body.aiCopilotEnabled ?? current.aiCopilotEnabled,
      aiAutoTailorMode: body.aiAutoTailorMode ?? current.aiAutoTailorMode,
      telemetryOptIn: body.telemetryOptIn ?? current.telemetryOptIn,
      marketingOptIn: body.marketingOptIn ?? current.marketingOptIn,
      dataRetentionDays: body.dataRetentionDays ?? current.dataRetentionDays,
      sessionTimeoutMinutes: body.sessionTimeoutMinutes ?? current.sessionTimeoutMinutes,
      requireMfaForExports: body.requireMfaForExports ?? current.requireMfaForExports,
    };

    const diffs = this.engine.computeSettingsDiff(
      current as unknown as Record<string, unknown>,
      nextValues as unknown as Record<string, unknown>
    );

    this.db.withTransaction((conn) => {
      conn.run(
        `UPDATE user_settings_profiles_v2
         SET locale = ?, timezone = ?, currency = ?, date_format = ?, time_format = ?,
             week_start_day = ?, theme_mode = ?, accent_palette = ?, density_mode = ?,
             sidebar_collapsed = ?, default_landing_route = ?, job_search_status = ?,
             salary_visibility = ?, profile_discoverability = ?, ai_copilot_enabled = ?,
             ai_auto_tailor_mode = ?, telemetry_opt_in = ?, marketing_opt_in = ?,
             data_retention_days = ?, session_timeout_minutes = ?, require_mfa_for_exports = ?,
             keyboard_shortcuts_json = ?, custom_metadata_json = ?, updated_at = ?
         WHERE user_id = ?`,
        [
          nextValues.locale,
          nextValues.timezone,
          nextValues.currency,
          nextValues.dateFormat,
          nextValues.timeFormat,
          nextValues.weekStartDay,
          nextValues.themeMode,
          nextValues.accentPalette,
          nextValues.densityMode,
          nextValues.sidebarCollapsed ? 1 : 0,
          nextValues.defaultLandingRoute,
          nextValues.jobSearchStatus,
          nextValues.salaryVisibility,
          nextValues.profileDiscoverability,
          nextValues.aiCopilotEnabled ? 1 : 0,
          nextValues.aiAutoTailorMode,
          nextValues.telemetryOptIn ? 1 : 0,
          nextValues.marketingOptIn ? 1 : 0,
          nextValues.dataRetentionDays,
          nextValues.sessionTimeoutMinutes,
          nextValues.requireMfaForExports ? 1 : 0,
          JSON.stringify(nextShortcuts),
          JSON.stringify(nextMetadata),
          now,
          principal.userId,
        ]
      );

      this.recordAudit(conn, {
        userId: principal.userId,
        actorUserId: principal.userId,
        section: 'profile',
        action: 'updated',
        changedKeys: diffs.map((d) => d.key),
        previousSnapshot: current as unknown as Record<string, unknown>,
        nextSnapshot: nextValues as unknown as Record<string, unknown>,
        reason: body.reason ? sanitizePlainTextField(body.reason, 240) : null,
        requestId: requestId ?? null,
      });
    });

    return this.getFullSettingsBundle(principal);
  }

  updateAccessibility(
    principal: AuthPrincipal,
    body: UpdateAccessibilityBody,
    requestId?: string
  ): {
    accessibility: AccessibilityProfileDto;
    readability: ReturnType<UserPreferencesEngine['evaluateReadability']>;
  } {
    const profile = this.ensureAndGetProfile(principal.userId);
    const current = this.ensureAndGetAccessibility(principal.userId);
    const now = nowIso();

    const next: AccessibilityProfileDto = {
      ...current,
      reducedMotion: body.reducedMotion ?? current.reducedMotion,
      highContrastBorders: body.highContrastBorders ?? current.highContrastBorders,
      fontScalePct: body.fontScalePct ?? current.fontScalePct,
      lineHeightScale: body.lineHeightScale ?? current.lineHeightScale,
      dyslexiaFriendlyFont: body.dyslexiaFriendlyFont ?? current.dyslexiaFriendlyFont,
      screenReaderHints: body.screenReaderHints ?? current.screenReaderHints,
      focusRingThicknessPx: body.focusRingThicknessPx ?? current.focusRingThicknessPx,
      colorBlindFilter: body.colorBlindFilter ?? current.colorBlindFilter,
      captionAutoEnable: body.captionAutoEnable ?? current.captionAutoEnable,
      stickyToolbars: body.stickyToolbars ?? current.stickyToolbars,
      keyboardNavOnly: body.keyboardNavOnly ?? current.keyboardNavOnly,
      updatedAt: now,
    };

    const diffs = this.engine.computeSettingsDiff(
      current as unknown as Record<string, unknown>,
      next as unknown as Record<string, unknown>
    );

    this.db.withTransaction((conn) => {
      conn.run(
        `UPDATE user_accessibility_profiles_v2
         SET reduced_motion = ?, high_contrast_borders = ?, font_scale_pct = ?,
             line_height_scale = ?, dyslexia_friendly_font = ?, screen_reader_hints = ?,
             focus_ring_thickness_px = ?, color_blind_filter = ?, caption_auto_enable = ?,
             sticky_toolbars = ?, keyboard_nav_only = ?, updated_at = ?
         WHERE user_id = ?`,
        [
          next.reducedMotion ? 1 : 0,
          next.highContrastBorders ? 1 : 0,
          next.fontScalePct,
          next.lineHeightScale,
          next.dyslexiaFriendlyFont ? 1 : 0,
          next.screenReaderHints ? 1 : 0,
          next.focusRingThicknessPx,
          next.colorBlindFilter,
          next.captionAutoEnable ? 1 : 0,
          next.stickyToolbars ? 1 : 0,
          next.keyboardNavOnly ? 1 : 0,
          now,
          principal.userId,
        ]
      );

      this.recordAudit(conn, {
        userId: principal.userId,
        actorUserId: principal.userId,
        section: 'accessibility',
        action: 'updated',
        changedKeys: diffs.map((d) => d.key),
        previousSnapshot: current as unknown as Record<string, unknown>,
        nextSnapshot: next as unknown as Record<string, unknown>,
        reason: null,
        requestId: requestId ?? null,
      });
    });

    return {
      accessibility: next,
      readability: this.engine.evaluateReadability(next, profile.themeMode),
    };
  }

  upsertNotificationPolicies(
    principal: AuthPrincipal,
    body: UpsertNotificationPoliciesBody,
    requestId?: string
  ): NotificationPolicyDto[] {
    const existing = this.ensureAndGetNotificationPolicies(principal.userId);
    const now = nowIso();

    this.db.withTransaction((conn) => {
      const changed: string[] = [];
      for (const item of body.policies) {
        const effectiveCadence =
          item.category === 'security_alerts' && item.cadence === 'muted' ? 'immediate' : item.cadence;
        const effectiveInApp = item.category === 'security_alerts' ? true : item.inAppEnabled;

        conn.run(
          `INSERT INTO user_notification_policies_v2 (
             id, user_id, category, in_app_enabled, email_enabled, push_enabled,
             slack_webhook_enabled, sms_enabled, cadence, digest_hour_utc,
             quiet_hours_start_min, quiet_hours_end_min, quiet_hours_enabled,
             priority_threshold, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, category) DO UPDATE SET
             in_app_enabled = excluded.in_app_enabled,
             email_enabled = excluded.email_enabled,
             push_enabled = excluded.push_enabled,
             slack_webhook_enabled = excluded.slack_webhook_enabled,
             sms_enabled = excluded.sms_enabled,
             cadence = excluded.cadence,
             digest_hour_utc = excluded.digest_hour_utc,
             quiet_hours_start_min = excluded.quiet_hours_start_min,
             quiet_hours_end_min = excluded.quiet_hours_end_min,
             quiet_hours_enabled = excluded.quiet_hours_enabled,
             priority_threshold = excluded.priority_threshold,
             updated_at = excluded.updated_at`,
          [
            generateSortableId('ntf'),
            principal.userId,
            item.category,
            effectiveInApp ? 1 : 0,
            item.emailEnabled ? 1 : 0,
            item.pushEnabled ? 1 : 0,
            item.slackWebhookEnabled ? 1 : 0,
            item.smsEnabled ? 1 : 0,
            effectiveCadence,
            item.digestHourUtc,
            item.quietHoursStartMin,
            item.quietHoursEndMin,
            item.quietHoursEnabled ? 1 : 0,
            item.priorityThreshold,
            now,
          ]
        );
        changed.push(item.category);
      }

      this.recordAudit(conn, {
        userId: principal.userId,
        actorUserId: principal.userId,
        section: 'notifications',
        action: 'updated',
        changedKeys: changed,
        previousSnapshot: { count: existing.length },
        nextSnapshot: { updatedCategories: changed },
        reason: null,
        requestId: requestId ?? null,
      });
    });

    return this.ensureAndGetNotificationPolicies(principal.userId);
  }

  simulateNotificationPolicy(principal: AuthPrincipal, body: SimulateQuietHoursBody) {
    const policies = this.ensureAndGetNotificationPolicies(principal.userId);
    const match = policies.find((p) => p.category === body.category);
    if (!match) {
      throw new NotFoundError('Notification policy', body.category);
    }
    const ts = body.utcTimestamp ?? nowIso();
    return this.engine.simulateNotificationDispatch(match, ts, body.priority);
  }

  updatePrivacyConsents(
    principal: AuthPrincipal,
    body: UpdatePrivacyConsentsBody,
    meta: { ipAddress?: string; userAgent?: string; requestId?: string }
  ): PrivacyConsentDto[] {
    this.ensureAndGetPrivacyConsents(principal.userId);
    const now = nowIso();

    this.db.withTransaction((conn) => {
      const changedKeys: string[] = [];
      for (const item of body.consents) {
        if (item.consentKey === 'essential_operations' && !item.granted) {
          throw new ValidationError('Essential operations consent cannot be revoked while account is active');
        }
        const legalBasis = this.engine.getLegalBasis(item.consentKey);
        conn.run(
          `INSERT INTO user_privacy_consents_v2 (
             id, user_id, consent_key, granted, policy_version, legal_basis,
             ip_address, user_agent, granted_at, revoked_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, consent_key) DO UPDATE SET
             granted = excluded.granted,
             policy_version = excluded.policy_version,
             ip_address = excluded.ip_address,
             user_agent = excluded.user_agent,
             granted_at = CASE WHEN excluded.granted = 1 THEN excluded.updated_at ELSE user_privacy_consents_v2.granted_at END,
             revoked_at = CASE WHEN excluded.granted = 0 THEN excluded.updated_at ELSE user_privacy_consents_v2.revoked_at END,
             updated_at = excluded.updated_at`,
          [
            generateSortableId('prf'),
            principal.userId,
            item.consentKey,
            item.granted ? 1 : 0,
            item.policyVersion,
            legalBasis,
            meta.ipAddress ?? null,
            meta.userAgent ?? null,
            item.granted ? now : null,
            item.granted ? null : now,
            now,
          ]
        );
        changedKeys.push(item.consentKey);
      }

      this.recordAudit(conn, {
        userId: principal.userId,
        actorUserId: principal.userId,
        section: 'privacy',
        action: 'consent_changed',
        changedKeys,
        previousSnapshot: {},
        nextSnapshot: { consents: body.consents },
        reason: null,
        requestId: meta.requestId ?? null,
      });
    });

    return this.ensureAndGetPrivacyConsents(principal.userId);
  }

  listPresets(principal: AuthPrincipal) {
    const rows = this.db.all<SettingsPresetRow>(
      `SELECT * FROM user_settings_presets_v2 WHERE user_id = ? ORDER BY is_active DESC, updated_at DESC`,
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      presetType: r.preset_type,
      payload: JSON.parse(r.payload_json) as Record<string, unknown>,
      isActive: r.is_active === 1,
      appliedCount: r.applied_count,
      lastAppliedAt: r.last_applied_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  createPreset(principal: AuthPrincipal, body: CreatePresetBody, requestId?: string) {
    const id = generateSortableId('prf');
    const now = nowIso();
    const bundle = this.getFullSettingsBundle(principal);
    const payload = body.payload ?? {
      profile: bundle.profile,
      accessibility: bundle.accessibility,
    };
    const cleanName = sanitizePlainTextField(body.name, 80);
    const cleanDesc = sanitizePlainTextField(body.description, 300);

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO user_settings_presets_v2 (
           id, user_id, name, description, preset_type, payload_json, is_active,
           applied_count, last_applied_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, NULL, ?, ?)`,
        [id, principal.userId, cleanName, cleanDesc, body.presetType, JSON.stringify(payload), now, now]
      );

      this.recordAudit(conn, {
        userId: principal.userId,
        actorUserId: principal.userId,
        section: 'presets',
        action: 'created',
        changedKeys: [cleanName],
        previousSnapshot: {},
        nextSnapshot: { presetId: id, presetType: body.presetType },
        reason: null,
        requestId: requestId ?? null,
      });
    });

    return {
      id,
      name: cleanName,
      description: cleanDesc,
      presetType: body.presetType,
      payload,
      isActive: false,
      appliedCount: 0,
      lastAppliedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  applyPreset(principal: AuthPrincipal, presetId: string, requestId?: string): SettingsBundleDto {
    const builtIn = this.engine.getPresetPayload(presetId);
    const now = nowIso();

    if (builtIn) {
      this.updateProfileSettings(
        principal,
        {
          ...(builtIn.profilePatch as UpdateProfileSettingsBody),
          reason: `Applied built-in preset '${presetId}'`,
        },
        requestId
      );
      if (Object.keys(builtIn.accessibilityPatch).length > 0) {
        this.updateAccessibility(
          principal,
          builtIn.accessibilityPatch as UpdateAccessibilityBody,
          requestId
        );
      }
      if (builtIn.cadenceOverride) {
        this.db.run(
          `UPDATE user_notification_policies_v2
           SET cadence = ?, updated_at = ?
           WHERE user_id = ? AND category != 'security_alerts'`,
          [builtIn.cadenceOverride, now, principal.userId]
        );
      }
      return this.getFullSettingsBundle(principal);
    }

    const row = this.db.get<SettingsPresetRow>(
      `SELECT * FROM user_settings_presets_v2 WHERE id = ? AND user_id = ?`,
      [presetId, principal.userId]
    );
    if (!row) {
      throw new NotFoundError('Settings preset', presetId);
    }

    const payload = JSON.parse(row.payload_json) as {
      profile?: UpdateProfileSettingsBody;
      accessibility?: UpdateAccessibilityBody;
    };

    if (payload.profile) {
      this.updateProfileSettings(
        principal,
        { ...payload.profile, reason: `Applied preset '${row.name}'` },
        requestId
      );
    }
    if (payload.accessibility) {
      this.updateAccessibility(principal, payload.accessibility, requestId);
    }

    this.db.withTransaction((conn) => {
      conn.run(`UPDATE user_settings_presets_v2 SET is_active = 0 WHERE user_id = ?`, [principal.userId]);
      conn.run(
        `UPDATE user_settings_presets_v2
         SET is_active = 1, applied_count = applied_count + 1, last_applied_at = ?, updated_at = ?
         WHERE id = ?`,
        [now, now, row.id]
      );
      this.recordAudit(conn, {
        userId: principal.userId,
        actorUserId: principal.userId,
        section: 'presets',
        action: 'preset_applied',
        changedKeys: [row.id, row.name],
        previousSnapshot: {},
        nextSnapshot: { presetId: row.id },
        reason: `Applied custom preset '${row.name}'`,
        requestId: requestId ?? null,
      });
    });

    return this.getFullSettingsBundle(principal);
  }

  listConnectedChannels(principal: AuthPrincipal) {
    const rows = this.db.all<ConnectedChannelRow>(
      `SELECT * FROM user_connected_channels_v2 WHERE user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      channelType: r.channel_type,
      label: r.label,
      destinationMasked: r.destination_masked,
      verified: r.verified === 1,
      enabled: r.enabled === 1,
      lastTestedAt: r.last_tested_at,
      lastStatus: r.last_status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  addConnectedChannel(principal: AuthPrincipal, body: CreateChannelBody) {
    const id = generateSortableId('ntf');
    const now = nowIso();
    const label = sanitizePlainTextField(body.label, 80);
    const masked = this.engine.maskDestination(body.channelType, body.destination);
    this.db.run(
      `INSERT INTO user_connected_channels_v2 (
         id, user_id, channel_type, label, destination_masked, verified, enabled,
         last_tested_at, last_status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 0, 1, NULL, 'pending', ?, ?)`,
      [id, principal.userId, body.channelType, label, masked, now, now]
    );
    return {
      id,
      channelType: body.channelType,
      label,
      destinationMasked: masked,
      verified: false,
      enabled: true,
      lastTestedAt: null,
      lastStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    };
  }

  testConnectedChannel(principal: AuthPrincipal, channelId: string) {
    const row = this.db.get<ConnectedChannelRow>(
      `SELECT * FROM user_connected_channels_v2 WHERE id = ? AND user_id = ?`,
      [channelId, principal.userId]
    );
    if (!row) {
      throw new NotFoundError('Connected channel', channelId);
    }
    const now = nowIso();
    this.db.run(
      `UPDATE user_connected_channels_v2
       SET verified = 1, last_tested_at = ?, last_status = 'healthy', updated_at = ?
       WHERE id = ?`,
      [now, now, channelId]
    );
    return {
      id: row.id,
      channelType: row.channel_type,
      label: row.label,
      verified: true,
      lastStatus: 'healthy',
      lastTestedAt: now,
    };
  }

  deleteConnectedChannel(principal: AuthPrincipal, channelId: string): { deleted: boolean } {
    const res = this.db.run(
      `DELETE FROM user_connected_channels_v2 WHERE id = ? AND user_id = ?`,
      [channelId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('Connected channel', channelId);
    }
    return { deleted: true };
  }

  listAuditTrail(
    principal: AuthPrincipal,
    query: AuditQueryParams
  ): { items: Array<Record<string, unknown>>; pagination: PaginationMeta } {
    const clauses = ['user_id = ?'];
    const params: SqlParam[] = [principal.userId];
    if (query.section) {
      clauses.push('section = ?');
      params.push(query.section);
    }
    const whereSql = clauses.join(' AND ');
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM user_settings_audit_v2 WHERE ${whereSql}`,
      params
    );
    const total = countRow?.cnt ?? 0;
    const pagination = buildPaginationMeta(query.page, query.pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<SettingsAuditRow>(
      `SELECT * FROM user_settings_audit_v2 WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );

    const items = rows.map((r) => ({
      id: r.id,
      section: r.section,
      action: r.action,
      changedKeys: JSON.parse(r.changed_keys_json) as string[],
      reason: r.reason,
      requestId: r.request_id,
      createdAt: r.created_at,
    }));

    return { items, pagination };
  }

  exportSettingsArchive(principal: AuthPrincipal, requestId?: string) {
    const bundle = this.getFullSettingsBundle(principal);
    const presets = this.listPresets(principal);
    const channels = this.listConnectedChannels(principal);
    const readability = this.engine.evaluateReadability(bundle.accessibility, bundle.profile.themeMode);

    this.recordAudit(this.db, {
      userId: principal.userId,
      actorUserId: principal.userId,
      section: 'import_export',
      action: 'exported',
      changedKeys: ['full_bundle'],
      previousSnapshot: {},
      nextSnapshot: { exportedAt: nowIso() },
      reason: 'User exported portable settings archive',
      requestId: requestId ?? null,
    });

    return {
      schemaVersion: '2.0',
      exportedAt: nowIso(),
      userId: principal.userId,
      bundle,
      readability,
      presets,
      channels,
    };
  }

  private ensureAndGetProfile(userId: string): UserSettingsProfileDto {
    const existing = this.db.get<UserSettingsProfileRow>(
      `SELECT * FROM user_settings_profiles_v2 WHERE user_id = ?`,
      [userId]
    );
    if (existing) return this.mapProfileRow(existing);

    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT OR IGNORE INTO user_settings_profiles_v2 (id, user_id, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
      [id, userId, now, now]
    );
    const created = this.db.get<UserSettingsProfileRow>(
      `SELECT * FROM user_settings_profiles_v2 WHERE user_id = ?`,
      [userId]
    );
    if (!created) {
      throw new NotFoundError('User settings profile', userId);
    }
    return this.mapProfileRow(created);
  }

  private ensureAndGetAccessibility(userId: string): AccessibilityProfileDto {
    const existing = this.db.get<AccessibilityProfileRow>(
      `SELECT * FROM user_accessibility_profiles_v2 WHERE user_id = ?`,
      [userId]
    );
    if (existing) return this.mapAccessibilityRow(existing);

    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT OR IGNORE INTO user_accessibility_profiles_v2 (id, user_id, updated_at)
       VALUES (?, ?, ?)`,
      [id, userId, now]
    );
    const created = this.db.get<AccessibilityProfileRow>(
      `SELECT * FROM user_accessibility_profiles_v2 WHERE user_id = ?`,
      [userId]
    );
    if (!created) {
      throw new NotFoundError('Accessibility profile', userId);
    }
    return this.mapAccessibilityRow(created);
  }

  private ensureAndGetNotificationPolicies(userId: string): NotificationPolicyDto[] {
    let rows = this.db.all<NotificationPolicyRow>(
      `SELECT * FROM user_notification_policies_v2 WHERE user_id = ? ORDER BY category ASC`,
      [userId]
    );
    if (rows.length < NOTIFICATION_CATEGORIES.length) {
      const existingCats = new Set(rows.map((r) => r.category));
      const now = nowIso();
      for (const cat of NOTIFICATION_CATEGORIES) {
        if (!existingCats.has(cat)) {
          const defaultCadence =
            cat === 'job_match_digests'
              ? 'daily_digest'
              : cat === 'career_milestones' || cat === 'system_announcements'
                ? 'weekly_digest'
                : cat === 'recruiter_messages'
                  ? 'hourly_batch'
                  : 'immediate';
          this.db.run(
            `INSERT OR IGNORE INTO user_notification_policies_v2 (
               id, user_id, category, cadence, updated_at
             ) VALUES (?, ?, ?, ?, ?)`,
            [generateSortableId('ntf'), userId, cat, defaultCadence, now]
          );
        }
      }
      rows = this.db.all<NotificationPolicyRow>(
        `SELECT * FROM user_notification_policies_v2 WHERE user_id = ? ORDER BY category ASC`,
        [userId]
      );
    }
    return rows.map((r) => this.mapNotificationRow(r));
  }

  private ensureAndGetPrivacyConsents(userId: string): PrivacyConsentDto[] {
    let rows = this.db.all<PrivacyConsentRow>(
      `SELECT * FROM user_privacy_consents_v2 WHERE user_id = ? ORDER BY consent_key ASC`,
      [userId]
    );
    if (rows.length < PRIVACY_CONSENT_KEYS.length) {
      const existingKeys = new Set(rows.map((r) => r.consent_key));
      const now = nowIso();
      for (const key of PRIVACY_CONSENT_KEYS) {
        if (!existingKeys.has(key)) {
          const defaultGranted =
            key === 'essential_operations' || key === 'product_analytics' || key === 'benchmark_aggregation';
          const legalBasis = this.engine.getLegalBasis(key);
          this.db.run(
            `INSERT OR IGNORE INTO user_privacy_consents_v2 (
               id, user_id, consent_key, granted, policy_version, legal_basis,
               granted_at, revoked_at, updated_at
             ) VALUES (?, ?, ?, ?, '2026.1', ?, ?, NULL, ?)`,
            [
              generateSortableId('prf'),
              userId,
              key,
              defaultGranted ? 1 : 0,
              legalBasis,
              defaultGranted ? now : null,
              now,
            ]
          );
        }
      }
      rows = this.db.all<PrivacyConsentRow>(
        `SELECT * FROM user_privacy_consents_v2 WHERE user_id = ? ORDER BY consent_key ASC`,
        [userId]
      );
    }
    return rows.map((r) => this.mapConsentRow(r));
  }

  private recordAudit(
    conn: DatabaseConnection,
    entry: {
      userId: string;
      actorUserId: string;
      section: string;
      action: string;
      changedKeys: string[];
      previousSnapshot: Record<string, unknown>;
      nextSnapshot: Record<string, unknown>;
      reason: string | null;
      requestId: string | null;
    }
  ): void {
    conn.run(
      `INSERT INTO user_settings_audit_v2 (
         id, user_id, actor_user_id, section, action, changed_keys_json,
         previous_snapshot_json, next_snapshot_json, reason, request_id, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateSortableId('aud'),
        entry.userId,
        entry.actorUserId,
        entry.section,
        entry.action,
        JSON.stringify(entry.changedKeys),
        JSON.stringify(entry.previousSnapshot),
        JSON.stringify(entry.nextSnapshot),
        entry.reason,
        entry.requestId,
        nowIso(),
      ]
    );
  }

  private mapProfileRow(row: UserSettingsProfileRow): UserSettingsProfileDto {
    return {
      id: row.id,
      userId: row.user_id,
      locale: row.locale,
      timezone: row.timezone,
      currency: row.currency,
      dateFormat: row.date_format,
      timeFormat: row.time_format,
      weekStartDay: row.week_start_day,
      themeMode: row.theme_mode,
      accentPalette: row.accent_palette,
      densityMode: row.density_mode,
      sidebarCollapsed: row.sidebar_collapsed === 1,
      defaultLandingRoute: row.default_landing_route,
      jobSearchStatus: row.job_search_status,
      salaryVisibility: row.salary_visibility,
      profileDiscoverability: row.profile_discoverability,
      aiCopilotEnabled: row.ai_copilot_enabled === 1,
      aiAutoTailorMode: row.ai_auto_tailor_mode,
      telemetryOptIn: row.telemetry_opt_in === 1,
      marketingOptIn: row.marketing_opt_in === 1,
      dataRetentionDays: row.data_retention_days,
      sessionTimeoutMinutes: row.session_timeout_minutes,
      requireMfaForExports: row.require_mfa_for_exports === 1,
      keyboardShortcuts: JSON.parse(row.keyboard_shortcuts_json) as Record<string, string>,
      customMetadata: JSON.parse(row.custom_metadata_json) as Record<string, unknown>,
      version: row.version,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapAccessibilityRow(row: AccessibilityProfileRow): AccessibilityProfileDto {
    return {
      id: row.id,
      userId: row.user_id,
      reducedMotion: row.reduced_motion === 1,
      highContrastBorders: row.high_contrast_borders === 1,
      fontScalePct: row.font_scale_pct,
      lineHeightScale: row.line_height_scale,
      dyslexiaFriendlyFont: row.dyslexia_friendly_font === 1,
      screenReaderHints: row.screen_reader_hints === 1,
      focusRingThicknessPx: row.focus_ring_thickness_px,
      colorBlindFilter: row.color_blind_filter,
      captionAutoEnable: row.caption_auto_enable === 1,
      stickyToolbars: row.sticky_toolbars === 1,
      keyboardNavOnly: row.keyboard_nav_only === 1,
      updatedAt: row.updated_at,
    };
  }

  private mapNotificationRow(row: NotificationPolicyRow): NotificationPolicyDto {
    return {
      id: row.id,
      category: row.category as NotificationCategory,
      inAppEnabled: row.in_app_enabled === 1,
      emailEnabled: row.email_enabled === 1,
      pushEnabled: row.push_enabled === 1,
      slackWebhookEnabled: row.slack_webhook_enabled === 1,
      smsEnabled: row.sms_enabled === 1,
      cadence: row.cadence,
      digestHourUtc: row.digest_hour_utc,
      quietHoursStartMin: row.quiet_hours_start_min,
      quietHoursEndMin: row.quiet_hours_end_min,
      quietHoursEnabled: row.quiet_hours_enabled === 1,
      priorityThreshold: row.priority_threshold,
      updatedAt: row.updated_at,
    };
  }

  private mapConsentRow(row: PrivacyConsentRow): PrivacyConsentDto {
    return {
      id: row.id,
      consentKey: row.consent_key as PrivacyConsentKey,
      granted: row.granted === 1,
      policyVersion: row.policy_version,
      legalBasis: row.legal_basis,
      grantedAt: row.granted_at,
      revokedAt: row.revoked_at,
      updatedAt: row.updated_at,
    };
  }
}
