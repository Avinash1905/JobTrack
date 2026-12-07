import { z } from 'zod';

export const PolicyCategoryEnum = z.enum([
  'security',
  'retention',
  'rate_limit',
  'compliance',
  'ai_safety',
]);
export const EnforcementModeEnum = z.enum(['audit_only', 'warn', 'enforce', 'disabled']);
export const IncidentSeverityEnum = z.enum(['sev1', 'sev2', 'sev3', 'sev4']);
export const IncidentStatusEnum = z.enum(['open', 'investigating', 'mitigated', 'resolved']);
export const SystemComponentEnum = z.enum([
  'api_gateway',
  'sqlite_wal',
  'matching_engine',
  'auth_idp',
  'webhook_worker',
  'search_fts5',
]);

export const UpsertPolicyBodySchema = z.object({
  policyKey: z.string().trim().min(2).max(64),
  category: PolicyCategoryEnum,
  displayName: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).default(''),
  config: z.record(z.unknown()).default({}),
  enforcementMode: EnforcementModeEnum.default('enforce'),
  reason: z.string().trim().max(300).default('Governance policy update'),
});
export type UpsertPolicyBody = z.infer<typeof UpsertPolicyBodySchema>;

export const UpdateTenantQuotaBodySchema = z.object({
  planTier: z.enum(['free', 'standard', 'growth', 'enterprise']),
  maxSeats: z.number().int().min(1).max(10000),
  maxActiveJobs: z.number().int().min(1).max(50000),
  maxMonthlyReports: z.number().int().min(1).max(100000),
  maxApiRpm: z.number().int().min(30).max(100000),
  storageQuotaMb: z.number().int().min(100).max(1000000),
  isSuspended: z.boolean().default(false),
  reason: z.string().trim().max(300).default('Quota adjustment'),
});
export type UpdateTenantQuotaBody = z.infer<typeof UpdateTenantQuotaBodySchema>;

export const CreateIncidentBodySchema = z.object({
  title: z.string().trim().min(4).max(160),
  component: SystemComponentEnum,
  severity: IncidentSeverityEnum,
  summary: z.string().trim().max(1500).default(''),
  impactedTenants: z.number().int().min(0).max(100000).default(0),
});
export type CreateIncidentBody = z.infer<typeof CreateIncidentBodySchema>;

export const UpdateIncidentBodySchema = z.object({
  status: IncidentStatusEnum.optional(),
  severity: IncidentSeverityEnum.optional(),
  summary: z.string().trim().max(1500).optional(),
  impactedTenants: z.number().int().min(0).max(100000).optional(),
  reason: z.string().trim().max(300).default('Incident update'),
});
export type UpdateIncidentBody = z.infer<typeof UpdateIncidentBodySchema>;

export const UpsertRolloutRuleBodySchema = z.object({
  flagKey: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(''),
  rolloutPercentage: z.number().int().min(0).max(100),
  targetRoles: z.array(z.string().min(2).max(40)).max(10).default([]),
  targetOrgIds: z.array(z.string().min(4).max(64)).max(50).default([]),
  killSwitchActive: z.boolean().default(false),
  reason: z.string().trim().max(300).default('Rollout rule updated'),
});
export type UpsertRolloutRuleBody = z.infer<typeof UpsertRolloutRuleBodySchema>;

export const ListAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  targetType: z.string().optional(),
});

export const OrgIdParamSchema = z.object({ organizationId: z.string().min(4).max(64) });
export const IncidentIdParamSchema = z.object({ incidentId: z.string().min(4).max(64) });
export const FlagKeyParamSchema = z.object({ flagKey: z.string().min(2).max(80) });

export interface GovernancePolicyRow {
  id: string;
  policy_key: string;
  category: z.infer<typeof PolicyCategoryEnum>;
  display_name: string;
  description: string;
  config_json: string;
  enforcement_mode: z.infer<typeof EnforcementModeEnum>;
  version: number;
  updated_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TenantQuotaRow {
  organization_id: string;
  plan_tier: 'free' | 'standard' | 'growth' | 'enterprise';
  max_seats: number;
  max_active_jobs: number;
  max_monthly_reports: number;
  max_api_rpm: number;
  storage_quota_mb: number;
  current_seats: number;
  current_active_jobs: number;
  current_storage_mb: number;
  is_suspended: number;
  updated_at: string;
}

export interface OperationalIncidentRow {
  id: string;
  title: string;
  component: z.infer<typeof SystemComponentEnum>;
  severity: z.infer<typeof IncidentSeverityEnum>;
  status: z.infer<typeof IncidentStatusEnum>;
  summary: string;
  impacted_tenants: number;
  assigned_to_user_id: string | null;
  detected_at: string;
  mitigated_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FlagRolloutRuleRow {
  id: string;
  flag_key: string;
  description: string;
  rollout_percentage: number;
  target_roles_json: string;
  target_org_ids_json: string;
  kill_switch_active: number;
  updated_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface GovernanceAuditEventRow {
  id: string;
  actor_user_id: string;
  action_type: string;
  target_type: string;
  target_id: string;
  before_json: string;
  after_json: string;
  reason: string;
  created_at: string;
}

export interface AdminCommandOverview {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  mfaEnabledUsers: number;
  mfaAdoptionPct: number;
  totalOrganizations: number;
  openJobsCount: number;
  totalApplicationsCount: number;
  enforcedPoliciesCount: number;
  totalPoliciesCount: number;
  openIncidentsCount: number;
  openSev1Count: number;
  overQuotaTenantsCount: number;
  postureScore: number;
  postureGrade: 'A' | 'B' | 'C' | 'D';
  postureAlerts: string[];
  roleDistribution: Array<{ role: string; count: number }>;
  componentHealth: Array<{
    component: string;
    status: 'operational' | 'degraded' | 'outage';
    openIncidents: number;
  }>;
}
