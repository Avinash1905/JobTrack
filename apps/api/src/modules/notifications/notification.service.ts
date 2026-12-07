import { addHours } from './time-helpers.js';
import { generateSortableId, NotFoundError, nowIso, type NotificationChannel } from '@jobtrack/shared';
import type { DatabaseConnection, WhereCondition } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import {
  NotificationPreferenceRepository,
  NotificationRepository,
  ReminderRuleRepository,
} from './notification.repository.js';
import type {
  NotificationPreferenceRecord,
  NotificationRecord,
  ReminderRuleRecord,
} from './notification.types.js';

export class NotificationService {
  private readonly db: DatabaseConnection;
  private readonly notifications: NotificationRepository;
  private readonly rules: ReminderRuleRepository;
  private readonly prefs: NotificationPreferenceRepository;

  constructor(db: DatabaseConnection) {
    this.db = db;
    this.notifications = new NotificationRepository(db);
    this.rules = new ReminderRuleRepository(db);
    this.prefs = new NotificationPreferenceRepository(db);
  }

  sendNotification(input: {
    userId: string;
    type: string;
    title: string;
    body: string;
    channel?: NotificationChannel;
    priority?: NotificationRecord['priority'];
    entityType?: string;
    entityId?: string;
    actionUrl?: string;
  }): NotificationRecord | null {
    const pref = this.prefs.getOrDefault(input.userId);
    if (pref.mutedTypes.includes(input.type)) {
      return null;
    }

    const record: NotificationRecord = {
      id: generateSortableId('ntf'),
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      channel: input.channel ?? 'in_app',
      priority: input.priority ?? 'normal',
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      actionUrl: input.actionUrl ?? null,
      readAt: null,
      snoozedUntil: null,
      createdAt: nowIso(),
    };
    return this.notifications.create(record);
  }

  listInbox(principal: AuthPrincipal, unreadOnly = false, page = 1, pageSize = 25) {
    const where: WhereCondition[] = [{ column: 'user_id', op: 'eq', value: principal.userId }];
    if (unreadOnly) {
      where.push({ column: 'read_at', op: 'is_null' });
    }
    const list = this.notifications.list({
      where,
      page,
      pageSize,
      sortBy: 'created_at',
      sortDir: 'desc',
    });
    return {
      ...list,
      unreadCount: this.notifications.countUnread(principal.userId),
    };
  }

  markRead(principal: AuthPrincipal, notificationId: string): NotificationRecord {
    const n = this.notifications.requireById(notificationId);
    if (n.userId !== principal.userId) throw new NotFoundError('Notification', notificationId);
    this.notifications.updateById(notificationId, { read_at: nowIso() });
    return this.notifications.requireById(notificationId);
  }

  markAllRead(principal: AuthPrincipal): number {
    const res = this.db.run(
      'UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL;',
      [nowIso(), principal.userId]
    );
    return Number(res.changes);
  }

  snoozeNotification(principal: AuthPrincipal, notificationId: string, hours: number): NotificationRecord {
    const n = this.notifications.requireById(notificationId);
    if (n.userId !== principal.userId) throw new NotFoundError('Notification', notificationId);
    const until = addHours(nowIso(), hours);
    this.notifications.updateById(notificationId, { snoozed_until: until });
    return this.notifications.requireById(notificationId);
  }

  createReminderRule(
    principal: AuthPrincipal,
    input: {
      name: string;
      triggerType: ReminderRuleRecord['triggerType'];
      leadHours: number;
      channels: NotificationChannel[];
      enabled: boolean;
    }
  ): ReminderRuleRecord {
    const now = nowIso();
    return this.rules.create({
      id: generateSortableId('rem'),
      userId: principal.userId,
      name: input.name,
      triggerType: input.triggerType,
      leadHours: input.leadHours,
      channels: input.channels,
      enabled: input.enabled,
      lastEvaluatedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  listReminderRules(principal: AuthPrincipal): ReminderRuleRecord[] {
    return this.rules.listByUser(principal.userId);
  }

  updatePreferences(
    principal: AuthPrincipal,
    patch: Omit<NotificationPreferenceRecord, 'userId' | 'updatedAt'>
  ): NotificationPreferenceRecord {
    return this.prefs.upsert({
      userId: principal.userId,
      ...patch,
      updatedAt: nowIso(),
    });
  }

  getPreferences(principal: AuthPrincipal): NotificationPreferenceRecord {
    return this.prefs.getOrDefault(principal.userId);
  }

  evaluateDueReminders(referenceIso = nowIso()): { generatedCount: number } {
    const enabledRules = this.rules.list({
      where: [{ column: 'enabled', op: 'eq', value: 1 }],
      page: 1,
      pageSize: 500,
    }).items;

    let generatedCount = 0;

    for (const rule of enabledRules) {
      const horizonIso = addHours(referenceIso, rule.leadHours);
      if (rule.triggerType === 'application_deadline') {
        const dueApps = this.db.all<{ id: string; company_name: string; job_title: string; deadline_at: string }>(
          `SELECT id, company_name, job_title, deadline_at
           FROM applications
           WHERE user_id = ? AND archived_at IS NULL AND deadline_at IS NOT NULL
             AND deadline_at >= ? AND deadline_at <= ?;`,
          [rule.userId, referenceIso, horizonIso]
        );
        for (const app of dueApps) {
          this.sendNotification({
            userId: rule.userId,
            type: 'application_deadline',
            title: `Deadline approaching: ${app.company_name}`,
            body: `Application deadline for ${app.job_title} is ${app.deadline_at}`,
            priority: 'high',
            entityType: 'application',
            entityId: app.id,
            actionUrl: `/applications/${app.id}`,
          });
          generatedCount += 1;
        }
      } else if (rule.triggerType === 'interview_upcoming') {
        const upcoming = this.db.all<{ id: string; company_name: string; round_name: string; scheduled_start: string }>(
          `SELECT id, company_name, round_name, scheduled_start
           FROM interviews
           WHERE user_id = ? AND status IN ('scheduled', 'confirmed')
             AND scheduled_start >= ? AND scheduled_start <= ?;`,
          [rule.userId, referenceIso, horizonIso]
        );
        for (const iv of upcoming) {
          this.sendNotification({
            userId: rule.userId,
            type: 'interview_upcoming',
            title: `Upcoming interview: ${iv.company_name}`,
            body: `${iv.round_name} starts at ${iv.scheduled_start}`,
            priority: 'high',
            entityType: 'interview',
            entityId: iv.id,
            actionUrl: '/interviews',
          });
          generatedCount += 1;
        }
      }
      this.rules.updateById(rule.id, { last_evaluated_at: referenceIso });
    }

    return { generatedCount };
  }
}
