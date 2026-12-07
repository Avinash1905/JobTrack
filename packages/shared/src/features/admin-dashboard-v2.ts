import { z } from 'zod';

export const POLICY_CATEGORIES = [
  'security',
  'retention',
  'rate_limit',
  'compliance',
  'ai_safety',
] as const;
export type PolicyCategory = (typeof POLICY_CATEGORIES)[number];

export const ENFORCEMENT_MODES = ['audit_only', 'warn', 'enforce', 'disabled'] as const;
export type EnforcementMode = (typeof ENFORCEMENT_MODES)[number];

export const INCIDENT_SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const SYSTEM_COMPONENTS = [
  'api_gateway',
  'sqlite_wal',
  'matching_engine',
  'auth_idp',
  'webhook_worker',
  'search_fts5',
] as const;
export type SystemComponent = (typeof SYSTEM_COMPONENTS)[number];

export const UpsertGovernancePolicySchema = z.object({
  policyKey: z.string().trim().min(2).max(64),
  category: z.enum(POLICY_CATEGORIES),
  displayName: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).default(''),
  config: z.record(z.unknown()).default({}),
  enforcementMode: z.enum(ENFORCEMENT_MODES).default('enforce'),
  reason: z.string().trim().max(300).default('Policy update'),
});
export type UpsertGovernancePolicyInput = z.infer<typeof UpsertGovernancePolicySchema>;

export const CreateIncidentSchema = z.object({
  title: z.string().trim().min(4).max(160),
  component: z.enum(SYSTEM_COMPONENTS),
  severity: z.enum(INCIDENT_SEVERITIES),
  summary: z.string().trim().max(1500).default(''),
  impactedTenants: z.number().int().min(0).max(100_000).default(0),
});
export type CreateIncidentInput = z.infer<typeof CreateIncidentSchema>;

export interface GovernancePolicyBaseline {
  policyKey: string;
  category: PolicyCategory;
  displayName: string;
  description: string;
  recommendedMode: EnforcementMode;
  defaultConfig: Record<string, unknown>;
}

export const GOVERNANCE_POLICY_BASELINES: readonly GovernancePolicyBaseline[] = [
  {
    policyKey: 'auth.mfa_for_privileged_roles',
    category: 'security',
    displayName: 'Require MFA for Admin & Placement Officers',
    description: 'Enforces hardware or TOTP second factor for elevated organizational roles.',
    recommendedMode: 'enforce',
    defaultConfig: { roles: ['admin', 'placement_officer'], gracePeriodHours: 24 },
  },
  {
    policyKey: 'auth.session_idle_timeout',
    category: 'security',
    displayName: 'Session Idle Expiration Cap',
    description: 'Revokes inactive web and API dashboard sessions after configured idle minutes.',
    recommendedMode: 'enforce',
    defaultConfig: { idleTimeoutMinutes: 480, absoluteMaxHours: 168 },
  },
  {
    policyKey: 'privacy.gdpr_export_sla',
    category: 'compliance',
    displayName: 'GDPR Data Export & Erasure SLA',
    description: 'Guarantees automated user archive assembly and erasure verification within 72 hours.',
    recommendedMode: 'enforce',
    defaultConfig: { maxFulfillmentHours: 72, requireAuditTrail: true },
  },
  {
    policyKey: 'api.burst_rate_limiter',
    category: 'rate_limit',
    displayName: 'Global API Burst Protection',
    description: 'Applies token-bucket throttling per API key and IP subnet.',
    recommendedMode: 'enforce',
    defaultConfig: { requestsPerMinute: 600, burstMultiplier: 1.5 },
  },
  {
    policyKey: 'data.audit_log_retention',
    category: 'retention',
    displayName: 'Immutable Audit Trail Retention',
    description: 'Retains administrative and security audit entries for compliance inspection.',
    recommendedMode: 'enforce',
    defaultConfig: { retentionDays: 365, archiveColdStorage: true },
  },
  {
    policyKey: 'ai.bias_guardrails',
    category: 'ai_safety',
    displayName: 'Protected Attribute Exclusion in Matching',
    description: 'Prevents demographic or age proxies from influencing candidate ranking weights.',
    recommendedMode: 'enforce',
    defaultConfig: { stripProtectedTokens: true, logScoreExplanations: true },
  },
];

