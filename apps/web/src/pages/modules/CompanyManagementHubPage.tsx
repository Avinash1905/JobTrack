import { useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  Compass,
  Download,
  FileText,
  Layers,
  MessageSquare,
  Plus,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type PriorityTier = 'tier_1' | 'tier_2' | 'tier_3';
type RemotePolicy = 'remote_first' | 'hybrid' | 'onsite';

interface CompanyProfileItem {
  id: string;
  name: string;
  industry: string;
  fundingStage: string;
  headcountBand: string;
  remotePolicy: RemotePolicy;
  priorityTier: PriorityTier;
  techStack: string[];
  compPercentile: number;
  stabilityScore: number;
  autonomyScore: number;
  wlbScore: number;
  compFairnessScore: number;
  mentorshipScore: number;
  promotionScore: number;
  missionSummary: string;
  whyPitch: string;
}

interface InterviewIntelItem {
  id: string;
  companyId: string;
  roleFamily: string;
  roundName: string;
  roundFormat: string;
  durationMinutes: number;
  difficulty: number;
  passRate: number;
  topics: string[];
}

interface CompanyContactItem {
  id: string;
  companyId: string;
  fullName: string;
  title: string;
  relationshipType: string;
  warmth: number;
  status: string;
  nextFollowUpDays: number;
}

const INITIAL_COMPANIES: CompanyProfileItem[] = [
  {
    id: 'cmp_1',
    name: 'Stripe',
    industry: 'Fintech & Payments',
    fundingStage: 'late_growth',
    headcountBand: '5000+',
    remotePolicy: 'hybrid',
    priorityTier: 'tier_1',
    techStack: ['TypeScript', 'Ruby', 'Go', 'PostgreSQL', 'Kafka', 'AWS'],
    compPercentile: 92,
    stabilityScore: 89,
    autonomyScore: 4.4,
    wlbScore: 3.8,
    compFairnessScore: 4.7,
    mentorshipScore: 4.3,
    promotionScore: 4.1,
    missionSummary: 'Global financial infrastructure APIs powering internet commerce and ledger reliability.',
    whyPitch: 'Drawn to Stripe’s rigorous API craftsmanship, high-throughput ledger correctness, and developer experience.',
  },
  {
    id: 'cmp_2',
    name: 'Linear',
    industry: 'Cloud & Developer Tools',
    fundingStage: 'series_b',
    headcountBand: '51-200',
    remotePolicy: 'remote_first',
    priorityTier: 'tier_1',
    techStack: ['TypeScript', 'React', 'GraphQL', 'PostgreSQL', 'Node.js'],
    compPercentile: 86,
    stabilityScore: 84,
    autonomyScore: 4.8,
    wlbScore: 4.5,
    compFairnessScore: 4.3,
    mentorshipScore: 4.4,
    promotionScore: 4.0,
    missionSummary: 'High-craft sync-engine-driven issue tracking and product planning workspace.',
    whyPitch: 'Excited by local-first sync engines, sub-50ms UI responsiveness, and small autonomous product pods.',
  },
  {
    id: 'cmp_3',
    name: 'Datadog',
    industry: 'Cloud & Developer Tools',
    fundingStage: 'public',
    headcountBand: '5000+',
    remotePolicy: 'hybrid',
    priorityTier: 'tier_2',
    techStack: ['Go', 'Python', 'Kubernetes', 'Kafka', 'ClickHouse', 'React'],
    compPercentile: 88,
    stabilityScore: 91,
    autonomyScore: 4.1,
    wlbScore: 4.0,
    compFairnessScore: 4.4,
    mentorshipScore: 4.1,
    promotionScore: 4.2,
    missionSummary: 'Unified observability, APM, and security telemetry across multi-cloud workloads.',
    whyPitch: 'Strong fit with distributed time-series ingestion pipelines and high-cardinality query engines.',
  },
  {
    id: 'cmp_4',
    name: 'Anthropic',
    industry: 'AI & ML Infrastructure',
    fundingStage: 'late_growth',
    headcountBand: '201-1000',
    remotePolicy: 'hybrid',
    priorityTier: 'tier_1',
    techStack: ['Python', 'PyTorch', 'TypeScript', 'Kubernetes', 'PostgreSQL'],
    compPercentile: 96,
    stabilityScore: 86,
    autonomyScore: 4.6,
    wlbScore: 3.6,
    compFairnessScore: 4.8,
    mentorshipScore: 4.5,
    promotionScore: 4.2,
    missionSummary: 'Frontier AI safety research and reliable enterprise foundation model deployment.',
    whyPitch: 'Passionate about evaluation harnesses, inference reliability, and safe developer tooling.',
  },
];

const INITIAL_INTEL: InterviewIntelItem[] = [
  {
    id: 'ii_1',
    companyId: 'cmp_1',
    roleFamily: 'Backend Engineer',
    roundName: 'Bug Hunt & Codebase Debugging',
    roundFormat: 'live_coding',
    durationMinutes: 60,
    difficulty: 4,
    passRate: 0.48,
    topics: ['HTTP retries', 'Idempotency keys', 'Test isolation'],
  },
  {
    id: 'ii_2',
    companyId: 'cmp_1',
    roleFamily: 'Backend Engineer',
    roundName: 'Integration & API Design',
    roundFormat: 'system_design',
    durationMinutes: 60,
    difficulty: 4,
    passRate: 0.44,
    topics: ['Webhook delivery', 'Rate limiting', 'Ledger invariants'],
  },
  {
    id: 'ii_3',
    companyId: 'cmp_2',
    roleFamily: 'Product Engineer',
    roundName: 'Sync Architecture Deep Dive',
    roundFormat: 'architecture_deep_dive',
    durationMinutes: 50,
    difficulty: 4,
    passRate: 0.42,
    topics: ['IndexedDB cache', 'Optimistic updates', 'Conflict resolution'],
  },
];

const INITIAL_CONTACTS: CompanyContactItem[] = [
  {
    id: 'ct_1',
    companyId: 'cmp_1',
    fullName: 'Jordan Reyes',
    title: 'Staff Infrastructure Engineer',
    relationshipType: 'referral_champion',
    warmth: 84,
    status: 'coffee_chat_done',
    nextFollowUpDays: 2,
  },
  {
    id: 'ct_2',
    companyId: 'cmp_2',
    fullName: 'Mina Park',
    title: 'Engineering Manager',
    relationshipType: 'hiring_manager',
    warmth: 72,
    status: 'replied',
    nextFollowUpDays: 4,
  },
  {
    id: 'ct_3',
    companyId: 'cmp_4',
    fullName: 'Samir Rao',
    title: 'Technical Recruiter',
    relationshipType: 'recruiter',
    warmth: 65,
    status: 'contacted',
    nextFollowUpDays: 1,
  },
];

export function CompanyManagementHubPage() {
  const [activeTab, setActiveTab] = useState<'directory' | 'dossier' | 'interview_intel' | 'compare'>('directory');
  const [companies, setCompanies] = useState<CompanyProfileItem[]>(INITIAL_COMPANIES);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('cmp_1');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [candidateSkillsInput, setCandidateSkillsInput] = useState('TypeScript, React, PostgreSQL, Go, Python');
  const [preferredRemote, setPreferredRemote] = useState<RemotePolicy>('hybrid');
  const [intelList, setIntelList] = useState<InterviewIntelItem[]>(INITIAL_INTEL);
  const [contacts, setContacts] = useState<CompanyContactItem[]>(INITIAL_CONTACTS);

  const [newName, setNewName] = useState('');
  const [newIndustry, setNewIndustry] = useState('Cloud & Developer Tools');
  const [newStack, setNewStack] = useState('TypeScript, PostgreSQL, Kubernetes');
  const [newTier, setNewTier] = useState<PriorityTier>('tier_2');

  const [newRoundName, setNewRoundName] = useState('');
  const [newRoundTopics, setNewRoundTopics] = useState('');

  const [newContactName, setNewContactName] = useState('');
  const [newContactTitle, setNewContactTitle] = useState('');

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) ?? companies[0],
    [companies, selectedCompanyId]
  );

  const candidateSkillSet = useMemo(
    () =>
      new Set(
        candidateSkillsInput
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      ),
    [candidateSkillsInput]
  );

  const scoredComparison = useMemo(() => {
    return companies
      .map((cmp) => {
        const matched = cmp.techStack.filter((t) => candidateSkillSet.has(t.toLowerCase()));
        const techOverlapPct = cmp.techStack.length > 0 ? Math.round((matched.length / cmp.techStack.length) * 100) : 50;
        const cultureAvg = Number(
          (
            (cmp.autonomyScore +
              cmp.wlbScore +
              cmp.compFairnessScore +
              cmp.mentorshipScore +
              cmp.promotionScore) /
            5
          ).toFixed(2)
        );
        const policyBonus = cmp.remotePolicy === preferredRemote ? 8 : cmp.remotePolicy === 'hybrid' ? 3 : 0;
        const desirability = Number(
          Math.min(
            100,
            (cultureAvg / 5) * 100 * 0.28 +
              cmp.compPercentile * 0.26 +
              cmp.stabilityScore * 0.22 +
              techOverlapPct * 0.16 +
              policyBonus
          ).toFixed(1)
        );
        return {
          ...cmp,
          matchedCount: matched.length,
          techOverlapPct,
          cultureAvg,
          desirability,
        };
      })
      .sort((a, b) => b.desirability - a.desirability);
  }, [companies, candidateSkillSet, preferredRemote]);

  const filteredCompanies = useMemo(() => {
    if (tierFilter === 'all') return scoredComparison;
    return scoredComparison.filter((c) => c.priorityTier === tierFilter);
  }, [scoredComparison, tierFilter]);

  const selectedIntel = useMemo(
    () => intelList.filter((i) => i.companyId === selectedCompanyId),
    [intelList, selectedCompanyId]
  );

  const selectedContacts = useMemo(
    () => contacts.filter((c) => c.companyId === selectedCompanyId),
    [contacts, selectedCompanyId]
  );

  function handleAddCompany(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = `cmp_${Date.now()}`;
    const stack = newStack
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setCompanies((prev) => [
      {
        id,
        name: newName.trim(),
        industry: newIndustry,
        fundingStage: 'series_b',
        headcountBand: '201-1000',
        remotePolicy: preferredRemote,
        priorityTier: newTier,
        techStack: stack,
        compPercentile: 75,
        stabilityScore: 80,
        autonomyScore: 4.1,
        wlbScore: 4.0,
        compFairnessScore: 4.1,
        mentorshipScore: 4.0,
        promotionScore: 3.9,
        missionSummary: 'Added to target company research watchlist.',
        whyPitch: 'Draft personalized value proposition and align engineering experience.',
      },
      ...prev,
    ]);
    setSelectedCompanyId(id);
    setNewName('');
  }

  function handleAddIntel(e: FormEvent) {
    e.preventDefault();
    if (!newRoundName.trim()) return;
    setIntelList((prev) => [
      ...prev,
      {
        id: `ii_${Date.now()}`,
        companyId: selectedCompanyId,
        roleFamily: 'Software Engineer',
        roundName: newRoundName.trim(),
        roundFormat: 'system_design',
        durationMinutes: 60,
        difficulty: 4,
        passRate: 0.45,
        topics: newRoundTopics
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      },
    ]);
    setNewRoundName('');
    setNewRoundTopics('');
  }

  function handleAddContact(e: FormEvent) {
    e.preventDefault();
    if (!newContactName.trim() || !newContactTitle.trim()) return;
    setContacts((prev) => [
      ...prev,
      {
        id: `ct_${Date.now()}`,
        companyId: selectedCompanyId,
        fullName: newContactName.trim(),
        title: newContactTitle.trim(),
        relationshipType: 'engineer_peer',
        warmth: 68,
        status: 'identified',
        nextFollowUpDays: 5,
      },
    ]);
    setNewContactName('');
    setNewContactTitle('');
  }

  function exportDossierMarkdown() {
    if (!selectedCompany) return;
    const md = [
      `# ${selectedCompany.name} — Target Dossier`,
      `Industry: ${selectedCompany.industry} | Stage: ${selectedCompany.fundingStage} | Comp P${selectedCompany.compPercentile}`,
      `Tech Stack: ${selectedCompany.techStack.join(', ')}`,
      '',
      '## Mission',
      selectedCompany.missionSummary,
      '',
      '## Why This Company Pitch',
      selectedCompany.whyPitch,
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedCompany.name.toLowerCase().replace(/\s+/g, '-')}-dossier.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const companyColumns: TableColumn<(typeof scoredComparison)[number]>[] = [
    {
      key: 'name',
      header: 'Company',
      render: (row) => (
        <div>
          <button
            type="button"
            onClick={() => {
              setSelectedCompanyId(row.id);
              setActiveTab('dossier');
            }}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontWeight: 700,
              color: '#4f46e5',
              cursor: 'pointer',
              fontSize: 13.5,
            }}
          >
            {row.name}
          </button>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {row.industry} · {row.headcountBand}
          </div>
        </div>
      ),
    },
    {
      key: 'tier',
      header: 'Tier',
      render: (row) => (
        <Badge tone={row.priorityTier === 'tier_1' ? 'success' : row.priorityTier === 'tier_2' ? 'info' : 'neutral'}>
          {row.priorityTier.replace('_', ' ').toUpperCase()}
        </Badge>
      ),
    },
    {
      key: 'desirability',
      header: 'Fit Index',
      render: (row) => <strong>{row.desirability} / 100</strong>,
    },
    {
      key: 'stack',
      header: 'Stack Overlap',
      render: (row) => <Badge tone={row.techOverlapPct >= 60 ? 'success' : 'warning'}>{row.techOverlapPct}%</Badge>,
    },
    {
      key: 'comp',
      header: 'Comp / Culture',
      render: (row) => (
        <span style={{ fontSize: 12.5 }}>
          P{row.compPercentile} · {row.cultureAvg}/5
        </span>
      ),
    },
    {
      key: 'remote',
      header: 'Policy',
      render: (row) => <StatusPill status={row.remotePolicy} />,
    },
  ];

  // Radar polygon points for selectedCompany
  const radarMetrics = selectedCompany
    ? [
        { label: 'Autonomy', val: selectedCompany.autonomyScore },
        { label: 'WLB', val: selectedCompany.wlbScore },
        { label: 'Comp', val: selectedCompany.compFairnessScore },
        { label: 'Mentorship', val: selectedCompany.mentorshipScore },
        { label: 'Promotion', val: selectedCompany.promotionScore },
      ]
    : [];

  const radarPolygonPoints = radarMetrics
    .map((m, idx) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
      const radius = (m.val / 5) * 78;
      const x = 110 + Math.cos(angle) * radius;
      const y = 110 + Math.sin(angle) * radius;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Target Company Intelligence Hub</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Research dossiers, culture dimension radar, interview loop intel, and warm referral contact queues.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.priorityTier.replace('_', ' ')})
              </option>
            ))}
          </select>
          <Button variant="secondary" leftIcon={<Download size={14} />} onClick={exportDossierMarkdown}>
            Export Dossier MD
          </Button>
        </div>
      </div>

      <div className="jt-grid-stats">
        <StatCard label="Tracked Companies" value={companies.length} delta={`${companies.filter((c) => c.priorityTier === 'tier_1').length} Tier-1 targets`} icon={<Building2 size={18} />} />
        <StatCard label="Top Fit Target" value={scoredComparison[0]?.name ?? '—'} delta={`${scoredComparison[0]?.desirability ?? 0}/100 desirability`} icon={<Compass size={18} />} />
        <StatCard label="Interview Rounds Logged" value={intelList.length} delta="Across target companies" icon={<Layers size={18} />} />
        <StatCard label="Warm Network Contacts" value={contacts.length} delta="Active referral & HM links" icon={<Users size={18} />} />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['directory', 'Company Watchlist'],
            ['dossier', 'Research Dossier & Culture Radar'],
            ['interview_intel', 'Interview Intel & Contacts'],
            ['compare', 'Side-by-Side Comparison'],
          ] as const
        ).map(([tab, label]) => (
          <Button
            key={tab}
            size="sm"
            variant={activeTab === tab ? 'primary' : 'secondary'}
            onClick={() => setActiveTab(tab)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'directory' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title="Target Company Directory"
              subtitle="Scored against your personal skill stack and work-mode preferences"
              actions={
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  <option value="all">All Tiers</option>
                  <option value="tier_1">Tier 1</option>
                  <option value="tier_2">Tier 2</option>
                  <option value="tier_3">Tier 3</option>
                </select>
              }
            />
            <CardBody>
              <DataTable
                columns={companyColumns}
                rows={filteredCompanies}
                rowKey={(r) => r.id}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Fit Preferences & Add Target" subtitle="Personalize tech-stack overlap scoring" />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Your Core Skill Stack (comma-separated)
                  <input
                    value={candidateSkillsInput}
                    onChange={(e) => setCandidateSkillsInput(e.target.value)}
                    style={{ width: '100%', marginTop: 4, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </label>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Preferred Remote Policy
                  <select
                    value={preferredRemote}
                    onChange={(e) => setPreferredRemote(e.target.value as RemotePolicy)}
                    style={{ width: '100%', marginTop: 4, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="remote_first">Remote First</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">Onsite</option>
                  </select>
                </label>
              </div>

              <form onSubmit={handleAddCompany} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <strong style={{ fontSize: 13 }}>Add Target Company</strong>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Company name (e.g., Vercel)"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input
                    value={newIndustry}
                    onChange={(e) => setNewIndustry(e.target.value)}
                    placeholder="Industry"
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as PriorityTier)}
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="tier_1">Tier 1</option>
                    <option value="tier_2">Tier 2</option>
                    <option value="tier_3">Tier 3</option>
                  </select>
                </div>
                <input
                  value={newStack}
                  onChange={(e) => setNewStack(e.target.value)}
                  placeholder="Tech stack (comma-separated)"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>
                  Add to Watchlist
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'dossier' && selectedCompany && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title={`${selectedCompany.name} — Strategic Dossier`}
              subtitle={`${selectedCompany.industry} · ${selectedCompany.fundingStage.replace(/_/g, ' ')} · Comp P${selectedCompany.compPercentile}`}
              actions={<FileText size={18} />}
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Mission & Business Model
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{selectedCompany.missionSummary}</p>
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    "Why This Company" Pitch
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{selectedCompany.whyPitch}</p>
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                    Tech Stack Alignment
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {selectedCompany.techStack.map((tech) => {
                      const hasSkill = candidateSkillSet.has(tech.toLowerCase());
                      return (
                        <Badge key={tech} tone={hasSkill ? 'success' : 'warning'}>
                          {tech} {hasSkill ? '✓' : ''}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="5-Dimension Culture Radar"
              subtitle="Autonomy, Work-Life Balance, Comp Fairness, Mentorship, Promotion"
              actions={<Star size={18} />}
            />
            <CardBody>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <svg viewBox="0 0 220 220" style={{ width: 220, height: 220 }}>
                  {[1, 2, 3, 4, 5].map((ring) => {
                    const pts = [0, 1, 2, 3, 4]
                      .map((idx) => {
                        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                        const r = (ring / 5) * 78;
                        return `${(110 + Math.cos(angle) * r).toFixed(1)},${(110 + Math.sin(angle) * r).toFixed(1)}`;
                      })
                      .join(' ');
                    return <polygon key={ring} points={pts} fill="none" stroke="#e2e8f0" strokeWidth="1" />;
                  })}
                  <polygon points={radarPolygonPoints} fill="rgba(79, 70, 229, 0.24)" stroke="#4f46e5" strokeWidth="2" />
                  {radarMetrics.map((m, idx) => {
                    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                    const x = 110 + Math.cos(angle) * 95;
                    const y = 110 + Math.sin(angle) * 95;
                    return (
                      <text key={m.label} x={x} y={y} textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">
                        {m.label}
                      </text>
                    );
                  })}
                </svg>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  {radarMetrics.map((m) => (
                    <div key={m.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span>{m.label}</span>
                      <strong>{m.val.toFixed(1)} / 5</strong>
                    </div>
                  ))}
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span>Stability Index</span>
                    <Badge tone="info">{selectedCompany.stabilityScore}/100</Badge>
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'interview_intel' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title={`Interview Loop Playbook — ${selectedCompany?.name ?? ''}`}
              subtitle="Logged round formats, pass-rate estimates, and recurring topics"
              actions={<ShieldCheck size={18} />}
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                {selectedIntel.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No rounds logged for this company yet.</p>
                ) : (
                  selectedIntel.map((item) => (
                    <div key={item.id} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{item.roundName}</strong>
                        <Badge tone="info">{item.durationMinutes}m · Pass ~{Math.round(item.passRate * 100)}%</Badge>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                        {item.roleFamily} · {item.roundFormat.replace(/_/g, ' ')} · Difficulty {item.difficulty}/5
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                        {item.topics.map((t) => (
                          <Badge key={t} tone="neutral">{t}</Badge>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddIntel} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <strong style={{ fontSize: 13 }}>Log Interview Round Intel</strong>
                <input
                  value={newRoundName}
                  onChange={(e) => setNewRoundName(e.target.value)}
                  placeholder="Round name (e.g., Distributed Systems Whiteboard)"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={newRoundTopics}
                    onChange={(e) => setNewRoundTopics(e.target.value)}
                    placeholder="Topics (comma-separated)"
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <Button type="submit" size="sm">Save Round</Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Warm Contacts & Follow-Up Queue"
              subtitle="Ranked by relationship warmth & company tier"
              actions={<MessageSquare size={18} />}
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                {selectedContacts.map((ct) => (
                  <div key={ct.id} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{ct.fullName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {ct.title} · {ct.relationshipType.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <Badge tone={ct.warmth >= 75 ? 'success' : 'info'}>Warmth {ct.warmth}</Badge>
                      <Badge tone="neutral">Due {ct.nextFollowUpDays}d</Badge>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddContact} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <strong style={{ fontSize: 13 }}>Add Company Contact</strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    placeholder="Full name"
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <input
                    value={newContactTitle}
                    onChange={(e) => setNewContactTitle(e.target.value)}
                    placeholder="Title"
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  <Button type="submit" size="sm">Add</Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'compare' && (
        <Card>
          <CardHeader
            title="Side-by-Side Target Company Comparison Matrix"
            subtitle="Composite ranking across culture, compensation percentile, stability, and tech stack overlap"
          />
          <CardBody>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                    <th style={{ padding: 10 }}>Company</th>
                    <th style={{ padding: 10 }}>Desirability</th>
                    <th style={{ padding: 10 }}>Comp Percentile</th>
                    <th style={{ padding: 10 }}>Culture Avg</th>
                    <th style={{ padding: 10 }}>Stability</th>
                    <th style={{ padding: 10 }}>Stack Match</th>
                    <th style={{ padding: 10 }}>Remote Policy</th>
                  </tr>
                </thead>
                <tbody>
                  {scoredComparison.map((row) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 10, fontWeight: 700 }}>{row.name}</td>
                      <td style={{ padding: 10 }}>
                        <Badge tone={row.desirability >= 80 ? 'success' : 'info'}>{row.desirability}/100</Badge>
                      </td>
                      <td style={{ padding: 10 }}>P{row.compPercentile}</td>
                      <td style={{ padding: 10 }}>{row.cultureAvg} / 5</td>
                      <td style={{ padding: 10 }}>{row.stabilityScore}/100</td>
                      <td style={{ padding: 10 }}>{row.techOverlapPct}%</td>
                      <td style={{ padding: 10 }}>{row.remotePolicy.replace(/_/g, ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
