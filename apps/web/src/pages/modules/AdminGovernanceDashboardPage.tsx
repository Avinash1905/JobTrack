import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Plus,
  Settings,
  Shield,
  Sliders,
  Users,
  Zap,
} from 'lucide-react';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type EnforcementMode = 'audit_only' | 'warn' | 'enforce' | 'disabled';
type IncidentSeverity = 'sev1' | 'sev2' | 'sev3' | 'sev4';
type IncidentStatus = 'open' | 'investigating' | 'mitigated' | 'resolved';

interface GovernancePolicyItem {
  key: string;
  category: 'security' | 'compliance' | 'rate_limit' | 'retention' | 'ai_safety';
  displayName: string;
  mode: EnforcementMode;
  version: number;
}

interface TenantQuotaItem {
  orgId: string;
  name: string;
  tier: 'free' | 'standard' | 'growth' | 'enterprise';
  seatsUsed: number;
  seatsMax: number;
  jobsUsed: number;
  jobsMax: number;
  suspended: boolean;
}

interface IncidentItem {
  id: string;
  title: string;
  component: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  impactedTenants: number;
  detectedAt: string;
}

interface FlagRolloutItem {
  flagKey: string;
  description: string;
  rolloutPct: number;
  killSwitch: boolean;
  targetRoles: string[];
}

const INITIAL_POLICIES: GovernancePolicyItem[] = [
  { key: 'auth.mfa_for_privileged_roles', category: 'security', displayName: 'Require MFA for Admin & Placement', mode: 'enforce', version: 3 },
  { key: 'auth.session_idle_timeout', category: 'security', displayName: 'Session Idle Timeout (8h Cap)', mode: 'enforce', version: 2 },
  { key: 'privacy.gdpr_export_sla', category: 'compliance', displayName: 'GDPR Export & Erasure 72h SLA', mode: 'enforce', version: 4 },
  { key: 'api.burst_rate_limiter', category: 'rate_limit', displayName: 'Global API Burst Protection', mode: 'enforce', version: 5 },
  { key: 'ai.bias_guardrails', category: 'ai_safety', displayName: 'Protected Attribute Guardrails', mode: 'warn', version: 1 },
];

const INITIAL_QUOTAS: TenantQuotaItem[] = [
  { orgId: 'org_acme', name: 'Acme University Placement', tier: 'enterprise', seatsUsed: 412, seatsMax: 1000, jobsUsed: 680, jobsMax: 5000, suspended: false },
  { orgId: 'org_linear', name: 'Linear Systems Talent', tier: 'growth', seatsUsed: 84, seatsMax: 100, jobsUsed: 210, jobsMax: 500, suspended: false },
  { orgId: 'org_seed', name: 'SignalMesh Recruiting', tier: 'standard', seatsUsed: 26, seatsMax: 25, jobsUsed: 44, jobsMax: 100, suspended: false },
];

const INITIAL_INCIDENTS: IncidentItem[] = [
  { id: 'inc_01', title: 'Elevated FTS5 query latency on large descriptions', component: 'search_fts5', severity: 'sev3', status: 'investigating', impactedTenants: 4, detectedAt: '2026-12-07 08:20Z' },
  { id: 'inc_02', title: 'Webhook delivery retry spike on external ATS', component: 'webhook_worker', severity: 'sev2', status: 'mitigated', impactedTenants: 2, detectedAt: '2026-12-06 19:45Z' },
];

const INITIAL_FLAGS: FlagRolloutItem[] = [
  { flagKey: 'faceted_search_v2', description: 'Boolean AST + synonym expansion workbench', rolloutPct: 100, killSwitch: false, targetRoles: ['job_seeker', 'recruiter', 'admin'] },
  { flagKey: 'candidate_readiness_ai', description: 'Automated readiness index & action plan synthesis', rolloutPct: 60, killSwitch: false, targetRoles: ['admin', 'placement_officer'] },
  { flagKey: 'bulk_saved_job_compare', description: 'Multi-criteria decision matrix export', rolloutPct: 35, killSwitch: false, targetRoles: ['admin'] },
];

const COMPONENT_LIST = ['api_gateway', 'sqlite_wal', 'matching_engine', 'auth_idp', 'webhook_worker', 'search_fts5'];

export const AdminGovernanceDashboardPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'policies' | 'quotas' | 'incidents' | 'rollouts' | 'compliance'>('overview');
  const [policies, setPolicies] = useState<GovernancePolicyItem[]>(INITIAL_POLICIES);
  const [quotas, setQuotas] = useState<TenantQuotaItem[]>(INITIAL_QUOTAS);
  const [incidents, setIncidents] = useState<IncidentItem[]>(INITIAL_INCIDENTS);
  const [flags, setFlags] = useState<FlagRolloutItem[]>(INITIAL_FLAGS);
  const [newIncidentTitle, setNewIncidentTitle] = useState('');
  const [newIncidentComp, setNewIncidentComp] = useState('api_gateway');
  const [newIncidentSev, setNewIncidentSev] = useState<IncidentSeverity>('sev3');
  const [mfaAdoptionPct] = useState(86.4);

  const posture = useMemo(() => {
    const enforced = policies.filter((p) => p.mode === 'enforce').length;
    const openIncidents = incidents.filter((i) => i.status === 'open' || i.status === 'investigating');
    const sev1 = openIncidents.filter((i) => i.severity === 'sev1').length;
    const sev2 = openIncidents.filter((i) => i.severity === 'sev2').length;
    const overQuota = quotas.filter((q) => q.seatsUsed > q.seatsMax || q.jobsUsed > q.jobsMax).length;

    let score = 100 - sev1 * 22 - sev2 * 10 - overQuota * 4;
    if (policies.length > 0 && enforced / policies.length < 0.8) score -= 8;
    score = Math.max(0, Math.min(100, score));
    const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';
    return { score, grade, enforced, openCount: openIncidents.length, overQuota };
  }, [policies, incidents, quotas]);

  const componentHealth = useMemo(() => {
    return COMPONENT_LIST.map((comp) => {
      const openForComp = incidents.filter(
        (i) => i.component === comp && (i.status === 'open' || i.status === 'investigating')
      );
      const status = openForComp.some((i) => i.severity === 'sev1')
        ? 'outage'
        : openForComp.length > 0
          ? 'degraded'
          : 'operational';
      return { component: comp, status, openCount: openForComp.length };
    });
  }, [incidents]);

  const handleOpenIncident = () => {
    if (!newIncidentTitle.trim()) return;
    setIncidents((prev) => [
      {
        id: `inc_${Date.now()}`,
        title: newIncidentTitle.trim(),
        component: newIncidentComp,
        severity: newIncidentSev,
        status: 'open',
        impactedTenants: 1,
        detectedAt: '2026-12-07 10:35Z',
      },
      ...prev,
    ]);
    setNewIncidentTitle('');
  };

  const quotaColumns: TableColumn<TenantQuotaItem>[] = [
    {
      key: 'name',
      header: 'Organization',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.orgId} · {r.tier}
          </div>
        </div>
      ),
    },
    {
      key: 'seats',
      header: 'Seat Utilization',
      render: (r) => {
        const pct = Math.round((r.seatsUsed / Math.max(1, r.seatsMax)) * 100);
        return (
          <Badge tone={r.seatsUsed > r.seatsMax ? 'danger' : pct > 80 ? 'warning' : 'success'}>
            {r.seatsUsed} / {r.seatsMax} ({pct}%)
          </Badge>
        );
      },
    },
    {
      key: 'jobs',
      header: 'Open Jobs Quota',
      render: (r) => (
        <span>
          {r.jobsUsed} / {r.jobsMax}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Controls',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              setQuotas((prev) =>
                prev.map((q) => (q.orgId === r.orgId ? { ...q, seatsMax: q.seatsMax + 25 } : q))
              )
            }
          >
            +25 Seats
          </Button>
          <Button
            size="sm"
            variant={r.suspended ? 'primary' : 'danger'}
            onClick={() =>
              setQuotas((prev) =>
                prev.map((q) => (q.orgId === r.orgId ? { ...q, suspended: !q.suspended } : q))
              )
            }
          >
            {r.suspended ? 'Restore' : 'Suspend'}
          </Button>
        </div>
      ),
    },
  ];

  const gaugeRadius = 42;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeDash = Math.round((posture.score / 100) * gaugeCirc);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Admin Governance & Operations Command</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Security policy enforcement, tenant quota governance, incident command, and progressive feature rollouts
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['overview', 'policies', 'quotas', 'incidents', 'rollouts', 'compliance'] as const).map((tab) => (
            <Button key={tab} size="sm" variant={activeTab === tab ? 'primary' : 'secondary'} onClick={() => setActiveTab(tab)}>
              {tab === 'overview'
                ? 'Command Overview'
                : tab === 'policies'
                  ? `Policies (${policies.length})`
                  : tab === 'quotas'
                    ? `Tenants (${quotas.length})`
                    : tab === 'incidents'
                      ? `Incidents (${posture.openCount})`
                      : tab === 'rollouts'
                        ? `Rollouts (${flags.length})`
                        : 'Compliance & SLA'}
            </Button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <StatCard label="Security Posture" value={`${posture.score} (${posture.grade})`} delta={`${posture.enforced}/${policies.length} policies enforcing`} icon={<Shield size={18} />} />
        <StatCard label="MFA Adoption" value={`${mfaAdoptionPct}%`} delta="Target baseline: 75%" icon={<Lock size={18} />} />
        <StatCard label="Active Incidents" value={posture.openCount} delta={`${incidents.length} total tracked`} icon={<AlertTriangle size={18} />} />
        <StatCard label="Over-Quota Tenants" value={posture.overQuota} delta={`${quotas.length} active organizations`} icon={<Users size={18} />} />
      </div>

      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Platform Posture Ring" subtitle="Composite security & reliability score" />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <svg width={120} height={120} viewBox="0 0 120 120" role="img" aria-label="Security posture gauge">
                  <circle cx={60} cy={60} r={gaugeRadius} fill="none" stroke="#e2e8f0" strokeWidth={12} />
                  <circle
                    cx={60}
                    cy={60}
                    r={gaugeRadius}
                    fill="none"
                    stroke={posture.score >= 90 ? '#059669' : '#4f46e5'}
                    strokeWidth={12}
                    strokeDasharray={`${gaugeDash} ${gaugeCirc}`}
                    transform="rotate(-90 60 60)"
                  />
                  <text x={60} y={65} textAnchor="middle" fontSize={22} fontWeight={700} fill="currentColor">
                    {posture.score}
                  </text>
                </svg>
                <Badge tone={posture.grade === 'A' ? 'success' : 'info'}>Grade {posture.grade}</Badge>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Subsystem Health Matrix" subtitle="Live operational status across JobTrack services" />
            <CardBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
                {componentHealth.map((comp) => (
                  <div
                    key={comp.component}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13 }}>{comp.component}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {comp.openCount} open incidents
                      </div>
                    </div>
                    <Badge tone={comp.status === 'operational' ? 'success' : comp.status === 'degraded' ? 'warning' : 'danger'}>
                      {comp.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'policies' && (
        <Card>
          <CardHeader title="Platform Governance Policies" subtitle="Toggle enforcement mode across security, compliance, and AI guardrails" />
          <CardBody>
            <div style={{ display: 'grid', gap: 10 }}>
              {policies.map((pol) => (
                <div
                  key={pol.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Settings size={14} />
                      <strong>{pol.displayName}</strong>
                      <Badge tone="neutral">{pol.category}</Badge>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      <code>{pol.key}</code> · v{pol.version}
                    </div>
                  </div>
                  <select
                    value={pol.mode}
                    onChange={(e) => {
                      const nextMode = e.target.value as EnforcementMode;
                      setPolicies((prev) =>
                        prev.map((item) =>
                          item.key === pol.key ? { ...item, mode: nextMode, version: item.version + 1 } : item
                        )
                      );
                    }}
                    style={{ padding: '6px 10px', borderRadius: 6 }}
                  >
                    <option value="enforce">enforce</option>
                    <option value="warn">warn</option>
                    <option value="audit_only">audit_only</option>
                    <option value="disabled">disabled</option>
                  </select>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'quotas' && (
        <Card>
          <CardHeader title="Organization Tenant Quotas" subtitle="Seat utilization, job limits, and suspension controls" />
          <CardBody>
            <DataTable columns={quotaColumns} rows={quotas} rowKey={(r) => r.orgId} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'incidents' && (
        <Card>
          <CardHeader title="Operational Incident Response" subtitle="Track active incidents, severity, and mitigation status" />
          <CardBody>
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={newIncidentTitle}
                  onChange={(e) => setNewIncidentTitle(e.target.value)}
                  placeholder="Incident summary..."
                  style={{ flex: 1, minWidth: 200, padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                />
                <select value={newIncidentComp} onChange={(e) => setNewIncidentComp(e.target.value)} style={{ padding: 7, borderRadius: 6 }}>
                  {COMPONENT_LIST.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select value={newIncidentSev} onChange={(e) => setNewIncidentSev(e.target.value as IncidentSeverity)} style={{ padding: 7, borderRadius: 6 }}>
                  <option value="sev1">sev1</option>
                  <option value="sev2">sev2</option>
                  <option value="sev3">sev3</option>
                  <option value="sev4">sev4</option>
                </select>
                <Button size="sm" onClick={handleOpenIncident} leftIcon={<Plus size={14} />}>
                  Open Incident
                </Button>
              </div>

              {incidents.map((inc) => (
                <div
                  key={inc.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Badge tone={inc.severity === 'sev1' || inc.severity === 'sev2' ? 'danger' : 'warning'}>{inc.severity}</Badge>
                      <strong>{inc.title}</strong>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                      Component: {inc.component} · Impacted tenants: {inc.impactedTenants} · {inc.detectedAt}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <StatusPill status={inc.status === 'resolved' ? 'completed' : inc.status === 'mitigated' ? 'active' : 'preparing'} />
                    {inc.status !== 'resolved' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<CheckCircle2 size={13} />}
                        onClick={() =>
                          setIncidents((prev) =>
                            prev.map((item) => (item.id === inc.id ? { ...item, status: 'resolved' } : item))
                          )
                        }
                      >
                        Resolve
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'rollouts' && (
        <Card>
          <CardHeader title="Progressive Feature Flag Rollouts" subtitle="Percentage bucketing, role targeting, and emergency kill switches" />
          <CardBody>
            <div style={{ display: 'grid', gap: 12 }}>
              {flags.map((flag) => (
                <div key={flag.flagKey} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <Zap size={15} />
                        <strong>{flag.flagKey}</strong>
                        <Badge tone={flag.killSwitch ? 'danger' : 'success'}>
                          {flag.killSwitch ? 'Kill Switch Active' : `${flag.rolloutPct}% rollout`}
                        </Badge>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                        {flag.description} · Target roles: {flag.targetRoles.join(', ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <Sliders size={14} />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={flag.rolloutPct}
                        onChange={(e) => {
                          const nextPct = Number(e.target.value);
                          setFlags((prev) =>
                            prev.map((f) => (f.flagKey === flag.flagKey ? { ...f, rolloutPct: nextPct } : f))
                          );
                        }}
                      />
                      <Button
                        size="sm"
                        variant={flag.killSwitch ? 'primary' : 'danger'}
                        onClick={() =>
                          setFlags((prev) =>
                            prev.map((f) => (f.flagKey === flag.flagKey ? { ...f, killSwitch: !f.killSwitch } : f))
                          )
                        }
                      >
                        {flag.killSwitch ? 'Restore' : 'Kill Switch'}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'compliance' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="SOC2 / GDPR / ISO27001 Control Matrix"
              subtitle="Live compliance alignment mapped directly to platform governance policies"
            />
            <CardBody>
              <div style={{ display: 'grid', gap: 8 }}>
                {[
                  { id: 'CC6.1', fw: 'SOC2', title: 'Privileged Access MFA Enforcement', key: 'auth.mfa_for_privileged_roles' },
                  { id: 'CC6.6', fw: 'SOC2', title: 'Session Idle Expiration Cap', key: 'auth.session_idle_timeout' },
                  { id: 'ART-17', fw: 'GDPR', title: 'GDPR Export & Erasure 72h SLA', key: 'privacy.gdpr_export_sla' },
                  { id: 'AI-02', fw: 'SOC2', title: 'Automated Matching Fairness Guardrails', key: 'ai.bias_guardrails' },
                ].map((ctrl) => {
                  const matched = policies.find((p) => p.key === ctrl.key);
                  const mode = matched?.mode ?? 'disabled';
                  const compliant = mode === 'enforce';
                  return (
                    <div
                      key={ctrl.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <Badge tone="info">{ctrl.fw} {ctrl.id}</Badge>
                          <strong>{ctrl.title}</strong>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                          Policy: <code>{ctrl.key}</code> ({mode})
                        </div>
                      </div>
                      <Badge tone={compliant ? 'success' : mode === 'warn' ? 'warning' : 'danger'}>
                        {compliant ? 'Compliant' : mode === 'warn' ? 'Partial' : 'Non-Compliant'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Incident Severity & MTTR SLA Breakdown" subtitle="Target resolution thresholds across severity tiers" />
            <CardBody>
              <svg width="100%" height={130} role="img" aria-label="Incident severity distribution">
                {(['sev1', 'sev2', 'sev3', 'sev4'] as const).map((sev, idx) => {
                  const count = incidents.filter((i) => i.severity === sev).length;
                  const y = idx * 28 + 10;
                  const barPct = Math.max(4, count * 22);
                  return (
                    <g key={sev} transform={`translate(0, ${y})`}>
                      <text x={4} y={14} fontSize={12} fill="currentColor">{sev.toUpperCase()}</text>
                      <rect x={70} y={3} width={`${barPct}%`} height={14} rx={4} fill={sev === 'sev1' || sev === 'sev2' ? '#dc2626' : '#4f46e5'} />
                      <text x="82%" y={14} fontSize={12} fill="currentColor">{count} incidents</text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
};
