import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  CheckCircle2,
  Code,
  Download,
  Layers,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type SeniorityTier = 'entry' | 'associate' | 'mid' | 'senior' | 'staff' | 'principal';
type SkillCategory = 'language' | 'framework' | 'database' | 'cloud' | 'architecture' | 'tooling';
type VerificationStatus = 'self_attested' | 'project_backed' | 'assessment_verified' | 'peer_endorsed';

interface ProfileVariant {
  id: string;
  variantName: string;
  targetRoleFamily: string;
  targetSeniority: SeniorityTier;
  headline: string;
  elevatorPitch: string;
  visibility: 'private' | 'recruiters_only' | 'public_link';
  isDefault: boolean;
}

interface SkillEntry {
  id: string;
  skillName: string;
  category: SkillCategory;
  proficiency: number;
  yearsUsed: number;
  isPrimary: boolean;
  verificationStatus: VerificationStatus;
}

interface ImpactEntry {
  id: string;
  companyOrOrg: string;
  roleTitle: string;
  category: string;
  headline: string;
  quantifiedOutcome: string;
  impactScore: number;
  isPinned: boolean;
}

interface WorkSample {
  id: string;
  title: string;
  sampleType: 'architecture_doc' | 'open_source_pr' | 'benchmark_report' | 'live_demo';
  complexityTier: 'prototype' | 'production' | 'distributed_scale';
  artifactUrl: string;
  featured: boolean;
}

const INITIAL_VARIANTS: ProfileVariant[] = [
  {
    id: 'prf_01VARIANT_DIST',
    variantName: 'Distributed Systems & Backend',
    targetRoleFamily: 'backend_engineering',
    targetSeniority: 'senior',
    headline: 'Senior Backend Engineer | High-Throughput Event Pipelines & PostgreSQL Internals',
    elevatorPitch:
      '7+ years architecting low-latency TypeScript, Go, and PostgreSQL platforms handling 45k RPS with 99.99% SLA.',
    visibility: 'recruiters_only',
    isDefault: true,
  },
  {
    id: 'prf_01VARIANT_FS',
    variantName: 'Full-Stack Product Architecture',
    targetRoleFamily: 'fullstack_engineering',
    targetSeniority: 'senior',
    headline: 'Senior Product Engineer | TypeScript, React 19 & Real-Time Collaborative Workflows',
    elevatorPitch:
      'Built end-to-end developer tools and data-dense React consoles backed by resilient Node.js and SQLite/Postgres services.',
    visibility: 'private',
    isDefault: false,
  },
];

const INITIAL_SKILLS: SkillEntry[] = [
  { id: 'skl_01', skillName: 'TypeScript', category: 'language', proficiency: 5, yearsUsed: 6.5, isPrimary: true, verificationStatus: 'assessment_verified' },
  { id: 'skl_02', skillName: 'PostgreSQL', category: 'database', proficiency: 5, yearsUsed: 6.0, isPrimary: true, verificationStatus: 'project_backed' },
  { id: 'skl_03', skillName: 'Go', category: 'language', proficiency: 4, yearsUsed: 4.0, isPrimary: true, verificationStatus: 'project_backed' },
  { id: 'skl_04', skillName: 'React', category: 'framework', proficiency: 4, yearsUsed: 5.5, isPrimary: true, verificationStatus: 'peer_endorsed' },
  { id: 'skl_05', skillName: 'Kubernetes', category: 'cloud', proficiency: 4, yearsUsed: 3.5, isPrimary: true, verificationStatus: 'project_backed' },
  { id: 'skl_06', skillName: 'Distributed Caching', category: 'architecture', proficiency: 4, yearsUsed: 4.5, isPrimary: true, verificationStatus: 'self_attested' },
  { id: 'skl_07', skillName: 'Terraform', category: 'tooling', proficiency: 3, yearsUsed: 2.5, isPrimary: false, verificationStatus: 'self_attested' },
];

