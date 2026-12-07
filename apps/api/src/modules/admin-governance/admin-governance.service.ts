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
import {
  computeIncidentSlaMetrics,
  evaluatePlatformComplianceScorecard,
  evaluateRolloutForPrincipal,
  projectTenantQuotaRisks,
  safeJsonObject,
  safeJsonStringArray,
  synthesizeAdminCommandOverview,
} from './admin-governance.engine.js';
import type {
  AdminCommandOverview,
  CreateIncidentBody,
  FlagRolloutRuleRow,
  GovernanceAuditEventRow,
  GovernancePolicyRow,
  OperationalIncidentRow,
  TenantQuotaRow,
  UpdateIncidentBody,
  UpdateTenantQuotaBody,
  UpsertPolicyBody,
  UpsertRolloutRuleBody,
} from './admin-governance.types.js';

export class AdminGovernanceService {
  constructor(private readonly db: DatabaseConnection) {}

  private assertAdmin(principal: AuthPrincipal): void {
    if (principal.role !== 'admin') {
      throw new ValidationError('Admin privileges are required for platform governance operations');
    }
  }

  private recordAudit(
    actorUserId: string,
    actionType: string,
    targetType: string,
    targetId: string,
    beforeObj: unknown,
    afterObj: unknown,
    reason: string
  ): void {
    this.db.run(
      `INSERT INTO admin_governance_audit_events (
        id, actor_user_id, action_type, target_type, target_id, before_json, after_json, reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateSortableId('aud'),
        actorUserId,
        actionType,
        targetType,
        targetId,
        JSON.stringify(beforeObj ?? {}),
        JSON.stringify(afterObj ?? {}),
        sanitizePlainTextField(reason, 300),
        nowIso(),
      ]
    );
  }

  getOverview(principal: AuthPrincipal): AdminCommandOverview {
    this.assertAdmin(principal);

    const userStats = this.db.get<{
      totalUsers: number;
      activeUsers: number;
      suspendedUsers: number;
      mfaEnabledUsers: number;
    }>(
      `SELECT
         COUNT(*) AS totalUsers,
         COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS activeUsers,
         COALESCE(SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END), 0) AS suspendedUsers,
         COALESCE(SUM(CASE WHEN mfa_enabled = 1 THEN 1 ELSE 0 END), 0) AS mfaEnabledUsers
       FROM users`
    );

    const orgStats = this.db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM organizations`);
    const jobStats = this.db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM jobs WHERE status = 'open'`);
    const appStats = this.db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM applications`);

    const roleDistribution = this.db.all<{ role: string; count: number }>(
      `SELECT role, COUNT(*) AS count FROM users GROUP BY role ORDER BY count DESC`
    );

    const policies = this.db.all<GovernancePolicyRow>(
      `SELECT * FROM admin_governance_policies ORDER BY category ASC, policy_key ASC`
    );
    const incidents = this.db.all<OperationalIncidentRow>(
      `SELECT * FROM admin_operational_incidents ORDER BY detected_at DESC`
    );
    const quotas = this.db.all<TenantQuotaRow>(`SELECT * FROM admin_tenant_quotas`);

    return synthesizeAdminCommandOverview({
      totalUsers: userStats?.totalUsers ?? 0,
      activeUsers: userStats?.activeUsers ?? 0,
      suspendedUsers: userStats?.suspendedUsers ?? 0,
      mfaEnabledUsers: userStats?.mfaEnabledUsers ?? 0,
      totalOrganizations: orgStats?.cnt ?? 0,
      openJobsCount: jobStats?.cnt ?? 0,
      totalApplicationsCount: appStats?.cnt ?? 0,
      roleDistribution,
      policies,
      incidents,
      quotas,
    });
  }

  listPolicies(principal: AuthPrincipal) {
    this.assertAdmin(principal);
    const rows = this.db.all<GovernancePolicyRow>(
      `SELECT * FROM admin_governance_policies ORDER BY category ASC, policy_key ASC`
    );
    return rows.map((r) => ({
      ...r,
      config: safeJsonObject(r.config_json),
    }));
  }

  upsertPolicy(principal: AuthPrincipal, body: UpsertPolicyBody) {
    this.assertAdmin(principal);
    const now = nowIso();
    const existing = this.db.get<GovernancePolicyRow>(
      `SELECT * FROM admin_governance_policies WHERE policy_key = ?`,
      [body.policyKey]
    );

    this.db.withTransaction((conn) => {
      if (existing) {
        conn.run(
          `UPDATE admin_governance_policies
           SET category = ?, display_name = ?, description = ?, config_json = ?,
               enforcement_mode = ?, version = version + 1, updated_by_user_id = ?, updated_at = ?
           WHERE policy_key = ?`,
          [
            body.category,
            sanitizePlainTextField(body.displayName, 120),
            sanitizePlainTextField(body.description, 400),
            JSON.stringify(body.config),
            body.enforcementMode,
            principal.userId,
            now,
            body.policyKey,
          ]
        );
      } else {
        conn.run(
          `INSERT INTO admin_governance_policies (
            id, policy_key, category, display_name, description, config_json,
            enforcement_mode, version, updated_by_user_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
          [
            generateSortableId('flg'),
            sanitizePlainTextField(body.policyKey, 64),
            body.category,
            sanitizePlainTextField(body.displayName, 120),
            sanitizePlainTextField(body.description, 400),
            JSON.stringify(body.config),
            body.enforcementMode,
            principal.userId,
            now,
            now,
          ]
        );
      }

      const after = conn.get<GovernancePolicyRow>(
        `SELECT * FROM admin_governance_policies WHERE policy_key = ?`,
        [body.policyKey]
      );
      this.recordAudit(
        principal.userId,
        existing ? 'policy.updated' : 'policy.created',
        'governance_policy',
        body.policyKey,
        existing ?? {},
        after ?? {},
        body.reason
      );
    });

    const saved = this.db.get<GovernancePolicyRow>(
      `SELECT * FROM admin_governance_policies WHERE policy_key = ?`,
      [body.policyKey]
    );
    if (!saved) throw new NotFoundError('GovernancePolicy', body.policyKey);
    return { ...saved, config: safeJsonObject(saved.config_json) };
  }

  listTenantQuotas(principal: AuthPrincipal): Array<{
    organizationId: string;
    organizationName: string;
    organizationType: string;
    planTier: string;
    maxSeats: number;
    currentSeats: number;
    seatUtilizationPct: number;
    maxActiveJobs: number;
    currentActiveJobs: number;
    jobsUtilizationPct: number;
    storageQuotaMb: number;
    currentStorageMb: number;
    isSuspended: boolean;
  }> {
    this.assertAdmin(principal);
    const rows = this.db.all<{
      organization_id: string;
      organization_name: string;
      organization_type: string;
      plan_tier: string | null;
      max_seats: number | null;
      current_seats: number | null;
      seat_utilization_pct: number | null;
      max_active_jobs: number | null;
      current_active_jobs: number | null;
      jobs_utilization_pct: number | null;
      storage_quota_mb: number | null;
      current_storage_mb: number | null;
      is_suspended: number | null;
    }>(`SELECT * FROM v_admin_tenant_utilization ORDER BY organization_name ASC`);

    return rows.map((r) => ({
      organizationId: r.organization_id,
      organizationName: r.organization_name,
      organizationType: r.organization_type,
      planTier: r.plan_tier ?? 'standard',
      maxSeats: r.max_seats ?? 25,
      currentSeats: r.current_seats ?? 0,
      seatUtilizationPct: r.seat_utilization_pct ?? 0,
      maxActiveJobs: r.max_active_jobs ?? 100,
      currentActiveJobs: r.current_active_jobs ?? 0,
      jobsUtilizationPct: r.jobs_utilization_pct ?? 0,
      storageQuotaMb: r.storage_quota_mb ?? 5120,
      currentStorageMb: r.current_storage_mb ?? 0,
      isSuspended: r.is_suspended === 1,
    }));
  }

  updateTenantQuota(
    principal: AuthPrincipal,
    organizationId: string,
    body: UpdateTenantQuotaBody
  ): TenantQuotaRow {
    this.assertAdmin(principal);
    const org = this.db.get<{ id: string }>(`SELECT id FROM organizations WHERE id = ?`, [
      organizationId,
    ]);
    if (!org) throw new NotFoundError('Organization', organizationId);

    const before = this.db.get<TenantQuotaRow>(
      `SELECT * FROM admin_tenant_quotas WHERE organization_id = ?`,
      [organizationId]
    );

    const seatsCount =
      this.db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM users WHERE organization_id = ?`, [
        organizationId,
      ])?.cnt ?? 0;
    const jobsCount =
      this.db.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM jobs WHERE organization_id = ? AND status = 'open'`,
        [organizationId]
      )?.cnt ?? 0;

    const now = nowIso();
    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO admin_tenant_quotas (
          organization_id, plan_tier, max_seats, max_active_jobs, max_monthly_reports,
          max_api_rpm, storage_quota_mb, current_seats, current_active_jobs,
          current_storage_mb, is_suspended, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(organization_id) DO UPDATE SET
          plan_tier = excluded.plan_tier,
          max_seats = excluded.max_seats,
          max_active_jobs = excluded.max_active_jobs,
          max_monthly_reports = excluded.max_monthly_reports,
          max_api_rpm = excluded.max_api_rpm,
          storage_quota_mb = excluded.storage_quota_mb,
          current_seats = excluded.current_seats,
          current_active_jobs = excluded.current_active_jobs,
          is_suspended = excluded.is_suspended,
          updated_at = excluded.updated_at`,
        [
          organizationId,
          body.planTier,
          body.maxSeats,
          body.maxActiveJobs,
          body.maxMonthlyReports,
          body.maxApiRpm,
          body.storageQuotaMb,
          seatsCount,
          jobsCount,
          before?.current_storage_mb ?? 0,
          body.isSuspended ? 1 : 0,
          now,
        ]
      );
      const after = conn.get<TenantQuotaRow>(
        `SELECT * FROM admin_tenant_quotas WHERE organization_id = ?`,
        [organizationId]
      );
      this.recordAudit(
        principal.userId,
        'tenant_quota.updated',
        'organization_quota',
        organizationId,
        before ?? {},
        after ?? {},
        body.reason
      );
    });

    const updated = this.db.get<TenantQuotaRow>(
      `SELECT * FROM admin_tenant_quotas WHERE organization_id = ?`,
      [organizationId]
    );
    if (!updated) throw new NotFoundError('TenantQuota', organizationId);
    return updated;
  }

  listIncidents(principal: AuthPrincipal): OperationalIncidentRow[] {
    this.assertAdmin(principal);
    return this.db.all<OperationalIncidentRow>(
      `SELECT * FROM admin_operational_incidents ORDER BY detected_at DESC`
    );
  }

  createIncident(principal: AuthPrincipal, body: CreateIncidentBody): OperationalIncidentRow {
    this.assertAdmin(principal);
    const id = generateSortableId('evt');
    const now = nowIso();
    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO admin_operational_incidents (
          id, title, component, severity, status, summary, impacted_tenants,
          assigned_to_user_id, detected_at, mitigated_at, resolved_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, NULL, NULL, ?, ?)`,
        [
          id,
          sanitizePlainTextField(body.title, 160),
          body.component,
          body.severity,
          sanitizePlainTextField(body.summary, 1500),
          body.impactedTenants,
          principal.userId,
          now,
          now,
          now,
        ]
      );
      this.recordAudit(
        principal.userId,
        'incident.opened',
        'operational_incident',
        id,
        {},
        body,
        `Opened ${body.severity} incident on ${body.component}`
      );
    });
    const row = this.db.get<OperationalIncidentRow>(
      `SELECT * FROM admin_operational_incidents WHERE id = ?`,
      [id]
    );
    if (!row) throw new NotFoundError('OperationalIncident', id);
    return row;
  }

  updateIncident(
    principal: AuthPrincipal,
    incidentId: string,
    patch: UpdateIncidentBody
  ): OperationalIncidentRow {
    this.assertAdmin(principal);
    const existing = this.db.get<OperationalIncidentRow>(
      `SELECT * FROM admin_operational_incidents WHERE id = ?`,
      [incidentId]
    );
    if (!existing) throw new NotFoundError('OperationalIncident', incidentId);

    const now = nowIso();
    const nextStatus = patch.status ?? existing.status;
    const mitigatedAt =
      nextStatus === 'mitigated' && !existing.mitigated_at ? now : existing.mitigated_at;
    const resolvedAt =
      nextStatus === 'resolved' && !existing.resolved_at ? now : existing.resolved_at;

    this.db.withTransaction((conn) => {
      conn.run(
        `UPDATE admin_operational_incidents
         SET status = ?, severity = ?, summary = ?, impacted_tenants = ?,
             mitigated_at = ?, resolved_at = ?, updated_at = ?
         WHERE id = ?`,
        [
          nextStatus,
          patch.severity ?? existing.severity,
          patch.summary !== undefined
            ? sanitizePlainTextField(patch.summary, 1500)
            : existing.summary,
          patch.impactedTenants ?? existing.impacted_tenants,
          mitigatedAt,
          resolvedAt,
          now,
          incidentId,
        ]
      );
      const after = conn.get<OperationalIncidentRow>(
        `SELECT * FROM admin_operational_incidents WHERE id = ?`,
        [incidentId]
      );
      this.recordAudit(
        principal.userId,
        'incident.updated',
        'operational_incident',
        incidentId,
        existing,
        after ?? {},
        patch.reason
      );
    });

    const updated = this.db.get<OperationalIncidentRow>(
      `SELECT * FROM admin_operational_incidents WHERE id = ?`,
      [incidentId]
    );
    if (!updated) throw new NotFoundError('OperationalIncident', incidentId);
    return updated;
  }

  listFlagRollouts(principal: AuthPrincipal) {
    this.assertAdmin(principal);
    const rows = this.db.all<FlagRolloutRuleRow>(
      `SELECT * FROM admin_flag_rollout_rules ORDER BY flag_key ASC`
    );
    return rows.map((r) => ({
      ...r,
      targetRoles: safeJsonStringArray(r.target_roles_json),
      targetOrgIds: safeJsonStringArray(r.target_org_ids_json),
      killSwitchActive: r.kill_switch_active === 1,
    }));
  }

  upsertFlagRollout(principal: AuthPrincipal, body: UpsertRolloutRuleBody) {
    this.assertAdmin(principal);
    const now = nowIso();
    const existing = this.db.get<FlagRolloutRuleRow>(
      `SELECT * FROM admin_flag_rollout_rules WHERE flag_key = ?`,
      [body.flagKey]
    );

    this.db.withTransaction((conn) => {
      if (existing) {
        conn.run(
          `UPDATE admin_flag_rollout_rules
           SET description = ?, rollout_percentage = ?, target_roles_json = ?,
               target_org_ids_json = ?, kill_switch_active = ?, updated_by_user_id = ?, updated_at = ?
           WHERE flag_key = ?`,
          [
            sanitizePlainTextField(body.description, 300),
            body.rolloutPercentage,
            JSON.stringify(body.targetRoles),
            JSON.stringify(body.targetOrgIds),
            body.killSwitchActive ? 1 : 0,
            principal.userId,
            now,
            body.flagKey,
          ]
        );
      } else {
        conn.run(
          `INSERT INTO admin_flag_rollout_rules (
            id, flag_key, description, rollout_percentage, target_roles_json,
            target_org_ids_json, kill_switch_active, updated_by_user_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateSortableId('flg'),
            sanitizePlainTextField(body.flagKey, 80),
            sanitizePlainTextField(body.description, 300),
            body.rolloutPercentage,
            JSON.stringify(body.targetRoles),
            JSON.stringify(body.targetOrgIds),
            body.killSwitchActive ? 1 : 0,
            principal.userId,
            now,
            now,
          ]
        );
      }

      const after = conn.get<FlagRolloutRuleRow>(
        `SELECT * FROM admin_flag_rollout_rules WHERE flag_key = ?`,
        [body.flagKey]
      );
      this.recordAudit(
        principal.userId,
        'feature_flag_rollout.updated',
        'flag_rollout_rule',
        body.flagKey,
        existing ?? {},
        after ?? {},
        body.reason
      );
    });

    const saved = this.db.get<FlagRolloutRuleRow>(
      `SELECT * FROM admin_flag_rollout_rules WHERE flag_key = ?`,
      [body.flagKey]
    );
    if (!saved) throw new NotFoundError('FlagRolloutRule', body.flagKey);
    return {
      ...saved,
      targetRoles: safeJsonStringArray(saved.target_roles_json),
      targetOrgIds: safeJsonStringArray(saved.target_org_ids_json),
      killSwitchActive: saved.kill_switch_active === 1,
    };
  }

  evaluateFlag(principal: AuthPrincipal, flagKey: string) {
    const rule = this.db.get<FlagRolloutRuleRow>(
      `SELECT * FROM admin_flag_rollout_rules WHERE flag_key = ?`,
      [flagKey]
    );
    if (!rule) {
      return { flagKey, enabled: false, reason: 'rule_not_defined', rolloutPercentage: 0 };
    }
    return evaluateRolloutForPrincipal(
      rule,
      principal.userId,
      principal.role,
      principal.organizationId
    );
  }

  listAuditEvents(
    principal: AuthPrincipal,
    query: { page: number; pageSize: number; targetType?: string }
  ): { items: GovernanceAuditEventRow[]; pagination: PaginationMeta } {
    this.assertAdmin(principal);
    const conditions: string[] = [];
    const params: SqlParam[] = [];
    if (query.targetType) {
      conditions.push('target_type = ?');
      params.push(query.targetType);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = this.db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM admin_governance_audit_events ${whereSql}`,
      params
    );
    const pagination = buildPaginationMeta(query.page, query.pageSize, countRow?.total ?? 0);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const items = this.db.all<GovernanceAuditEventRow>(
      `SELECT * FROM admin_governance_audit_events ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );
    return { items, pagination };
  }

  getComplianceScorecard(principal: AuthPrincipal) {
    this.assertAdmin(principal);
    const policies = this.db.all<GovernancePolicyRow>(`SELECT * FROM admin_governance_policies`);
    return evaluatePlatformComplianceScorecard(policies);
  }

  getIncidentSlaReport(principal: AuthPrincipal) {
    this.assertAdmin(principal);
    const incidents = this.db.all<OperationalIncidentRow>(
      `SELECT * FROM admin_operational_incidents ORDER BY detected_at DESC`
    );
    return computeIncidentSlaMetrics(incidents);
  }

  getTenantQuotaRiskReport(principal: AuthPrincipal) {
    this.assertAdmin(principal);
    const quotas = this.db.all<TenantQuotaRow>(`SELECT * FROM admin_tenant_quotas`);
    return projectTenantQuotaRisks(quotas);
  }

  exportGovernancePacket(principal: AuthPrincipal, format: 'json' | 'csv') {
    this.assertAdmin(principal);
    const overview = this.getOverview(principal);
    const compliance = this.getComplianceScorecard(principal);
    const sla = this.getIncidentSlaReport(principal);
    const dateSlug = nowIso().slice(0, 10);

    if (format === 'json') {
      return {
        mimeType: 'application/json',
        filename: `admin-governance-packet-${dateSlug}.json`,
        content: JSON.stringify({ exportedAt: nowIso(), overview, compliance, sla }, null, 2),
      };
    }

    const header = 'controlId,framework,title,requiredPolicyKey,enforcementMode,status';
    const lines = compliance.controls.map((c) =>
      [
        c.controlId,
        c.framework,
        `"${c.title.replaceAll('"', '""')}"`,
        c.requiredPolicyKey,
        c.enforcementMode,
        c.status,
      ].join(',')
    );
    return {
      mimeType: 'text/csv',
      filename: `admin-compliance-controls-${dateSlug}.csv`,
      content: [header, ...lines].join('\n'),
    };
  }
}