export const PLAN_QUOTA_DEFAULTS: Record<
  'free' | 'standard' | 'growth' | 'enterprise',
  { maxSeats: number; maxActiveJobs: number; maxMonthlyReports: number; maxApiRpm: number; storageQuotaMb: number }
> = {
  free: { maxSeats: 5, maxActiveJobs: 20, maxMonthlyReports: 50, maxApiRpm: 120, storageQuotaMb: 512 },
  standard: { maxSeats: 25, maxActiveJobs: 100, maxMonthlyReports: 500, maxApiRpm: 600, storageQuotaMb: 5120 },
  growth: { maxSeats: 100, maxActiveJobs: 500, maxMonthlyReports: 2500, maxApiRpm: 2000, storageQuotaMb: 25600 },
  enterprise: { maxSeats: 1000, maxActiveJobs: 5000, maxMonthlyReports: 25000, maxApiRpm: 10000, storageQuotaMb: 204800 },
};

export function evaluateFlagRollout(params: {
  flagKey: string;
  rolloutPercentage: number;
  killSwitchActive: boolean;
  targetRoles: readonly string[];
  targetOrgIds: readonly string[];
  principalUserId: string;
  principalRole: string;
  principalOrgId?: string | null;
}): { enabled: boolean; reason: string } {
  if (params.killSwitchActive) {
    return { enabled: false, reason: 'kill_switch_active' };
  }
  if (params.targetOrgIds.length > 0 && params.principalOrgId && params.targetOrgIds.includes(params.principalOrgId)) {
    return { enabled: true, reason: 'targeted_organization' };
  }
  if (params.targetRoles.length > 0 && params.targetRoles.includes(params.principalRole)) {
    return { enabled: true, reason: 'targeted_role' };
  }
  if (params.rolloutPercentage >= 100) {
    return { enabled: true, reason: 'full_rollout' };
  }
  if (params.rolloutPercentage <= 0) {
    return { enabled: false, reason: 'zero_percent_rollout' };
  }

  let hash = 2166136261;
  const seed = `${params.flagKey}:${params.principalUserId}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = (hash >>> 0) % 100;
  return {
    enabled: bucket < params.rolloutPercentage,
    reason: bucket < params.rolloutPercentage ? 'percentage_bucket_included' : 'percentage_bucket_excluded',
  };
}

export function computePlatformPostureScore(params: {
  enforcedPolicyCount: number;
  totalPolicyCount: number;
  openSev1Count: number;
  openSev2Count: number;
  mfaAdoptionPct: number;
  overQuotaTenants: number;
}): {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  alerts: string[];
} {
  let score = 100;
  const alerts: string[] = [];

  score -= params.openSev1Count * 22;
  score -= params.openSev2Count * 10;
  if (params.openSev1Count > 0) alerts.push(`${params.openSev1Count} active SEV-1 incident(s) require immediate triage.`);

  const policyRatio = params.totalPolicyCount > 0 ? params.enforcedPolicyCount / params.totalPolicyCount : 1;
  if (policyRatio < 0.8) {
    score -= Math.round((0.8 - policyRatio) * 35);
    alerts.push('Less than 80% of governance policies are in active enforcement mode.');
  }
  if (params.mfaAdoptionPct < 75) {
    score -= Math.round((75 - params.mfaAdoptionPct) * 0.25);
    alerts.push(`MFA adoption (${params.mfaAdoptionPct}%) is below the 75% security baseline.`);
  }
  if (params.overQuotaTenants > 0) {
    score -= Math.min(15, params.overQuotaTenants * 4);
    alerts.push(`${params.overQuotaTenants} organization(s) exceeded seat or job quota thresholds.`);
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const grade = clamped >= 90 ? 'A' : clamped >= 75 ? 'B' : clamped >= 60 ? 'C' : 'D';
  return { score: clamped, grade, alerts };
}

export interface ComplianceControlDefinition {
  controlId: string;
  framework: 'SOC2' | 'GDPR' | 'ISO27001';
  title: string;
  requiredPolicyKey: string;
  severityWeight: number;
  ownerTeam: string;
}

export const PLATFORM_COMPLIANCE_CONTROLS: readonly ComplianceControlDefinition[] = [
  {
    controlId: 'CC6.1',
    framework: 'SOC2',
    title: 'Privileged Access Multi-Factor Enforcement',
    requiredPolicyKey: 'auth.mfa_for_privileged_roles',
    severityWeight: 25,
    ownerTeam: 'Identity & Security',
  },
  {
    controlId: 'CC6.6',
    framework: 'SOC2',
    title: 'Session Idle Timeout & Token Revocation',
    requiredPolicyKey: 'auth.session_idle_timeout',
    severityWeight: 20,
    ownerTeam: 'Platform Auth',
  },
  {
    controlId: 'ART-17',
    framework: 'GDPR',
    title: 'Subject Data Portability & Erasure 72h SLA',
    requiredPolicyKey: 'privacy.gdpr_export_sla',
    severityWeight: 25,
    ownerTeam: 'Privacy Engineering',
  },
  {
    controlId: 'A.12.4',
    framework: 'ISO27001',
    title: 'Immutable Administrative Audit Trail Retention',
    requiredPolicyKey: 'data.audit_log_retention',
    severityWeight: 15,
    ownerTeam: 'Compliance Ops',
  },
  {
    controlId: 'AI-02',
    framework: 'SOC2',
    title: 'Automated Matching Fairness & Protected Token Guardrails',
    requiredPolicyKey: 'ai.bias_guardrails',
    severityWeight: 15,
    ownerTeam: 'Matching Systems',
  },
];

export interface SloTargetSpec {
  component: SystemComponent;
  availabilityTargetPct: number;
  p95LatencyBudgetMs: number;
  maxSev1MttrMinutes: number;
}

export const PLATFORM_SLO_TARGETS: readonly SloTargetSpec[] = [
  { component: 'api_gateway', availabilityTargetPct: 99.95, p95LatencyBudgetMs: 120, maxSev1MttrMinutes: 15 },
  { component: 'sqlite_wal', availabilityTargetPct: 99.99, p95LatencyBudgetMs: 25, maxSev1MttrMinutes: 10 },
  { component: 'matching_engine', availabilityTargetPct: 99.9, p95LatencyBudgetMs: 250, maxSev1MttrMinutes: 30 },
  { component: 'auth_idp', availabilityTargetPct: 99.99, p95LatencyBudgetMs: 80, maxSev1MttrMinutes: 10 },
  { component: 'webhook_worker', availabilityTargetPct: 99.5, p95LatencyBudgetMs: 800, maxSev1MttrMinutes: 60 },
  { component: 'search_fts5', availabilityTargetPct: 99.9, p95LatencyBudgetMs: 90, maxSev1MttrMinutes: 20 },
];

export function evaluateTenantQuotaHealth(quota: {
  maxSeats: number;
  currentSeats: number;
  maxActiveJobs: number;
  currentActiveJobs: number;
  storageQuotaMb: number;
  currentStorageMb: number;
  isSuspended: boolean;
}): {
  status: 'healthy' | 'approaching_limit' | 'exceeded' | 'suspended';
  seatPct: number;
  jobsPct: number;
  storagePct: number;
} {
  if (quota.isSuspended) {
    return { status: 'suspended', seatPct: 0, jobsPct: 0, storagePct: 0 };
  }
  const seatPct = Math.round((quota.currentSeats / Math.max(1, quota.maxSeats)) * 100);
  const jobsPct = Math.round((quota.currentActiveJobs / Math.max(1, quota.maxActiveJobs)) * 100);
  const storagePct = Math.round((quota.currentStorageMb / Math.max(1, quota.storageQuotaMb)) * 100);
  const peak = Math.max(seatPct, jobsPct, storagePct);

  const status = peak > 100 ? 'exceeded' : peak >= 80 ? 'approaching_limit' : 'healthy';
  return { status, seatPct, jobsPct, storagePct };
}