const INITIAL_IMPACTS: ImpactEntry[] = [
  {
    id: 'rmp_01',
    companyOrOrg: 'CloudScale Payments',
    roleTitle: 'Senior Backend Engineer',
    category: 'latency_scale',
    headline: 'Re-architected settlement ledger fan-out using partitioned outbox workers',
    quantifiedOutcome: 'Reduced p99 settlement latency by 64% (410ms -> 148ms) at 38k TPS',
    impactScore: 94,
    isPinned: true,
  },
  {
    id: 'rmp_02',
    companyOrOrg: 'CloudScale Payments',
    roleTitle: 'Senior Backend Engineer',
    category: 'cost_reduction',
    headline: 'Implemented adaptive query plan caching and hot/cold storage tiering',
    quantifiedOutcome: 'Saved $185,000/year in RDS IOPS and cross-AZ egress spend',
    impactScore: 89,
    isPinned: true,
  },
  {
    id: 'rmp_03',
    companyOrOrg: 'MetricFlow',
    roleTitle: 'Software Engineer II',
    category: 'reliability',
    headline: 'Led zero-downtime migration from monolith cron to idempotent queue consumers',
    quantifiedOutcome: 'Improved job completion SLO from 99.1% to 99.98% across 12M daily jobs',
    impactScore: 86,
    isPinned: false,
  },
  {
    id: 'rmp_04',
    companyOrOrg: 'MetricFlow',
    roleTitle: 'Software Engineer II',
    category: 'delivery_velocity',
    headline: 'Standardized contract tests and ephemeral preview DBs in CI',
    quantifiedOutcome: 'Cut PR merge lead time by 42% across 4 product squads',
    impactScore: 82,
    isPinned: false,
  },
];

const INITIAL_SAMPLES: WorkSample[] = [
  {
    id: 'prf_ws01',
    title: 'RFC-042: Multi-Region Outbox Replication & Idempotency',
    sampleType: 'architecture_doc',
    complexityTier: 'distributed_scale',
    artifactUrl: 'https://example.dev/rfcs/042-outbox',
    featured: true,
  },
  {
    id: 'prf_ws02',
    title: 'SQLite WAL Read-Pool Benchmark Suite (10k RPS)',
    sampleType: 'benchmark_report',
    complexityTier: 'production',
    artifactUrl: 'https://example.dev/benchmarks/sqlite-wal',
    featured: true,
  },
  {
    id: 'prf_ws03',
    title: 'OpenTelemetry Trace Sampler PR #814',
    sampleType: 'open_source_pr',
    complexityTier: 'production',
    artifactUrl: 'https://github.com/example/otel-sampler/pull/814',
    featured: false,
  },
];

