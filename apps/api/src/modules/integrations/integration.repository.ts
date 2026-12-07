import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  ImportJobRecord,
  WebhookDeliveryRecord,
  WebhookRecord,
} from './integration.types.js';

interface WebhookRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  url: string;
  secret: string;
  events_json: string;
  is_active: number;
  failure_count: number;
  last_delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export class WebhookRepository extends BaseRepository<WebhookRecord, WebhookRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'webhooks',
      entityName: 'Webhook',
      columns: [
        'id',
        'user_id',
        'url',
        'secret',
        'events_json',
        'is_active',
        'failure_count',
        'last_delivered_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        url: r.url,
        secret: r.secret,
        events: JSON.parse(r.events_json) as string[],
        isActive: Boolean(r.is_active),
        failureCount: r.failure_count,
        lastDeliveredAt: r.last_delivered_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: WebhookRecord): WebhookRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      url: rec.url,
      secret: rec.secret,
      events_json: JSON.stringify(rec.events),
      is_active: rec.isActive ? 1 : 0,
      failure_count: rec.failureCount,
      last_delivered_at: rec.lastDeliveredAt,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByUser(userId: string): WebhookRecord[] {
    const rows = this.db.all<WebhookRow>(
      `SELECT ${this.selectColumnsSql} FROM webhooks WHERE user_id = ? ORDER BY created_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface DeliveryRow extends Record<string, SqlParam> {
  id: string;
  webhook_id: string;
  event_type: string;
  payload_json: string;
  signature: string;
  status: string;
  attempt_count: number;
  response_status: number | null;
  error_message: string | null;
  next_retry_at: string | null;
  created_at: string;
  delivered_at: string | null;
}

export class WebhookDeliveryRepository extends BaseRepository<WebhookDeliveryRecord, DeliveryRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'webhook_deliveries',
      entityName: 'WebhookDelivery',
      columns: [
        'id',
        'webhook_id',
        'event_type',
        'payload_json',
        'signature',
        'status',
        'attempt_count',
        'response_status',
        'error_message',
        'next_retry_at',
        'created_at',
        'delivered_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        webhookId: r.webhook_id,
        eventType: r.event_type,
        payload: JSON.parse(r.payload_json) as Record<string, unknown>,
        signature: r.signature,
        status: r.status as WebhookDeliveryRecord['status'],
        attemptCount: r.attempt_count,
        responseStatus: r.response_status,
        errorMessage: r.error_message,
        nextRetryAt: r.next_retry_at,
        createdAt: r.created_at,
        deliveredAt: r.delivered_at,
      }),
    });
  }

  create(rec: WebhookDeliveryRecord): WebhookDeliveryRecord {
    this.insertRow({
      id: rec.id,
      webhook_id: rec.webhookId,
      event_type: rec.eventType,
      payload_json: JSON.stringify(rec.payload),
      signature: rec.signature,
      status: rec.status,
      attempt_count: rec.attemptCount,
      response_status: rec.responseStatus,
      error_message: rec.errorMessage,
      next_retry_at: rec.nextRetryAt,
      created_at: rec.createdAt,
      delivered_at: rec.deliveredAt,
    });
    return rec;
  }

  listByWebhook(webhookId: string): WebhookDeliveryRecord[] {
    const rows = this.db.all<DeliveryRow>(
      `SELECT ${this.selectColumnsSql} FROM webhook_deliveries WHERE webhook_id = ? ORDER BY created_at DESC LIMIT 50;`,
      [webhookId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface ImportRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  entity_type: string;
  format: string;
  total_rows: number;
  imported_rows: number;
  failed_rows: number;
  errors_json: string;
  status: string;
  created_at: string;
  completed_at: string | null;
}

export class ImportJobRepository extends BaseRepository<ImportJobRecord, ImportRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'import_jobs',
      entityName: 'ImportJob',
      columns: [
        'id',
        'user_id',
        'entity_type',
        'format',
        'total_rows',
        'imported_rows',
        'failed_rows',
        'errors_json',
        'status',
        'created_at',
        'completed_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        entityType: r.entity_type as ImportJobRecord['entityType'],
        format: r.format as ImportJobRecord['format'],
        totalRows: r.total_rows,
        importedRows: r.imported_rows,
        failedRows: r.failed_rows,
        errors: JSON.parse(r.errors_json) as Array<{ row: number; message: string }>,
        status: r.status as ImportJobRecord['status'],
        createdAt: r.created_at,
        completedAt: r.completed_at,
      }),
    });
  }

  create(rec: ImportJobRecord): ImportJobRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      entity_type: rec.entityType,
      format: rec.format,
      total_rows: rec.totalRows,
      imported_rows: rec.importedRows,
      failed_rows: rec.failedRows,
      errors_json: JSON.stringify(rec.errors),
      status: rec.status,
      created_at: rec.createdAt,
      completed_at: rec.completedAt,
    });
    return rec;
  }
}
