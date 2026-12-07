import { nowIso, type AccountStatus, type UserRole } from '@jobtrack/shared';
import type { DatabaseConnection, WhereCondition } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import { toPublicUser, type PublicUser } from '../auth/auth.types.js';
import { UserRepository } from '../auth/user.repository.js';
import type { RbacService } from '../rbac/rbac.service.js';

export interface FeatureFlagRecord {
  key: string;
  enabled: boolean;
  rolloutPercentage: number;
  description: string | null;
  updatedAt: string;
}

export interface SystemTelemetry {
  usersCount: number;
  activeJobsCount: number;
  applicationsCount: number;
  interviewsCount: number;
  resumesCount: number;
  activeSubscriptionsCount: number;
  auditEventsCount: number;
  generatedAt: string;
}

export class AdminService {
  private readonly db: DatabaseConnection;
  private readonly users: UserRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: { db: DatabaseConnection; rbac: RbacService; audit: AuditLogService }) {
    this.db = deps.db;
    this.users = new UserRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  listUsers(principal: AuthPrincipal, page = 1, pageSize = 25, role?: string) {
    this.rbac.assertPermission(principal, 'admin:users');
    const where: WhereCondition[] = [];
    if (role) where.push({ column: 'role', op: 'eq', value: role });
    const res = this.users.list({ where, page, pageSize, sortBy: 'created_at', sortDir: 'desc' });
    return {
      items: res.items.map(toPublicUser),
      pagination: res.pagination,
    };
  }

  moderateUser(
    principal: AuthPrincipal,
    targetUserId: string,
    patch: { role?: UserRole; status?: AccountStatus; fullName?: string }
  ): PublicUser {
    this.rbac.assertPermission(principal, 'admin:users');
    const current = this.users.requireById(targetUserId);
    this.users.updateById(targetUserId, {
      ...(patch.role ? { role: patch.role } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.fullName ? { full_name: patch.fullName } : {}),
      updated_at: nowIso(),
    });
    const updated = this.users.requireById(targetUserId);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: patch.role ? 'role_assigned' : 'update',
      entityType: 'user',
      entityId: targetUserId,
      before: { role: current.role, status: current.status },
      after: { role: updated.role, status: updated.status },
    });
    return toPublicUser(updated);
  }

  upsertFeatureFlag(
    principal: AuthPrincipal,
    key: string,
    input: { enabled: boolean; rolloutPercentage: number; description?: string }
  ): FeatureFlagRecord {
    this.rbac.assertPermission(principal, 'admin:system');
    const now = nowIso();
    this.db.run(
      `INSERT INTO feature_flags (key, enabled, rollout_percentage, rules_json, description, created_at, updated_at)
       VALUES (?, ?, ?, '{}', ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         enabled = excluded.enabled,
         rollout_percentage = excluded.rollout_percentage,
         description = COALESCE(excluded.description, feature_flags.description),
         updated_at = excluded.updated_at;`,
      [key, input.enabled ? 1 : 0, input.rolloutPercentage, input.description ?? null, now, now]
    );

    const row = this.db.get<{
      key: string;
      enabled: number;
      rollout_percentage: number;
      description: string | null;
      updated_at: string;
    }>('SELECT key, enabled, rollout_percentage, description, updated_at FROM feature_flags WHERE key = ?;', [
      key,
    ]);

    return {
      key: row!.key,
      enabled: Boolean(row!.enabled),
      rolloutPercentage: row!.rollout_percentage,
      description: row!.description,
      updatedAt: row!.updated_at,
    };
  }

  listFeatureFlags(principal: AuthPrincipal): FeatureFlagRecord[] {
    this.rbac.assertPermission(principal, 'admin:system');
    const rows = this.db.all<{
      key: string;
      enabled: number;
      rollout_percentage: number;
      description: string | null;
      updated_at: string;
    }>('SELECT key, enabled, rollout_percentage, description, updated_at FROM feature_flags ORDER BY key ASC;');
    return rows.map((r) => ({
      key: r.key,
      enabled: Boolean(r.enabled),
      rolloutPercentage: r.rollout_percentage,
      description: r.description,
      updatedAt: r.updated_at,
    }));
  }

  getSystemTelemetry(principal: AuthPrincipal): SystemTelemetry {
    this.rbac.assertPermission(principal, 'admin:system');
    const countOf = (sql: string) => Number(this.db.get<{ cnt: number }>(sql)?.cnt ?? 0);
    return {
      usersCount: countOf('SELECT COUNT(*) AS cnt FROM users;'),
      activeJobsCount: countOf("SELECT COUNT(*) AS cnt FROM jobs WHERE status = 'open';"),
      applicationsCount: countOf('SELECT COUNT(*) AS cnt FROM applications;'),
      interviewsCount: countOf('SELECT COUNT(*) AS cnt FROM interviews;'),
      resumesCount: countOf('SELECT COUNT(*) AS cnt FROM resumes;'),
      activeSubscriptionsCount: countOf("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'active';"),
      auditEventsCount: countOf('SELECT COUNT(*) AS cnt FROM audit_logs;'),
      generatedAt: nowIso(),
    };
  }
}