export function CandidateProfileManagementPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'skills' | 'impacts' | 'samples' | 'preferences'>('overview');
  const [variants, setVariants] = useState<ProfileVariant[]>(INITIAL_VARIANTS);
  const [activeVariantId, setActiveVariantId] = useState<string>(INITIAL_VARIANTS[0]?.id ?? '');
  const [skills, setSkills] = useState<SkillEntry[]>(INITIAL_SKILLS);
  const [impacts, setImpacts] = useState<ImpactEntry[]>(INITIAL_IMPACTS);
  const [samples, setSamples] = useState<WorkSample[]>(INITIAL_SAMPLES);
  const [workAuth, setWorkAuth] = useState('US Citizen / Authorized without sponsorship');
  const [noticeDays, setNoticeDays] = useState(14);
  const [targetTotalComp, setTargetTotalComp] = useState(235000);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState<SkillCategory>('language');
  const [newSkillProficiency, setNewSkillProficiency] = useState(4);
  const [newSkillYears, setNewSkillYears] = useState(3);
  const [newImpactHeadline, setNewImpactHeadline] = useState('');
  const [newImpactOutcome, setNewImpactOutcome] = useState('');

  const activeVariant = useMemo(
    () => variants.find((v) => v.id === activeVariantId) ?? variants[0] ?? null,
    [variants, activeVariantId]
  );

  const audit = useMemo(() => {
    const primaryCount = skills.filter((s) => s.isPrimary).length;
    const verifiedCount = skills.filter((s) => s.verificationStatus !== 'self_attested').length;
    const evidenceCoveragePct = skills.length > 0 ? Math.round((verifiedCount / skills.length) * 100) : 0;
    const maxYears = Math.max(0, ...skills.map((s) => s.yearsUsed));

    const dimIdentity = activeVariant ? 15 : 0;
    const dimSkills = Math.min(20, skills.length * 2 + Math.min(6, primaryCount));
    const dimEvidence = Math.min(20, Math.round((evidenceCoveragePct / 100) * 20));
    const dimImpacts = Math.min(25, impacts.length * 6);
    const dimSamples = Math.min(10, samples.length * 3 + 1);
    const dimPrefs = workAuth ? 10 : 4;
    const completeness = Math.min(100, dimIdentity + dimSkills + dimEvidence + dimImpacts + dimSamples + dimPrefs);

    let calibratedLevel: SeniorityTier = 'mid';
    if (maxYears >= 8 && primaryCount >= 8 && verifiedCount >= 6 && impacts.length >= 6) {
      calibratedLevel = 'staff';
    } else if (maxYears >= 5 && primaryCount >= 6 && verifiedCount >= 4 && impacts.length >= 4) {
      calibratedLevel = 'senior';
    }

    const categories: SkillCategory[] = ['language', 'framework', 'database', 'cloud', 'architecture', 'tooling'];
    const categoryStats = categories.map((cat) => ({
      category: cat,
      count: skills.filter((s) => s.category === cat).length,
      avgProf:
        skills.filter((s) => s.category === cat).reduce((acc, s) => acc + s.proficiency, 0) /
        Math.max(1, skills.filter((s) => s.category === cat).length),
    }));

    return {
      completeness,
      calibratedLevel,
      evidenceCoveragePct,
      primaryCount,
      verifiedCount,
      dimensions: [
        { label: 'Pitch', score: dimIdentity, max: 15 },
        { label: 'Skills', score: dimSkills, max: 20 },
        { label: 'Evidence', score: dimEvidence, max: 20 },
        { label: 'Impacts', score: dimImpacts, max: 25 },
        { label: 'Samples', score: dimSamples, max: 10 },
        { label: 'Prefs', score: dimPrefs, max: 10 },
      ],
      categoryStats,
    };
  }, [activeVariant, skills, impacts, samples, workAuth]);

  function handleAddSkill(e: FormEvent) {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    setSkills((prev) => [
      {
        id: `skl_${Date.now()}`,
        skillName: newSkillName.trim(),
        category: newSkillCategory,
        proficiency: newSkillProficiency,
        yearsUsed: newSkillYears,
        isPrimary: true,
        verificationStatus: 'self_attested',
      },
      ...prev,
    ]);
    setNewSkillName('');
  }

  function handleAddImpact(e: FormEvent) {
    e.preventDefault();
    if (!newImpactHeadline.trim() || !newImpactOutcome.trim()) return;
    setImpacts((prev) => [
      {
        id: `rmp_${Date.now()}`,
        companyOrOrg: 'Current Organization',
        roleTitle: activeVariant?.headline.split('|')[0]?.trim() || 'Senior Engineer',
        category: 'latency_scale',
        headline: newImpactHeadline.trim(),
        quantifiedOutcome: newImpactOutcome.trim(),
        impactScore: 88,
        isPinned: true,
      },
      ...prev,
    ]);
    setNewImpactHeadline('');
    setNewImpactOutcome('');
  }

  function exportDossier() {
    const payload = {
      exportedAt: new Date().toISOString(),
      audit,
      activeVariant,
      skills,
      impacts,
      samples,
      preferences: { workAuth, noticeDays, targetTotalComp },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'candidate-profile-dossier.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  const skillColumns: TableColumn<SkillEntry>[] = [
    {
      key: 'skillName',
      header: 'Skill',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong>{row.skillName}</strong>
          {row.isPrimary && <Badge tone="info">Primary</Badge>}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => <Badge tone="neutral">{row.category}</Badge>,
    },
    {
      key: 'proficiency',
      header: 'Proficiency',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span>{row.proficiency}/5</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({row.yearsUsed}y)</span>
        </div>
      ),
    },
    {
      key: 'verificationStatus',
      header: 'Evidence',
      render: (row) => (
        <Badge tone={row.verificationStatus === 'self_attested' ? 'warning' : 'success'}>
          {row.verificationStatus.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setSkills((prev) =>
                prev.map((s) =>
                  s.id === row.id
                    ? {
                        ...s,
                        verificationStatus:
                          s.verificationStatus === 'self_attested'
                            ? 'project_backed'
                            : 'assessment_verified',
                      }
                    : s
                )
              )
            }
          >
            Verify
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSkills((prev) => prev.filter((s) => s.id !== row.id))}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserCheck size={22} />
            Candidate Profile Management
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Targeted role variants, verified skill matrix, quantified STAR impact ledger, and seniority calibration
          </p>
        </div>
        <Button variant="secondary" leftIcon={<Download size={15} />} onClick={exportDossier}>
          Export Dossier JSON
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="Profile Completeness"
          value={`${audit.completeness}%`}
          delta="Weighted 6-dimension readiness"
          icon={<CheckCircle2 size={18} />}
        />
        <StatCard
          label="Calibrated Seniority"
          value={audit.calibratedLevel.toUpperCase()}
          delta={`${audit.primaryCount} primary skills`}
          icon={<Award size={18} />}
        />
        <StatCard
          label="Evidence Coverage"
          value={`${audit.evidenceCoveragePct}%`}
          delta={`${audit.verifiedCount} of ${skills.length} skills backed`}
          icon={<Shield size={18} />}
        />
        <StatCard
          label="Quantified Impacts"
          value={impacts.length}
          delta={`${samples.length} portfolio work samples`}
          icon={<Sparkles size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(['overview', 'skills', 'impacts', 'samples', 'preferences'] as const).map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={activeTab === tab ? 'primary' : 'secondary'}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'overview'
              ? 'Variants & Calibration'
              : tab === 'skills'
              ? `Skill Matrix (${skills.length})`
              : tab === 'impacts'
              ? `Impact Ledger (${impacts.length})`
              : tab === 'samples'
              ? `Work Samples (${samples.length})`
              : 'Work Auth & Comp'}
          </Button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Targeted Profile Variants" subtitle="Switch persona tailored to specific role families" />
            <CardBody>
              <div style={{ display: 'grid', gap: 12 }}>
                {variants.map((variant) => (
                  <div
                    key={variant.id}
                    onClick={() => setActiveVariantId(variant.id)}
                    style={{
                      cursor: 'pointer',
                      padding: 14,
                      borderRadius: 10,
                      border:
                        variant.id === activeVariant?.id
                          ? '2px solid #4f46e5'
                          : '1px solid var(--border-color, #e5e7eb)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong>{variant.variantName}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Badge tone="info">{variant.targetSeniority}</Badge>
                        <StatusPill status={variant.isDefault ? 'active' : 'scheduled'} />
                      </div>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 4 }}>{variant.headline}</div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>{variant.elevatorPitch}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Completeness Dimension Breakdown" subtitle="Score contribution across 6 readiness axes" />
            <CardBody>
              <svg viewBox="0 0 340 210" style={{ width: '100%', height: 210 }}>
                {audit.dimensions.map((dim, idx) => {
                  const pct = dim.max > 0 ? dim.score / dim.max : 0;
                  const barW = Math.round(pct * 190);
                  const y = 14 + idx * 31;
                  return (
                    <g key={dim.label}>
                      <text x={4} y={y + 14} fontSize={12} fill="#374151">
                        {dim.label}
                      </text>
                      <rect x={76} y={y} width={190} height={18} rx={4} fill="#e5e7eb" />
                      <rect x={76} y={y} width={barW} height={18} rx={4} fill="#4f46e5" />
                      <text x={274} y={y + 14} fontSize={11.5} fill="#111827">
                        {dim.score}/{dim.max}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'skills' && (
        <Card>
          <CardHeader title="Verified Skill Matrix" subtitle="Track proficiency, years used, and verification evidence" />
          <CardBody>
            <form onSubmit={handleAddSkill} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
              <input
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Skill name (e.g. Kafka)"
                style={{ flex: 2, minWidth: 180, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              />
              <select
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value as SkillCategory)}
                style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              >
                <option value="language">Language</option>
                <option value="framework">Framework</option>
                <option value="database">Database</option>
                <option value="cloud">Cloud</option>
                <option value="architecture">Architecture</option>
                <option value="tooling">Tooling</option>
              </select>
              <input
                type="number"
                min={1}
                max={5}
                value={newSkillProficiency}
                onChange={(e) => setNewSkillProficiency(Number(e.target.value) || 3)}
                style={{ width: 70, padding: '8px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
                title="Proficiency 1-5"
              />
              <input
                type="number"
                step={0.5}
                min={0}
                max={40}
                value={newSkillYears}
                onChange={(e) => setNewSkillYears(Number(e.target.value) || 1)}
                style={{ width: 80, padding: '8px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
                title="Years used"
              />
              <Button type="submit" leftIcon={<Plus size={15} />}>Add Skill</Button>
            </form>
            <DataTable columns={skillColumns} rows={skills} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'impacts' && (
        <Card>
          <CardHeader title="Quantified Impact Ledger" subtitle="STAR achievements calibrated for resume bullets & interviews" />
          <CardBody>
            <form onSubmit={handleAddImpact} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, marginBottom: 16 }}>
              <input
                value={newImpactHeadline}
                onChange={(e) => setNewImpactHeadline(e.target.value)}
                placeholder="Action headline (e.g. Migrated search cluster to FTS5)"
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              />
              <input
                value={newImpactOutcome}
                onChange={(e) => setNewImpactOutcome(e.target.value)}
                placeholder="Quantified metric (e.g. 58% lower p95 latency)"
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              />
              <Button type="submit" leftIcon={<Plus size={15} />}>Log Impact</Button>
            </form>
            <div style={{ display: 'grid', gap: 10 }}>
              {impacts.map((imp) => (
                <div
                  key={imp.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border-color, #e5e7eb)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{imp.headline}</div>
                    <div style={{ fontSize: 12.5, color: '#059669', fontWeight: 500, marginTop: 2 }}>
                      {imp.quantifiedOutcome}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {imp.companyOrOrg} · {imp.roleTitle}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Badge tone="info">Score {imp.impactScore}</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setImpacts((prev) => prev.filter((i) => i.id !== imp.id))}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'samples' && (
        <Card>
          <CardHeader title="Portfolio Work Samples" subtitle="Architecture RFCs, benchmarks, and public code artifacts" />
          <CardBody>
            <div style={{ display: 'grid', gap: 12 }}>
              {samples.map((ws) => (
                <div
                  key={ws.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border-color, #e5e7eb)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Code size={15} />
                      <span>{ws.title}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {ws.sampleType} · {ws.complexityTier} · {ws.artifactUrl}
                    </div>
                  </div>
                  <Badge tone={ws.featured ? 'success' : 'neutral'}>
                    {ws.featured ? 'Featured' : 'Standard'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'preferences' && (
        <Card>
          <CardHeader title="Work Authorization & Compensation Preferences" subtitle="Used by Job Discovery & Recruiter Matching" />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span>Work Authorization</span>
                <input
                  value={workAuth}
                  onChange={(e) => setWorkAuth(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
                />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span>Notice Period (Days)</span>
                <input
                  type="number"
                  value={noticeDays}
                  onChange={(e) => setNoticeDays(Number(e.target.value) || 0)}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
                />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span>Target Total Comp (USD)</span>
                <input
                  type="number"
                  step={5000}
                  value={targetTotalComp}
                  onChange={(e) => setTargetTotalComp(Number(e.target.value) || 0)}
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
                />
              </label>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
