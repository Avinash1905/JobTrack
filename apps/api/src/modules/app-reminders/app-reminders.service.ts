import {
  addDays,
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildDailyDigestMarkdown,
  buildRemindersCsvExport,
  buildRemindersIcsCalendar,
  computeAdherenceAnalytics,
  computeNextRecurrenceIso,
  REMINDER_PLAYBOOK_CATALOG,
  scheduleRespectingQuietHours,
  scoreReminderUrgency,
} from './app-reminders.engine.js';
import type {
  ApplyPlaybookInput,
  CreateReminderInput,
  CreateReminderRuleInput,
  DeliveryChannel,
  ListRemindersQuery,
  QuietWindowsRow,
  ReminderInstanceRecord,
  ReminderInstanceRow,
  ReminderRuleRecord,
  ReminderRuleRow,
  SnoozeReminderInput,
  UpdateReminderRuleInput,
  UpsertQuietWindowsInput,
} from './app-reminders.types.js';

function mapReminderRow(row: ReminderInstanceRow): ReminderInstanceRecord {
  return {
    id: row.id,
    userId: row.user_id,
    ruleId: row.rule_id,
    applicationId: row.application_id,
    companyName: row.company_name,
    roleTitle: row.role_title,
    reminderType: row.reminder_type,
    title: row.title,
    description: row.description,
    priority: row.priority,
    urgencyScore: row.urgency_score,
    status: row.status,
    channels: JSON.parse(row.channels_json || '["in_app"]') as DeliveryChannel[],
    dueAt: row.due_at,
    scheduledSendAt: row.scheduled_send_at,
    snoozedUntil: row.snoozed_until,
    snoozeCount: row.snooze_count,
    recurrenceRule: row.recurrence_rule,
    completedAt: row.completed_at,
    dismissedAt: row.dismissed_at,
    actionUrl: row.action_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRuleRow(row: ReminderRuleRow): ReminderRuleRecord {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    triggerType: row.trigger_type,
    leadHours: row.lead_hours,
    repeatIntervalHours: row.repeat_interval_hours,
    maxRepeats: row.max_repeats,
    channels: JSON.parse(row.channels_json || '["in_app"]') as DeliveryChannel[],
    escalationTier: row.escalation_tier,
    businessDaysOnly: row.business_days_only === 1,
    targetStages: JSON.parse(row.target_stages_json || '[]') as string[],
    enabled: row.enabled === 1,
    lastEvaluatedAt: row.last_evaluated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class AppRemindersService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  private getQuietWindowsOrDefault(userId: string): QuietWindowsRow {
    const row = this.db.get<QuietWindowsRow>(
      'SELECT * FROM app_reminder_quiet_windows_v2 WHERE user_id = ?;',
      [userId]
    );
    if (row) return row;
    return {
      user_id: userId,
      timezone: 'UTC',
      quiet_start_hour: 22,
      quiet_end_hour: 8,
      weekend_digest_only: 1,
      daily_digest_hour: 9,
      max_daily_alerts: 12,
      channels_priority_json: '["in_app","email","webhook"]',
      updated_at: nowIso(),
    };
  }

  private requireReminderRow(principal: AuthPrincipal, id: string): ReminderInstanceRow {
    const row = this.db.get<ReminderInstanceRow>(
      'SELECT * FROM app_reminder_instances_v2 WHERE id = ?;',
      [id]
    );
    if (!row || (principal.role !== 'admin' && row.user_id !== principal.userId)) {
      throw new NotFoundError('ApplicationReminder', id);
    }
    return row;
  }

  private requireRuleRow(principal: AuthPrincipal, id: string): ReminderRuleRow {
    const row = this.db.get<ReminderRuleRow>(
      'SELECT * FROM app_reminder_rules_v2 WHERE id = ?;',
      [id]
    );
    if (!row || (principal.role !== 'admin' && row.user_id !== principal.userId)) {
      throw new NotFoundError('ReminderRule', id);
    }
    return row;
  }

  createReminder(principal: AuthPrincipal, input: CreateReminderInput): ReminderInstanceRecord {
    const now = nowIso();
    const id = generateSortableId('rem');
    const quiet = this.getQuietWindowsOrDefault(principal.userId);
    const urgency = scoreReminderUrgency({
      dueAtIso: input.dueAt,
      priority: input.priority,
      reminderType: input.reminderType,
      snoozeCount: 0,
      referenceIso: now,
    });
    const schedule = scheduleRespectingQuietHours(input.dueAt, quiet, true);
    const initialStatus = urgency.isOverdue ? 'overdue' : 'pending';

    this.db.run(
      `INSERT INTO app_reminder_instances_v2 (
        id, user_id, rule_id, application_id, company_name, role_title,
        reminder_type, title, description, priority, urgency_score, status,
        channels_json, due_at, scheduled_send_at, snoozed_until, snooze_count,
        recurrence_rule, completed_at, dismissed_at, action_url, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, NULL, NULL, ?, '{}', ?, ?);`,
      [
        id,
        principal.userId,
        input.applicationId ?? null,
        sanitizePlainTextField(input.companyName, 160),
        sanitizePlainTextField(input.roleTitle, 160),
        input.reminderType,
        sanitizePlainTextField(input.title, 200),
        sanitizePlainTextField(input.description, 4000),
        input.priority,
        urgency.urgencyScore,
        initialStatus,
        JSON.stringify(input.channels),
        input.dueAt,
        schedule.scheduledSendAtIso,
        input.recurrenceRule,
        input.actionUrl ? sanitizePlainTextField(input.actionUrl, 400) : null,
        now,
        now,
      ]
    );

    if (schedule.deferredReason) {
      this.db.run(
        `INSERT INTO app_reminder_delivery_logs_v2 (
          id, reminder_id, user_id, channel, delivery_status, reason, attempted_at
        ) VALUES (?, ?, ?, ?, 'deferred_quiet_hours', ?, ?);`,
        [
          generateSortableId('ntf'),
          id,
          principal.userId,
          input.channels[0] ?? 'in_app',
          schedule.deferredReason,
          now,
        ]
      );
    }

    return mapReminderRow(this.requireReminderRow(principal, id));
  }

  listReminders(principal: AuthPrincipal, query: ListRemindersQuery) {
    const now = nowIso();
    // Refresh overdue status & urgency scores for active items
    const activeRows =
      principal.role === 'admin'
        ? this.db.all<ReminderInstanceRow>(
            `SELECT * FROM app_reminder_instances_v2 WHERE status IN ('pending', 'snoozed');`
          )
        : this.db.all<ReminderInstanceRow>(
            `SELECT * FROM app_reminder_instances_v2 WHERE user_id = ? AND status IN ('pending', 'snoozed');`,
            [principal.userId]
          );

    for (const r of activeRows) {
      const effectiveDue = r.status === 'snoozed' && r.snoozed_until ? r.snoozed_until : r.due_at;
      const scored = scoreReminderUrgency({
        dueAtIso: effectiveDue,
        priority: r.priority,
        reminderType: r.reminder_type,
        snoozeCount: r.snooze_count,
        referenceIso: now,
      });
      const nextStatus =
        r.status === 'snoozed' && r.snoozed_until && r.snoozed_until <= now
          ? scored.isOverdue
            ? 'overdue'
            : 'pending'
          : r.status === 'pending' && scored.isOverdue
            ? 'overdue'
            : r.status;
      if (nextStatus !== r.status || Math.abs(scored.urgencyScore - r.urgency_score) >= 0.5) {
        this.db.run(
          'UPDATE app_reminder_instances_v2 SET status = ?, urgency_score = ?, updated_at = ? WHERE id = ?;',
          [nextStatus, scored.urgencyScore, now, r.id]
        );
      }
    }

    const clauses: string[] = [];
    const params: SqlParam[] = [];
    if (principal.role !== 'admin') {
      clauses.push('user_id = ?');
      params.push(principal.userId);
    }
    if (query.status) {
      clauses.push('status = ?');
      params.push(query.status);
    }
    if (query.priority) {
      clauses.push('priority = ?');
      params.push(query.priority);
    }
    if (query.reminderType) {
      clauses.push('reminder_type = ?');
      params.push(query.reminderType);
    }
    if (query.applicationId) {
      clauses.push('application_id = ?');
      params.push(query.applicationId);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM app_reminder_instances_v2 ${whereSql};`,
      params
    );
    const pagination = buildPaginationMeta(query.page, query.pageSize, Number(countRow?.cnt ?? 0));
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<ReminderInstanceRow>(
      `SELECT * FROM app_reminder_instances_v2 ${whereSql} ORDER BY urgency_score DESC, due_at ASC LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );

    return {
      items: rows.map(mapReminderRow),
      pagination,
    };
  }

  snoozeReminder(principal: AuthPrincipal, id: string, input: SnoozeReminderInput): ReminderInstanceRecord {
    const existing = this.requireReminderRow(principal, id);
    const now = nowIso();
    const until = new Date(Date.now() + input.hours * 3600000).toISOString();
    const quiet = this.getQuietWindowsOrDefault(principal.userId);
    const scheduled = scheduleRespectingQuietHours(until, quiet, false);
    const nextSnoozeCount = existing.snooze_count + 1;
    const scored = scoreReminderUrgency({
      dueAtIso: until,
      priority: existing.priority,
      reminderType: existing.reminder_type,
      snoozeCount: nextSnoozeCount,
      referenceIso: now,
    });

    this.db.run(
      `UPDATE app_reminder_instances_v2 SET
        status = 'snoozed', snoozed_until = ?, scheduled_send_at = ?,
        snooze_count = ?, urgency_score = ?, updated_at = ?
      WHERE id = ?;`,
      [until, scheduled.scheduledSendAtIso, nextSnoozeCount, scored.urgencyScore, now, id]
    );

    return mapReminderRow(this.requireReminderRow(principal, id));
  }

  completeReminder(principal: AuthPrincipal, id: string): { completed: ReminderInstanceRecord; nextRecurring: ReminderInstanceRecord | null } {
    const existing = this.requireReminderRow(principal, id);
    const now = nowIso();
    let nextRecurring: ReminderInstanceRecord | null = null;

    this.db.withTransaction((tx) => {
      tx.run(
        `UPDATE app_reminder_instances_v2 SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?;`,
        [now, now, id]
      );

      const nextDueIso = computeNextRecurrenceIso(existing.due_at, existing.recurrence_rule);
      if (nextDueIso) {
        const nextId = generateSortableId('rem');
        const quiet = this.getQuietWindowsOrDefault(principal.userId);
        const schedule = scheduleRespectingQuietHours(nextDueIso, quiet, true);
        const scored = scoreReminderUrgency({
          dueAtIso: nextDueIso,
          priority: existing.priority,
          reminderType: existing.reminder_type,
          snoozeCount: 0,
          referenceIso: now,
        });

        tx.run(
          `INSERT INTO app_reminder_instances_v2 (
            id, user_id, rule_id, application_id, company_name, role_title,
            reminder_type, title, description, priority, urgency_score, status,
            channels_json, due_at, scheduled_send_at, snoozed_until, snooze_count,
            recurrence_rule, completed_at, dismissed_at, action_url, metadata_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, NULL, 0, ?, NULL, NULL, ?, '{}', ?, ?);`,
          [
            nextId,
            principal.userId,
            existing.rule_id,
            existing.application_id,
            existing.company_name,
            existing.role_title,
            existing.reminder_type,
            existing.title,
            existing.description,
            existing.priority,
            scored.urgencyScore,
            existing.channels_json,
            nextDueIso,
            schedule.scheduledSendAtIso,
            existing.recurrence_rule,
            existing.action_url,
            now,
            now,
          ]
        );
        const created = tx.get<ReminderInstanceRow>(
          'SELECT * FROM app_reminder_instances_v2 WHERE id = ?;',
          [nextId]
        );
        if (created) nextRecurring = mapReminderRow(created);
      }
    });

    return {
      completed: mapReminderRow(this.requireReminderRow(principal, id)),
      nextRecurring,
    };
  }

  dismissReminder(principal: AuthPrincipal, id: string): ReminderInstanceRecord {
    this.requireReminderRow(principal, id);
    const now = nowIso();
    this.db.run(
      `UPDATE app_reminder_instances_v2 SET status = 'dismissed', dismissed_at = ?, updated_at = ? WHERE id = ?;`,
      [now, now, id]
    );
    return mapReminderRow(this.requireReminderRow(principal, id));
  }

  deleteReminder(principal: AuthPrincipal, id: string): void {
    this.requireReminderRow(principal, id);
    this.db.run('DELETE FROM app_reminder_instances_v2 WHERE id = ?;', [id]);
  }

  createRule(principal: AuthPrincipal, input: CreateReminderRuleInput): ReminderRuleRecord {
    const now = nowIso();
    const id = generateSortableId('sch');
    this.db.run(
      `INSERT INTO app_reminder_rules_v2 (
        id, user_id, name, trigger_type, lead_hours, repeat_interval_hours,
        max_repeats, channels_json, escalation_tier, business_days_only,
        target_stages_json, enabled, last_evaluated_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.name, 140),
        input.triggerType,
        input.leadHours,
        input.repeatIntervalHours ?? null,
        input.maxRepeats,
        JSON.stringify(input.channels),
        input.escalationTier,
        input.businessDaysOnly ? 1 : 0,
        JSON.stringify(input.targetStages),
        input.enabled ? 1 : 0,
        now,
        now,
      ]
    );
    return mapRuleRow(this.requireRuleRow(principal, id));
  }

  listRules(principal: AuthPrincipal): ReminderRuleRecord[] {
    const rows =
      principal.role === 'admin'
        ? this.db.all<ReminderRuleRow>('SELECT * FROM app_reminder_rules_v2 ORDER BY created_at DESC;')
        : this.db.all<ReminderRuleRow>(
            'SELECT * FROM app_reminder_rules_v2 WHERE user_id = ? ORDER BY created_at DESC;',
            [principal.userId]
          );
    return rows.map(mapRuleRow);
  }

  updateRule(principal: AuthPrincipal, ruleId: string, input: UpdateReminderRuleInput): ReminderRuleRecord {
    const existing = this.requireRuleRow(principal, ruleId);
    const now = nowIso();
    this.db.run(
      `UPDATE app_reminder_rules_v2 SET
        name = ?, trigger_type = ?, lead_hours = ?, repeat_interval_hours = ?,
        max_repeats = ?, channels_json = ?, escalation_tier = ?,
        business_days_only = ?, target_stages_json = ?, enabled = ?, updated_at = ?
      WHERE id = ?;`,
      [
        input.name !== undefined ? sanitizePlainTextField(input.name, 140) : existing.name,
        input.triggerType ?? existing.trigger_type,
        input.leadHours ?? existing.lead_hours,
        input.repeatIntervalHours !== undefined ? input.repeatIntervalHours : existing.repeat_interval_hours,
        input.maxRepeats ?? existing.max_repeats,
        input.channels ? JSON.stringify(input.channels) : existing.channels_json,
        input.escalationTier ?? existing.escalation_tier,
        input.businessDaysOnly !== undefined ? (input.businessDaysOnly ? 1 : 0) : existing.business_days_only,
        input.targetStages ? JSON.stringify(input.targetStages) : existing.target_stages_json,
        input.enabled !== undefined ? (input.enabled ? 1 : 0) : existing.enabled,
        now,
        ruleId,
      ]
    );
    return mapRuleRow(this.requireRuleRow(principal, ruleId));
  }

  applyPlaybookCadence(principal: AuthPrincipal, input: ApplyPlaybookInput): ReminderInstanceRecord[] {
    const playbook = REMINDER_PLAYBOOK_CATALOG.find((p) => p.id === input.playbookId);
    if (!playbook) {
      throw new NotFoundError('ReminderPlaybook', input.playbookId);
    }

    const anchor = input.anchorDateIso ?? nowIso();
    const created: ReminderInstanceRecord[] = [];
    const company = sanitizePlainTextField(input.companyName, 160);
    const role = sanitizePlainTextField(input.roleTitle, 160);

    for (const step of playbook.steps) {
      const dueAt = addDays(anchor, step.offsetDays);
      const title = step.titleTemplate.replaceAll('{{company}}', company).replaceAll('{{role}}', role);
      const description = step.descriptionTemplate.replaceAll('{{company}}', company).replaceAll('{{role}}', role);
      const item = this.createReminder(principal, {
        applicationId: input.applicationId,
        companyName: company,
        roleTitle: role,
        reminderType: step.reminderType,
        title,
        description,
        priority: step.priority,
        channels: [...step.channels],
        dueAt,
        recurrenceRule: 'none',
      });
      created.push(item);
    }

    return created;
  }

  evaluateApplicationsForReminders(principal: AuthPrincipal): { generatedCount: number; evaluatedApps: number } {
    const rules = this.listRules(principal).filter((r) => r.enabled);
    if (rules.length === 0) {
      return { generatedCount: 0, evaluatedApps: 0 };
    }

    const apps = this.db.all<{
      id: string;
      company_name: string;
      job_title: string;
      status: string;
      deadline_at: string | null;
      follow_up_at: string | null;
      stage_entered_at: string;
    }>(
      `SELECT id, company_name, job_title, status, deadline_at, follow_up_at, stage_entered_at
       FROM applications WHERE user_id = ? AND archived_at IS NULL;`,
      [principal.userId]
    );

    const now = nowIso();
    let generatedCount = 0;

    for (const app of apps) {
      for (const rule of rules) {
        if (!rule.targetStages.includes(app.status)) continue;

        let dueAt: string | null = null;
        if (rule.triggerType === 'application_deadline' && app.deadline_at) {
          dueAt = new Date(new Date(app.deadline_at).getTime() - rule.leadHours * 3600000).toISOString();
        } else if (rule.triggerType === 'follow_up_due' && app.follow_up_at) {
          dueAt = app.follow_up_at;
        } else if (rule.triggerType === 'stage_sla_stale') {
          dueAt = new Date(new Date(app.stage_entered_at).getTime() + rule.leadHours * 3600000).toISOString();
        }

        if (!dueAt) continue;
        const existing = this.db.get<{ id: string }>(
          `SELECT id FROM app_reminder_instances_v2
           WHERE user_id = ? AND application_id = ? AND rule_id = ? AND status IN ('pending', 'snoozed', 'overdue');`,
          [principal.userId, app.id, rule.id]
        );
        if (existing) continue;

        const id = generateSortableId('rem');
        const quiet = this.getQuietWindowsOrDefault(principal.userId);
        const schedule = scheduleRespectingQuietHours(dueAt, quiet, rule.businessDaysOnly);
        const scored = scoreReminderUrgency({
          dueAtIso: dueAt,
          priority: rule.escalationTier === 'aggressive' ? 'high' : 'normal',
          reminderType: rule.triggerType,
          snoozeCount: 0,
          referenceIso: now,
        });

        this.db.run(
          `INSERT INTO app_reminder_instances_v2 (
            id, user_id, rule_id, application_id, company_name, role_title,
            reminder_type, title, description, priority, urgency_score, status,
            channels_json, due_at, scheduled_send_at, snoozed_until, snooze_count,
            recurrence_rule, completed_at, dismissed_at, action_url, metadata_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 'none', NULL, NULL, NULL, '{}', ?, ?);`,
          [
            id,
            principal.userId,
            rule.id,
            app.id,
            app.company_name,
            app.job_title,
            rule.triggerType,
            `${rule.name}: ${app.company_name} (${app.job_title})`,
            `Automated reminder triggered by rule '${rule.name}' for stage '${app.status}'.`,
            rule.escalationTier === 'aggressive' ? 'high' : 'normal',
            scored.urgencyScore,
            scored.isOverdue ? 'overdue' : 'pending',
            JSON.stringify(rule.channels),
            dueAt,
            schedule.scheduledSendAtIso,
            now,
            now,
          ]
        );
        generatedCount += 1;
      }
    }

    for (const r of rules) {
      this.db.run('UPDATE app_reminder_rules_v2 SET last_evaluated_at = ? WHERE id = ?;', [now, r.id]);
    }

    return { generatedCount, evaluatedApps: apps.length };
  }

  upsertQuietWindows(principal: AuthPrincipal, input: UpsertQuietWindowsInput) {
    const now = nowIso();
    this.db.run(
      `INSERT INTO app_reminder_quiet_windows_v2 (
        user_id, timezone, quiet_start_hour, quiet_end_hour, weekend_digest_only,
        daily_digest_hour, max_daily_alerts, channels_priority_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        timezone = excluded.timezone,
        quiet_start_hour = excluded.quiet_start_hour,
        quiet_end_hour = excluded.quiet_end_hour,
        weekend_digest_only = excluded.weekend_digest_only,
        daily_digest_hour = excluded.daily_digest_hour,
        max_daily_alerts = excluded.max_daily_alerts,
        channels_priority_json = excluded.channels_priority_json,
        updated_at = excluded.updated_at;`,
      [
        principal.userId,
        sanitizePlainTextField(input.timezone, 80),
        input.quietStartHour,
        input.quietEndHour,
        input.weekendDigestOnly ? 1 : 0,
        input.dailyDigestHour,
        input.maxDailyAlerts,
        JSON.stringify(input.channelsPriority),
        now,
      ]
    );
    return this.getQuietWindows(principal);
  }

  getQuietWindows(principal: AuthPrincipal) {
    const row = this.getQuietWindowsOrDefault(principal.userId);
    return {
      userId: row.user_id,
      timezone: row.timezone,
      quietStartHour: row.quiet_start_hour,
      quietEndHour: row.quiet_end_hour,
      weekendDigestOnly: row.weekend_digest_only === 1,
      dailyDigestHour: row.daily_digest_hour,
      maxDailyAlerts: row.max_daily_alerts,
      channelsPriority: JSON.parse(row.channels_priority_json || '["in_app"]') as DeliveryChannel[],
      updatedAt: row.updated_at,
    };
  }

  getAdherenceAnalytics(principal: AuthPrincipal) {
    const rows =
      principal.role === 'admin'
        ? this.db.all<ReminderInstanceRow>('SELECT * FROM app_reminder_instances_v2;')
        : this.db.all<ReminderInstanceRow>(
            'SELECT * FROM app_reminder_instances_v2 WHERE user_id = ?;',
            [principal.userId]
          );
    const records = rows.map(mapReminderRow);
    return {
      analytics: computeAdherenceAnalytics(records),
      playbooks: REMINDER_PLAYBOOK_CATALOG,
    };
  }

  generateDailyDigest(principal: AuthPrincipal, dateKey = nowIso().slice(0, 10)) {
    const rows = this.db.all<ReminderInstanceRow>(
      'SELECT * FROM app_reminder_instances_v2 WHERE user_id = ?;',
      [principal.userId]
    );
    const records = rows.map(mapReminderRow);
    const digest = buildDailyDigestMarkdown(dateKey, records);
    const id = generateSortableId('ntf');
    const now = nowIso();
    const activeIds = records
      .filter((r) => r.status === 'pending' || r.status === 'overdue' || r.status === 'snoozed')
      .map((r) => r.id);

    this.db.run(
      `INSERT INTO app_reminder_digests_v2 (
        id, user_id, digest_date, reminder_count, urgent_count, overdue_count,
        summary_markdown, reminder_ids_json, delivered_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, digest_date) DO UPDATE SET
        reminder_count = excluded.reminder_count,
        urgent_count = excluded.urgent_count,
        overdue_count = excluded.overdue_count,
        summary_markdown = excluded.summary_markdown,
        reminder_ids_json = excluded.reminder_ids_json,
        delivered_at = excluded.delivered_at;`,
      [
        id,
        principal.userId,
        dateKey,
        digest.reminderCount,
        digest.urgentCount,
        digest.overdueCount,
        digest.summaryMarkdown,
        JSON.stringify(activeIds),
        now,
        now,
      ]
    );

    return {
      digestDate: dateKey,
      ...digest,
    };
  }

  exportIcs(principal: AuthPrincipal): string {
    const rows = this.db.all<ReminderInstanceRow>(
      'SELECT * FROM app_reminder_instances_v2 WHERE user_id = ? ORDER BY due_at ASC;',
      [principal.userId]
    );
    return buildRemindersIcsCalendar(rows.map(mapReminderRow));
  }

  exportCsv(principal: AuthPrincipal): string {
    const rows = this.db.all<ReminderInstanceRow>(
      'SELECT * FROM app_reminder_instances_v2 WHERE user_id = ? ORDER BY urgency_score DESC;',
      [principal.userId]
    );
    return buildRemindersCsvExport(rows.map(mapReminderRow));
  }
}
