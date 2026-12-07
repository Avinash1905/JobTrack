import { generateSortableId, type AuditAction, type PaginationMeta } from '@jobtrack/shared';
import {
  BaseRepository,
  type DatabaseConnection,
  type SqlParam,
  type WhereCondition,
} from '../../db/index.js';

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorRole: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  organizationId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface AuditLogRow extends Record<string, SqlParam> {
  id: string;
  actor_user_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  organization_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  before_json: string | null;
  after_json: string | null;
  metadata_json: string;
  created_at: string;
}

export class AuditLogRepository extends BaseRepository<AuditLogEntry, AuditLogRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'audit_logs',
      entityName: 'AuditLog',
      columns: [
        'id',
        'actor_user_id',
        'actor_role',
        'action',
        'entity_type',
        'entity_id',
        'organization_id',
        'ip_address',
        'user_agent',
        'before_json',
        'after_json',
        'metadata_json',
        'created_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        actorUserId: row.actor_user_id,
        actorRole: row.actor_role,
        action: row.action as AuditAction,
        entityType: row.entity_type,
        entityId: row.entity_id,
        organizationId: row.organization_id,
        ipAddress: row.ip_address,
        userAgent: row.user_agent,
        before: row.before_json ? (JSON.parse(row.before_json) as Record<string, unknown>) : null,
        after: row.after_json ? (JSON.parse(row.after_json) as Record<string, unknown>) : null,
        metadata: JSON.parse(row.metadata_json) as Record<string, unknown>,
        createdAt: row.created_at,
      }),
    });
  }

  append(entry: AuditLogEntry): AuditLogEntry {
    this.insertRow({
      id: entry.id,
      actor_user_id: entry.actorUserId,
      actor_role: entry.actorRole,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      organization_id: entry.organizationId,
      ip_address: entry.ipAddress,
      user_agent: entry.userAgent,
      before_json: entry.before ? JSON.stringify(entry.before) : null,
      after_json: entry.after ? JSON.stringify(entry.after) : null,
      metadata_json: JSON.stringify(entry.metadata),
      created_at: entry.createdAt,
    });
    return entry;
  }
}

export interface RecordAuditInput {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  organizationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
}

export class AuditLogService {
  private readonly repo: AuditLogRepository;

  constructor(db: DatabaseConnection) {
    this.repo = new AuditLogRepository(db);
  }

  record(input: RecordAuditInput): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: generateSortableId('aud'),
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      organizationId: input.organizationId ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      before: input.before ?? null,
      after: input.after ?? null,
      metadata: input.metadata ?? {},
      createdAt: new Date().toISOString(),
    };
    return this.repo.append(entry);
  }

  query(filters: {
    actorUserId?: string;
    entityType?: string;
    entityId?: string;
    action?: AuditAction;
    page?: number;
    pageSize?: number;
  }): { items: AuditLogEntry[]; pagination: PaginationMeta } {
    const where: WhereCondition[] = [];
    if (filters.actorUserId) {
      where.push({ column: 'actor_user_id', op: 'eq', value: filters.actorUserId });
    }
    if (filters.entityType) {
      where.push({ column: 'entity_type', op: 'eq', value: filters.entityType });
    }
    if (filters.entityId) {
      where.push({ column: 'entity_id', op: 'eq', value: filters.entityId });
    }
    if (filters.action) {
      where.push({ column: 'action', op: 'eq', value: filters.action });
    }
    return this.repo.list({
      where,
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: 'created_at',
      sortDir: 'desc',
    });
  }
}
