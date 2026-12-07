import type {
  AdminCommandOverview,
  FlagRolloutRuleRow,
  GovernancePolicyRow,
  OperationalIncidentRow,
  TenantQuotaRow,
} from './admin-governance.types.js';

const ALL_COMPONENTS = [
  'api_gateway',
  'sqlite_wal',
  'matching_engine',
  'auth_idp',
  'webhook_worker',
  'search_fts5',
] as const;

export function safeJsonObject(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function safeJsonStringArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s): s is string => typeof s === 'string');
  } catch {
    return [];
  }
}

export function evaluateRolloutForPrincipal(
  rule: FlagRolloutRuleRow,
  principalUserId: string,
  principalRole: string,
  principalOrgId?: string | null
): { flagKey: string; enabled: boolean; reason: string; rolloutPercentage: number } {
  if (rule.kill_switch_active === 1) {
    return {
      flagKey: rule.flag_key,
      enabled: false,
      reason: 'kill_switch_active',
      rolloutPercentage: rule.rollout_percentage,
    };
  }

  const targetRoles = safeJsonStringArray(rule.target_roles_json);
  const targetOrgs = safeJsonStringArray(rule.target_org_ids_json);

  if (principalOrgId && targetOrgs.includes(principalOrgId)) {
    return {
      flagKey: rule.flag_key,
      enabled: true,
      reason: 'targeted_organization',
      rolloutPercentage: rule.rollout_percentage,
    };
  }
  if (targetRoles.includes(principalRole)) {
    return {
      flagKey: rule.flag_key,
      enabled: true,
      reason: 'targeted_role',
      rolloutPercentage: rule.rollout_percentage,
    };
  }
  if (rule.rollout_percentage >= 100) {
    return {
      flagKey: rule.flag_key,
      enabled: true,
      reason: 'full_rollout',
      rolloutPercentage: rule.rollout_percentage,
    };
  }
  if (rule.rollout_percentage <= 0) {
    return {
      flagKey: rule.flag_key,
      enabled: false,
      reason: 'zero_percent_rollout',
      rolloutPercentage: rule.rollout_percentage,
    };
  }

  let hash = 2166136261;
  const seed = `${rule.flag_key}:${principalUserId}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = (hash >>> 0) % 100;
  const included = bucket < rule.rollout_percentage;

  return {
    flagKey: rule.flag_key,
    enabled: included,
    reason: included ? 'percentage_bucket_included' : 'percentage_bucket_excluded',
    rolloutPercentage: rule.rollout_percentage,
  };
}

export function synthesizeAdminCommandOverview(params: {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  mfaEnabledUsers: number;
  totalOrganizations: number;
  openJobsCount: number;
  totalApplicationsCount: number;
  roleDistribution: Array<{ role: string; count: number }>;
  policies: readonly GovernancePolicyRow[];
  incidents: readonly OperationalIncidentRow[];
  quotas: readonly TenantQuotaRow[];
}): AdminCommandOverview {
  const mfaAdoptionPct =
    params.totalUsers > 0
      ? Math.round((params.mfaEnabledUsers / params.totalUsers) * 1000) / 10
      : 100;

  const enforcedPoliciesCount = params.policies.filter(
    (p) => p.enforcement_mode === 'enforce'
  ).length;
  const totalPoliciesCount = params.policies.length;

  const activeIncidents = params.incidents.filter(
    (i) => i.status === 'open' || i.status === 'investigating'
  );
  const openSev1Count = activeIncidents.filter((i) => i.severity === 'sev1').length;
  const openSev2Count = activeIncidents.filter((i) => i.severity === 'sev2').length;

  const overQuotaTenantsCount = params.quotas.filter(
    (q) =>
      q.current_seats > q.max_seats ||
      q.current_active_jobs > q.max_active_jobs ||
      q.current_storage_mb > q.storage_quota_mb
  ).length;

  let postureScore = 100;
  const postureAlerts: string[] = [];

  postureScore -= openSev1Count * 22;
  postureScore -= openSev2Count * 10;
  if (openSev1Count > 0) {
    postureAlerts.push(`${openSev1Count} active SEV-1 incident(s) require immediate mitigation.`);
  }
  if (openSev2Count > 0) {
    postureAlerts.push(`${openSev2Count} SEV-2 incident(s) currently under investigation.`);
  }

  if (totalPoliciesCount > 0) {
    const ratio = enforcedPoliciesCount / totalPoliciesCount;
    if (ratio < 0.8) {
      postureScore -= Math.round((0.8 - ratio) * 35);
      postureAlerts.push(
        `Only ${enforcedPoliciesCount}/${totalPoliciesCount} governance policies are actively enforcing.`
      );
    }
  }

  if (params.totalUsers > 0 && mfaAdoptionPct < 75) {
    postureScore -= Math.round((75 - mfaAdoptionPct) * 0.25);
    postureAlerts.push(`Platform MFA adoption (${mfaAdoptionPct}%) is below the 75% security baseline.`);
  }

  if (overQuotaTenantsCount > 0) {
    postureScore -= Math.min(15, overQuotaTenantsCount * 4);
    postureAlerts.push(`${overQuotaTenantsCount} tenant(s) exceeded provisioned resource quotas.`);
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(postureScore)));
  const postureGrade: AdminCommandOverview['postureGrade'] =
    clampedScore >= 90 ? 'A' : clampedScore >= 75 ? 'B' : clampedScore >= 60 ? 'C' : 'D';

  const componentHealth = ALL_COMPONENTS.map((component) => {
    const compIncidents = activeIncidents.filter((i) => i.component === component);
    const hasSev1 = compIncidents.some((i) => i.severity === 'sev1');
    const status: 'operational' | 'degraded' | 'outage' = hasSev1
      ? 'outage'
      : compIncidents.length > 0
        ? 'degraded'
        : 'operational';
    return {
      component,
      status,
      openIncidents: compIncidents.length,
    };
  });

  return {
    totalUsers: params.totalUsers,
    activeUsers: params.activeUsers,
    suspendedUsers: params.suspendedUsers,
    mfaEnabledUsers: params.mfaEnabledUsers,
    mfaAdoptionPct,
    totalOrganizations: params.totalOrganizations,
    openJobsCount: params.openJobsCount,
    totalApplicationsCount: params.totalApplicationsCount,
    enforcedPoliciesCount,
    totalPoliciesCount,
    openIncidentsCount: activeIncidents.length,
    openSev1Count,
    overQuotaTenantsCount,
    postureScore: clampedScore,
    postureGrade,
    postureAlerts,
    roleDistribution: params.roleDistribution,
    componentHealth,
  };
}

export interface IncidentSlaSummary {
  totalIncidents: number;
  resolvedIncidents: number;
  avgMinutesToMitigate: number;
  avgMinutesToResolve: number;
  bySeverity: Array<{
    severity: string;
    total: number;
    open: number;
    resolved: number;
    avgResolveMinutes: number;
  }>;
}

export function computeIncidentSlaMetrics(
  incidents: readonly OperationalIncidentRow[]
): IncidentSlaSummary {
  const sevMap = new Map<
    string,
    { total: number; open: number; resolved: number; resolveMinsSum: number; resolveSamples: number }
  >();

  let mitigateSum = 0;
  let mitigateCount = 0;
  let resolveSum = 0;
  let resolveCount = 0;

  for (const inc of incidents) {
    const bucket = sevMap.get(inc.severity) ?? {
      total: 0,
      open: 0,
      resolved: 0,
      resolveMinsSum: 0,
      resolveSamples: 0,
    };
    bucket.total += 1;
    if (inc.status === 'open' || inc.status === 'investigating') bucket.open += 1;
    if (inc.status === 'resolved') bucket.resolved += 1;

    const detectedMs = Date.parse(inc.detected_at);
    if (inc.mitigated_at && Number.isFinite(detectedMs)) {
      const mMs = Date.parse(inc.mitigated_at);
      if (Number.isFinite(mMs) && mMs >= detectedMs) {
        mitigateSum += (mMs - detectedMs) / 60_000;
        mitigateCount += 1;
      }
    }
    if (inc.resolved_at && Number.isFinite(detectedMs)) {
      const rMs = Date.parse(inc.resolved_at);
      if (Number.isFinite(rMs) && rMs >= detectedMs) {
        const mins = (rMs - detectedMs) / 60_000;
        resolveSum += mins;
        resolveCount += 1;
        bucket.resolveMinsSum += mins;
        bucket.resolveSamples += 1;
      }
    }
    sevMap.set(inc.severity, bucket);
  }

  const bySeverity = ['sev1', 'sev2', 'sev3', 'sev4'].map((sev) => {
    const b = sevMap.get(sev) ?? {
      total: 0,
      open: 0,
      resolved: 0,
      resolveMinsSum: 0,
      resolveSamples: 0,
    };
    return {
      severity: sev,
      total: b.total,
      open: b.open,
      resolved: b.resolved,
      avgResolveMinutes:
        b.resolveSamples > 0 ? Math.round((b.resolveMinsSum / b.resolveSamples) * 10) / 10 : 0,
    };
  });

  return {
    totalIncidents: incidents.length,
    resolvedIncidents: incidents.filter((i) => i.status === 'resolved').length,
    avgMinutesToMitigate:
      mitigateCount > 0 ? Math.round((mitigateSum / mitigateCount) * 10) / 10 : 0,
    avgMinutesToResolve:
      resolveCount > 0 ? Math.round((resolveSum / resolveCount) * 10) / 10 : 0,
    bySeverity,
  };
}

export interface ComplianceControlStatus {
  controlId: string;
  framework: 'SOC2' | 'GDPR' | 'ISO27001';
  title: string;
  requiredPolicyKey: string;
  enforcementMode: string;
  status: 'compliant' | 'partial' | 'non_compliant';
}

export function evaluatePlatformComplianceScorecard(
  policies: readonly GovernancePolicyRow[]
): {
  complianceScorePct: number;
  compliantCount: number;
  totalControls: number;
  controls: ComplianceControlStatus[];
} {
  const controlDefs: Array<{
    controlId: string;
    framework: 'SOC2' | 'GDPR' | 'ISO27001';
    title: string;
    requiredPolicyKey: string;
  }> = [
    {
      controlId: 'CC6.1',
      framework: 'SOC2',
      title: 'Privileged Access MFA Enforcement',
      requiredPolicyKey: 'auth.mfa_for_privileged_roles',
    },
    {
      controlId: 'CC6.6',
      framework: 'SOC2',
      title: 'Session Idle Expiration Cap',
      requiredPolicyKey: 'auth.session_idle_timeout',
    },
    {
      controlId: 'ART-17',
      framework: 'GDPR',
      title: 'GDPR Export & Erasure 72h SLA',
      requiredPolicyKey: 'privacy.gdpr_export_sla',
    },
    {
      controlId: 'A.12.4',
      framework: 'ISO27001',
      title: 'Immutable Audit Trail Retention',
      requiredPolicyKey: 'data.audit_log_retention',
    },
    {
      controlId: 'AI-02',
      framework: 'SOC2',
      title: 'Automated Matching Fairness Guardrails',
      requiredPolicyKey: 'ai.bias_guardrails',
    },
  ];

  const policyMap = new Map(policies.map((p) => [p.policy_key, p]));
  let scoreAcc = 0;

  const controls: ComplianceControlStatus[] = controlDefs.map((def) => {
    const pol = policyMap.get(def.requiredPolicyKey);
    const mode = pol?.enforcement_mode ?? 'missing';
    const status: ComplianceControlStatus['status'] =
      mode === 'enforce'
        ? 'compliant'
        : mode === 'warn' || mode === 'audit_only'
          ? 'partial'
          : 'non_compliant';
    if (status === 'compliant') scoreAcc += 100;
    else if (status === 'partial') scoreAcc += 50;
    return {
      controlId: def.controlId,
      framework: def.framework,
      title: def.title,
      requiredPolicyKey: def.requiredPolicyKey,
      enforcementMode: mode,
      status,
    };
  });

  return {
    complianceScorePct: Math.round(scoreAcc / controlDefs.length),
    compliantCount: controls.filter((c) => c.status === 'compliant').length,
    totalControls: controls.length,
    controls,
  };
}

export interface TenantRiskProjection {
  organizationId: string;
  planTier: string;
  seatUtilizationPct: number;
  jobsUtilizationPct: number;
  riskLevel: 'critical' | 'elevated' | 'healthy';
  recommendedAction: string;
}

export function projectTenantQuotaRisks(
  quotas: readonly TenantQuotaRow[]
): TenantRiskProjection[] {
  return quotas
    .map((q) => {
      const seatPct = Math.round((q.current_seats / Math.max(1, q.max_seats)) * 1000) / 10;
      const jobsPct = Math.round((q.current_active_jobs / Math.max(1, q.max_active_jobs)) * 1000) / 10;
      const peak = Math.max(seatPct, jobsPct);
      const riskLevel: TenantRiskProjection['riskLevel'] =
        q.is_suspended === 1 || peak > 100
          ? 'critical'
          : peak >= 80
            ? 'elevated'
            : 'healthy';
      const recommendedAction =
        q.is_suspended === 1
          ? 'Tenant currently suspended — verify billing or compliance hold.'
          : peak > 100
            ? 'Quota exceeded — upgrade tier or expand seat allocation.'
            : peak >= 80
              ? 'Approaching capacity — notify organization admin proactively.'
              : 'Within provisioned capacity bounds.';

      return {
        organizationId: q.organization_id,
        planTier: q.plan_tier,
        seatUtilizationPct: seatPct,
        jobsUtilizationPct: jobsPct,
        riskLevel,
        recommendedAction,
      };
    })
    .sort((a, b) => Math.max(b.seatUtilizationPct, b.jobsUtilizationPct) - Math.max(a.seatUtilizationPct, a.jobsUtilizationPct));
}
