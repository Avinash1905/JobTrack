import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  evaluateDispatchSimulation,
  serializePreferenceBundleToCsv,
  summarizeDeliveryTelemetry,
} from './notification-prefs.engine.js';
import type {
  CategoryGroup,
  CategoryMatrixRow,
  ChannelEndpointRow,
  DeliveryAuditRow,
  DeliveryMode,
  DigestConfigRow,
  DispatchSimulationInput,
  DispatchSimulationResult,
  EscalationPolicyRow,
  EscalationStep,
  NotificationChannelType,
  NotificationPreferenceBundle,
  NotificationPriority,
  QuietScheduleRow,
  RoutingRuleRow,
} from './notification-prefs.types.js';

export class NotificationPrefsService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  getBundle(principal: AuthPrincipal): NotificationPreferenceBundle {
    const endpoints = this.listEndpoints(principal);
    const matrix = this.listCategoryMatrix(principal);
    const quietSchedules = this.listQuietSchedules(principal);
    const escalationPolicies = this.listEscalationPolicies(principal);
    const routingRules = this.listRoutingRules(principal);
    const digestConfig = this.getDigestConfig(principal);
    const recentAudits = this.db.all<DeliveryAuditRow>(
      `SELECT * FROM notification_delivery_audit WHERE user_id = ? ORDER BY created_at DESC LIMIT 500`,
      [principal.userId]
    );
    return {
      endpoints,
      matrix,
      quietSchedules,
      escalationPolicies,
      routingRules,
      digestConfig,
      telemetrySummary: summarizeDeliveryTelemetry(recentAudits),
    };
  }

  listEndpoints(principal: AuthPrincipal): ChannelEndpointRow[] {
    return this.db.all<ChannelEndpointRow>(
      `SELECT * FROM notification_channel_endpoints WHERE user_id = ? ORDER BY is_primary DESC, created_at ASC`,
      [principal.userId]
    );
  }

  createEndpoint(
    principal: AuthPrincipal,
    input: {
      channelType: NotificationChannelType;
      label: string;
      destination: string;
      isPrimary: boolean;
      maxPerHour: number;
    }
  ): ChannelEndpointRow {
    const id = generateSortableId('ntf');
    const ts = nowIso();
    const verified = input.channelType === 'in_app' ? 1 : 0;

    this.db.withTransaction((conn) => {
      if (input.isPrimary) {
        conn.run(
          `UPDATE notification_channel_endpoints SET is_primary = 0, updated_at = ? WHERE user_id = ? AND channel_type = ?`,
          [ts, principal.userId, input.channelType]
        );
      }
      conn.run(
        `INSERT INTO notification_channel_endpoints (
          id, user_id, channel_type, label, destination, verified, enabled, is_primary,
          max_per_hour, failure_streak, metadata_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 0, '{}', ?, ?)`,
        [
          id,
          principal.userId,
          input.channelType,
          sanitizePlainTextField(input.label, 80),
          sanitizePlainTextField(input.destination, 240),
          verified,
          input.isPrimary ? 1 : 0,
          input.maxPerHour,
          ts,
          ts,
        ]
      );
    });

    const row = this.db.get<ChannelEndpointRow>(
      `SELECT * FROM notification_channel_endpoints WHERE id = ?`,
      [id]
    );
    if (!row) throw new NotFoundError('Channel endpoint not found');
    return row;
  }

  toggleEndpoint(principal: AuthPrincipal, endpointId: string, enabled: boolean, verified?: boolean): ChannelEndpointRow {
    const existing = this.db.get<ChannelEndpointRow>(
      `SELECT * FROM notification_channel_endpoints WHERE id = ? AND user_id = ?`,
      [endpointId, principal.userId]
    );
    if (!existing) throw new NotFoundError(`Endpoint '${endpointId}' not found`);

    const ts = nowIso();
    const nextVerified = verified !== undefined ? (verified ? 1 : 0) : existing.verified;
    this.db.run(
      `UPDATE notification_channel_endpoints SET enabled = ?, verified = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [enabled ? 1 : 0, nextVerified, ts, endpointId, principal.userId]
    );
    const updated = this.db.get<ChannelEndpointRow>(
      `SELECT * FROM notification_channel_endpoints WHERE id = ?`,
      [endpointId]
    );
    if (!updated) throw new NotFoundError('Endpoint not found');
    return updated;
  }

  deleteEndpoint(principal: AuthPrincipal, endpointId: string): void {
    const res = this.db.run(
      `DELETE FROM notification_channel_endpoints WHERE id = ? AND user_id = ?`,
      [endpointId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError(`Endpoint '${endpointId}' not found`);
  }

  listCategoryMatrix(principal: AuthPrincipal): CategoryMatrixRow[] {
    return this.db.all<CategoryMatrixRow>(
      `SELECT * FROM notification_category_matrix WHERE user_id = ? ORDER BY category_group ASC, category_key ASC`,
      [principal.userId]
    );
  }

  upsertCategoryPreference(
    principal: AuthPrincipal,
    input: {
      categoryKey: string;
      categoryGroup: CategoryGroup;
      inAppEnabled: boolean;
      emailEnabled: boolean;
      smsEnabled: boolean;
      slackEnabled: boolean;
      pushEnabled: boolean;
      webhookEnabled: boolean;
      deliveryMode: DeliveryMode;
      minPriority: NotificationPriority;
      bypassQuietHours: boolean;
    }
  ): CategoryMatrixRow {
    const ts = nowIso();
    const cleanKey = sanitizePlainTextField(input.categoryKey, 80);
    const existing = this.db.get<CategoryMatrixRow>(
      `SELECT * FROM notification_category_matrix WHERE user_id = ? AND category_key = ?`,
      [principal.userId, cleanKey]
    );
    const id = existing?.id ?? generateSortableId('ntf');

    if (existing) {
      this.db.run(
        `UPDATE notification_category_matrix
         SET category_group = ?, in_app_enabled = ?, email_enabled = ?, sms_enabled = ?,
             slack_enabled = ?, push_enabled = ?, webhook_enabled = ?, delivery_mode = ?,
             min_priority = ?, bypass_quiet_hours = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [
          input.categoryGroup,
          input.inAppEnabled ? 1 : 0,
          input.emailEnabled ? 1 : 0,
          input.smsEnabled ? 1 : 0,
          input.slackEnabled ? 1 : 0,
          input.pushEnabled ? 1 : 0,
          input.webhookEnabled ? 1 : 0,
          input.deliveryMode,
          input.minPriority,
          input.bypassQuietHours ? 1 : 0,
          ts,
          id,
          principal.userId,
        ]
      );
    } else {
      this.db.run(
        `INSERT INTO notification_category_matrix (
          id, user_id, category_key, category_group, in_app_enabled, email_enabled, sms_enabled,
          slack_enabled, push_enabled, webhook_enabled, delivery_mode, min_priority, bypass_quiet_hours, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          principal.userId,
          cleanKey,
          input.categoryGroup,
          input.inAppEnabled ? 1 : 0,
          input.emailEnabled ? 1 : 0,
          input.smsEnabled ? 1 : 0,
          input.slackEnabled ? 1 : 0,
          input.pushEnabled ? 1 : 0,
          input.webhookEnabled ? 1 : 0,
          input.deliveryMode,
          input.minPriority,
          input.bypassQuietHours ? 1 : 0,
          ts,
        ]
      );
    }
    const row = this.db.get<CategoryMatrixRow>(`SELECT * FROM notification_category_matrix WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('Category preference not found');
    return row;
  }

  listQuietSchedules(principal: AuthPrincipal): QuietScheduleRow[] {
    return this.db.all<QuietScheduleRow>(
      `SELECT * FROM notification_quiet_schedules WHERE user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
  }

  createQuietSchedule(
    principal: AuthPrincipal,
    input: {
      name: string;
      timezone: string;
      daysOfWeek: number[];
      startHhmm: string;
      endHhmm: string;
      allowUrgentBypass: boolean;
      holdStrategy: 'queue_until_end' | 'roll_into_digest' | 'drop_low_priority';
      enabled: boolean;
    }
  ): QuietScheduleRow {
    if (input.startHhmm === input.endHhmm) {
      throw new ValidationError('Quiet schedule start and end times cannot be identical');
    }
    const id = generateSortableId('rem');
    const ts = nowIso();
    this.db.run(
      `INSERT INTO notification_quiet_schedules (
        id, user_id, name, timezone, days_of_week_json, start_hhmm, end_hhmm,
        allow_urgent_bypass, hold_strategy, enabled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.name, 80),
        sanitizePlainTextField(input.timezone, 60),
        JSON.stringify([...new Set(input.daysOfWeek)].sort((a, b) => a - b)),
        input.startHhmm,
        input.endHhmm,
        input.allowUrgentBypass ? 1 : 0,
        input.holdStrategy,
        input.enabled ? 1 : 0,
        ts,
        ts,
      ]
    );
    const row = this.db.get<QuietScheduleRow>(`SELECT * FROM notification_quiet_schedules WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('Quiet schedule not found');
    return row;
  }

  deleteQuietSchedule(principal: AuthPrincipal, scheduleId: string): void {
    const res = this.db.run(
      `DELETE FROM notification_quiet_schedules WHERE id = ? AND user_id = ?`,
      [scheduleId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError(`Quiet schedule '${scheduleId}' not found`);
  }

  listRoutingRules(principal: AuthPrincipal): RoutingRuleRow[] {
    return this.db.all<RoutingRuleRow>(
      `SELECT * FROM notification_routing_rules WHERE user_id = ? ORDER BY priority_order ASC, created_at ASC`,
      [principal.userId]
    );
  }

  createRoutingRule(
    principal: AuthPrincipal,
    input: {
      ruleName: string;
      priorityOrder: number;
      matchCategoryPattern: string;
      matchKeyword: string;
      matchMinPriority: NotificationPriority;
      targetChannelTypes: NotificationChannelType[];
      overrideMode: 'inherit' | 'force_realtime' | 'force_digest' | 'suppress';
      tagLabel?: string;
      enabled: boolean;
    }
  ): RoutingRuleRow {
    const id = generateSortableId('ntf');
    const ts = nowIso();
    this.db.run(
      `INSERT INTO notification_routing_rules (
        id, user_id, rule_name, priority_order, match_category_pattern, match_keyword,
        match_min_priority, target_channel_types_json, override_mode, tag_label, enabled, hit_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.ruleName, 100),
        input.priorityOrder,
        sanitizePlainTextField(input.matchCategoryPattern, 100),
        sanitizePlainTextField(input.matchKeyword, 100),
        input.matchMinPriority,
        JSON.stringify([...new Set(input.targetChannelTypes)]),
        input.overrideMode,
        input.tagLabel ? sanitizePlainTextField(input.tagLabel, 40) : null,
        input.enabled ? 1 : 0,
        ts,
        ts,
      ]
    );
    const row = this.db.get<RoutingRuleRow>(`SELECT * FROM notification_routing_rules WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('Routing rule not found');
    return row;
  }

  deleteRoutingRule(principal: AuthPrincipal, ruleId: string): void {
    const res = this.db.run(
      `DELETE FROM notification_routing_rules WHERE id = ? AND user_id = ?`,
      [ruleId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError(`Routing rule '${ruleId}' not found`);
  }

  listEscalationPolicies(principal: AuthPrincipal): EscalationPolicyRow[] {
    return this.db.all<EscalationPolicyRow>(
      `SELECT * FROM notification_escalation_policies WHERE user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
  }

  createEscalationPolicy(
    principal: AuthPrincipal,
    input: {
      name: string;
      triggerCategory: string;
      minPriority: 'normal' | 'high' | 'urgent';
      ackTimeoutMinutes: number;
      steps: EscalationStep[];
      enabled: boolean;
    }
  ): EscalationPolicyRow {
    const id = generateSortableId('rem');
    const ts = nowIso();
    const sortedSteps = [...input.steps].sort((a, b) => a.delayMinutes - b.delayMinutes);
    this.db.run(
      `INSERT INTO notification_escalation_policies (
        id, user_id, name, trigger_category, min_priority, steps_json, ack_timeout_minutes, enabled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.name, 100),
        sanitizePlainTextField(input.triggerCategory, 80),
        input.minPriority,
        JSON.stringify(sortedSteps),
        input.ackTimeoutMinutes,
        input.enabled ? 1 : 0,
        ts,
        ts,
      ]
    );
    const row = this.db.get<EscalationPolicyRow>(
      `SELECT * FROM notification_escalation_policies WHERE id = ?`,
      [id]
    );
    if (!row) throw new NotFoundError('Escalation policy not found');
    return row;
  }

  getDigestConfig(principal: AuthPrincipal): DigestConfigRow {
    const existing = this.db.get<DigestConfigRow>(
      `SELECT * FROM notification_digest_configs WHERE user_id = ?`,
      [principal.userId]
    );
    if (existing) return existing;
    const ts = nowIso();
    this.db.run(
      `INSERT INTO notification_digest_configs (
        user_id, cadence, send_hour_utc, send_day_of_week, group_by, max_items_per_digest, include_summary_metrics, updated_at
      ) VALUES (?, 'daily', 14, 1, 'category', 25, 1, ?)`,
      [principal.userId, ts]
    );
    return {
      user_id: principal.userId,
      cadence: 'daily',
      send_hour_utc: 14,
      send_day_of_week: 1,
      group_by: 'category',
      max_items_per_digest: 25,
      include_summary_metrics: 1,
      updated_at: ts,
    };
  }

  updateDigestConfig(
    principal: AuthPrincipal,
    input: {
      cadence: 'hourly' | 'daily' | 'weekly' | 'off';
      sendHourUtc: number;
      sendDayOfWeek: number;
      groupBy: 'category' | 'priority' | 'company';
      maxItemsPerDigest: number;
      includeSummaryMetrics: boolean;
    }
  ): DigestConfigRow {
    const ts = nowIso();
    this.db.run(
      `INSERT INTO notification_digest_configs (
        user_id, cadence, send_hour_utc, send_day_of_week, group_by, max_items_per_digest, include_summary_metrics, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        cadence = excluded.cadence,
        send_hour_utc = excluded.send_hour_utc,
        send_day_of_week = excluded.send_day_of_week,
        group_by = excluded.group_by,
        max_items_per_digest = excluded.max_items_per_digest,
        include_summary_metrics = excluded.include_summary_metrics,
        updated_at = excluded.updated_at`,
      [
        principal.userId,
        input.cadence,
        input.sendHourUtc,
        input.sendDayOfWeek,
        input.groupBy,
        input.maxItemsPerDigest,
        input.includeSummaryMetrics ? 1 : 0,
        ts,
      ]
    );
    return this.getDigestConfig(principal);
  }

  simulateAndRecordDispatch(principal: AuthPrincipal, input: DispatchSimulationInput, persistAudit = true): DispatchSimulationResult {
    const endpoints = this.listEndpoints(principal);
    const matrix = this.listCategoryMatrix(principal);
    const quietSchedules = this.listQuietSchedules(principal);
    const routingRules = this.listRoutingRules(principal);
    const escalationPolicies = this.listEscalationPolicies(principal);

    const result = evaluateDispatchSimulation({
      input,
      endpoints,
      matrix,
      quietSchedules,
      routingRules,
      escalationPolicies,
    });

    if (persistAudit) {
      const ts = nowIso();
      this.db.withTransaction((conn) => {
        for (const dec of result.decisions) {
          conn.run(
            `INSERT INTO notification_delivery_audit (
              id, user_id, endpoint_id, category_key, channel_type, priority, decision, reason, latency_ms, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              generateSortableId('aud'),
              principal.userId,
              dec.endpointId,
              input.categoryKey,
              dec.channelType,
              input.priority,
              dec.decision,
              dec.reason,
              dec.decision === 'delivered' ? 45 : 4,
              ts,
            ]
          );
        }
      });
    }

    return result;
  }

  listDeliveryAudit(principal: AuthPrincipal, page = 1, pageSize = 25) {
    const totalRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM notification_delivery_audit WHERE user_id = ?`,
      [principal.userId]
    );
    const total = totalRow?.cnt ?? 0;
    const pagination = buildPaginationMeta(page, pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const rows = this.db.all<DeliveryAuditRow>(
      `SELECT * FROM notification_delivery_audit WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [principal.userId, pagination.pageSize, offset]
    );
    return { rows, pagination };
  }

  exportPreferences(principal: AuthPrincipal, format: 'json' | 'csv') {
    const bundle = this.getBundle(principal);
    if (format === 'csv') {
      return {
        contentType: 'text/csv; charset=utf-8',
        filename: 'notification-preferences-matrix.csv',
        body: serializePreferenceBundleToCsv(bundle.matrix),
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      filename: 'notification-preferences-bundle.json',
      body: JSON.stringify(bundle, null, 2),
    };
  }
}
