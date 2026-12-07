import type { NotificationChannel } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  NotificationPreferenceRecord,
  NotificationRecord,
  ReminderRuleRecord,
} from './notification.types.js';

interface NotificationRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  channel: string;
  priority: string;
  entity_type: string | null;
  entity_id: string | null;
  action_url: string | null;
  read_at: string | null;
  snoozed_until: string | null;
  created_at: string;
}

export class NotificationRepository extends BaseRepository<NotificationRecord, NotificationRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'notifications',
      entityName: 'Notification',
      columns: [
        'id',
        'user_id',
        'type',
        'title',
        'body',
        'channel',
        'priority',
        'entity_type',
        'entity_id',
        'action_url',
        'read_at',
        'snoozed_until',
        'created_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        type: r.type,
        title: r.title,
        body: r.body,
        channel: r.channel as NotificationChannel,
        priority: r.priority as NotificationRecord['priority'],
        entityType: r.entity_type,
        entityId: r.entity_id,
        actionUrl: r.action_url,
        readAt: r.read_at,
        snoozedUntil: r.snoozed_until,
        createdAt: r.created_at,
      }),
    });
  }

  create(rec: NotificationRecord): NotificationRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      type: rec.type,
      title: rec.title,
      body: rec.body,
      channel: rec.channel,
      priority: rec.priority,
      entity_type: rec.entityType,
      entity_id: rec.entityId,
      action_url: rec.actionUrl,
      read_at: rec.readAt,
      snoozed_until: rec.snoozedUntil,
      created_at: rec.createdAt,
    });
    return rec;
  }

  countUnread(userId: string): number {
    const row = this.db.get<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND read_at IS NULL;',
      [userId]
    );
    return Number(row?.cnt ?? 0);
  }
}

interface ReminderRuleRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  name: string;
  trigger_type: string;
  lead_hours: number;
  channels_json: string;
  enabled: number;
  last_evaluated_at: string | null;
  created_at: string;
  updated_at: string;
}

export class ReminderRuleRepository extends BaseRepository<ReminderRuleRecord, ReminderRuleRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'reminder_rules',
      entityName: 'ReminderRule',
      columns: [
        'id',
        'user_id',
        'name',
        'trigger_type',
        'lead_hours',
        'channels_json',
        'enabled',
        'last_evaluated_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        name: r.name,
        triggerType: r.trigger_type as ReminderRuleRecord['triggerType'],
        leadHours: r.lead_hours,
        channels: JSON.parse(r.channels_json) as NotificationChannel[],
        enabled: Boolean(r.enabled),
        lastEvaluatedAt: r.last_evaluated_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: ReminderRuleRecord): ReminderRuleRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      name: rec.name,
      trigger_type: rec.triggerType,
      lead_hours: rec.leadHours,
      channels_json: JSON.stringify(rec.channels),
      enabled: rec.enabled ? 1 : 0,
      last_evaluated_at: rec.lastEvaluatedAt,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByUser(userId: string): ReminderRuleRecord[] {
    const rows = this.db.all<ReminderRuleRow>(
      `SELECT ${this.selectColumnsSql} FROM reminder_rules WHERE user_id = ? ORDER BY created_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

export class NotificationPreferenceRepository {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  getOrDefault(userId: string): NotificationPreferenceRecord {
    const row = this.db.get<{
      user_id: string;
      email_enabled: number;
      in_app_enabled: number;
      digest_frequency: string;
      quiet_hours_start: string | null;
      quiet_hours_end: string | null;
      muted_types_json: string;
      updated_at: string;
    }>('SELECT * FROM notification_preferences WHERE user_id = ? LIMIT 1;', [userId]);

    if (!row) {
      return {
        userId,
        emailEnabled: true,
        inAppEnabled: true,
        digestFrequency: 'daily',
        quietHoursStart: null,
        quietHoursEnd: null,
        mutedTypes: [],
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      userId: row.user_id,
      emailEnabled: Boolean(row.email_enabled),
      inAppEnabled: Boolean(row.in_app_enabled),
      digestFrequency: row.digest_frequency as NotificationPreferenceRecord['digestFrequency'],
      quietHoursStart: row.quiet_hours_start,
      quietHoursEnd: row.quiet_hours_end,
      mutedTypes: JSON.parse(row.muted_types_json) as string[],
      updatedAt: row.updated_at,
    };
  }

  upsert(pref: NotificationPreferenceRecord): NotificationPreferenceRecord {
    this.db.run(
      `INSERT INTO notification_preferences (user_id, email_enabled, in_app_enabled, digest_frequency, quiet_hours_start, quiet_hours_end, muted_types_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         email_enabled = excluded.email_enabled,
         in_app_enabled = excluded.in_app_enabled,
         digest_frequency = excluded.digest_frequency,
         quiet_hours_start = excluded.quiet_hours_start,
         quiet_hours_end = excluded.quiet_hours_end,
         muted_types_json = excluded.muted_types_json,
         updated_at = excluded.updated_at;`,
      [
        pref.userId,
        pref.emailEnabled ? 1 : 0,
        pref.inAppEnabled ? 1 : 0,
        pref.digestFrequency,
        pref.quietHoursStart,
        pref.quietHoursEnd,
        JSON.stringify(pref.mutedTypes),
        pref.updatedAt,
      ]
    );
    return pref;
  }
}
