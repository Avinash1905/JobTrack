import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Download,
  Filter,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type WorkMode = 'remote' | 'hybrid' | 'onsite';
type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'staff' | 'principal';
type EmploymentType = 'full_time' | 'contract' | 'internship';
type AlertCadence = 'instant' | 'daily' | 'weekly' | 'off';

interface SearchableRole {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  level: ExperienceLevel;
  employmentType: EmploymentType;
  salaryMin: number;
  salaryMax: number;
  skills: string[];
  postedDaysAgo: number;
  visaSponsored: boolean;
  isAgency: boolean;
  companyStage: 'seed' | 'series_a' | 'series_b' | 'growth' | 'public';
  baseFit: number;
}

interface FilterPresetItem {
  id: string;
  name: string;
  rawQuery: string;
  workModes: WorkMode[];
  levels: ExperienceLevel[];
  requiredSkills: string[];
  salaryMin: number;
  postedWithinDays: number | null;
  visaOnly: boolean;
  excludeAgencies: boolean;
  pinned: boolean;
  alertCadence: AlertCadence;
  lastHits: number;
  avgLatencyMs: number;
}

interface SynonymItem {
  id: string;
  canonical: string;
  synonyms: string[];
  group: 'skill' | 'role_title' | 'location' | 'seniority';
  boost: number;
}

const ROLE_CATALOG: readonly SearchableRole[] = [
  {
    id: 'job_01',
    title: 'Senior Backend Platform Engineer',
    company: 'Linear Systems',
    location: 'Remote (US/CA)',
    workMode: 'remote',
    level: 'senior',
    employmentType: 'full_time',
    salaryMin: 185000,
    salaryMax: 230000,
    skills: ['typescript', 'nodejs', 'postgresql', 'kubernetes', 'redis'],
    postedDaysAgo: 2,
    visaSponsored: true,
    isAgency: false,
    companyStage: 'series_b',
    baseFit: 94,
  },
  {
    id: 'job_02',
    title: 'Staff Distributed Systems Engineer',
    company: 'Chronicle Cloud',
    location: 'San Francisco, CA',
    workMode: 'hybrid',
    level: 'staff',
    employmentType: 'full_time',
    salaryMin: 225000,
    salaryMax: 275000,
    skills: ['go', 'kubernetes', 'terraform', 'postgresql', 'kafka'],
    postedDaysAgo: 4,
    visaSponsored: true,
    isAgency: false,
    companyStage: 'growth',
    baseFit: 91,
  },
  {
    id: 'job_03',
    title: 'Applied ML Infrastructure Engineer',
    company: 'VectorForge AI',
    location: 'Remote (Global)',
    workMode: 'remote',
    level: 'senior',
    employmentType: 'full_time',
    salaryMin: 195000,
    salaryMax: 245000,
    skills: ['python', 'pytorch', 'kubernetes', 'cuda', 'triton'],
    postedDaysAgo: 1,
    visaSponsored: false,
    isAgency: false,
    companyStage: 'series_a',
    baseFit: 88,
  },
  {
    id: 'job_04',
    title: 'Product Frontend Engineer (Design Systems)',
    company: 'Atelier Labs',
    location: 'New York, NY',
    workMode: 'hybrid',
    level: 'mid',
    employmentType: 'full_time',
    salaryMin: 145000,
    salaryMax: 180000,
    skills: ['typescript', 'react', 'css', 'accessibility', 'playwright'],
    postedDaysAgo: 6,
    visaSponsored: true,
    isAgency: false,
    companyStage: 'series_b',
    baseFit: 86,
  },
  {
    id: 'job_05',
    title: 'Founding Full-Stack Engineer',
    company: 'SignalMesh',
    location: 'Remote (US)',
    workMode: 'remote',
    level: 'senior',
    employmentType: 'full_time',
    salaryMin: 165000,
    salaryMax: 205000,
    skills: ['typescript', 'react', 'nodejs', 'postgresql', 'docker'],
    postedDaysAgo: 3,
    visaSponsored: false,
    isAgency: false,
    companyStage: 'seed',
    baseFit: 89,
  },
  {
    id: 'job_06',
    title: 'Enterprise Data Platform Contractor',
    company: 'Apex Talent Staffing',
    location: 'Chicago, IL',
    workMode: 'onsite',
    level: 'senior',
    employmentType: 'contract',
    salaryMin: 150000,
    salaryMax: 175000,
    skills: ['python', 'spark', 'snowflake', 'sql'],
    postedDaysAgo: 18,
    visaSponsored: false,
    isAgency: true,
    companyStage: 'public',
    baseFit: 68,
  },
  {
    id: 'job_07',
    title: 'Principal Security Architect',
    company: 'VaultEdge Corp',
    location: 'Seattle, WA',
    workMode: 'hybrid',
    level: 'principal',
    employmentType: 'full_time',
    salaryMin: 245000,
    salaryMax: 310000,
    skills: ['rust', 'go', 'kubernetes', 'iam', 'cryptography'],
    postedDaysAgo: 9,
    visaSponsored: true,
    isAgency: false,
    companyStage: 'public',
    baseFit: 82,
  },
  {
    id: 'job_08',
    title: 'Early-Career Software Engineer',
    company: 'Canopy Health',
    location: 'Boston, MA',
    workMode: 'hybrid',
    level: 'entry',
    employmentType: 'full_time',
    salaryMin: 115000,
    salaryMax: 138000,
    skills: ['typescript', 'react', 'python', 'postgresql'],
    postedDaysAgo: 5,
    visaSponsored: true,
    isAgency: false,
    companyStage: 'series_b',
    baseFit: 84,
  },
  {
    id: 'job_09',
    title: 'Site Reliability Engineer (Observability)',
    company: 'TelemetryOne',
    location: 'Remote (US/EU)',
    workMode: 'remote',
    level: 'mid',
    employmentType: 'full_time',
    salaryMin: 155000,
    salaryMax: 192000,
    skills: ['go', 'kubernetes', 'prometheus', 'terraform', 'linux'],
    postedDaysAgo: 11,
    visaSponsored: false,
    isAgency: false,
    companyStage: 'growth',
    baseFit: 85,
  },
  {
    id: 'job_10',
    title: 'Developer Experience Engineer',
    company: 'BuildKit Studio',
    location: 'Austin, TX',
    workMode: 'remote',
    level: 'senior',
    employmentType: 'full_time',
    salaryMin: 172000,
    salaryMax: 215000,
    skills: ['typescript', 'rust', 'nodejs', 'vite', 'graphql'],
    postedDaysAgo: 2,
    visaSponsored: true,
    isAgency: false,
    companyStage: 'series_a',
    baseFit: 92,
  },
];

const INITIAL_PRESETS: FilterPresetItem[] = [
  {
    id: 'sch_preset_01',
    name: 'Remote Senior TypeScript / Platform',
    rawQuery: '(backend OR platform OR developer) AND typescript',
    workModes: ['remote'],
    levels: ['senior', 'staff'],
    requiredSkills: ['typescript'],
    salaryMin: 160000,
    postedWithinDays: 14,
    visaOnly: false,
    excludeAgencies: true,
    pinned: true,
    alertCadence: 'daily',
    lastHits: 3,
    avgLatencyMs: 14,
  },
  {
    id: 'sch_preset_02',
    name: 'Visa-Friendly Infra & Kubernetes',
    rawQuery: 'kubernetes OR go OR rust',
    workModes: ['remote', 'hybrid'],
    levels: ['senior', 'staff', 'principal'],
    requiredSkills: ['kubernetes'],
    salaryMin: 180000,
    postedWithinDays: 30,
    visaOnly: true,
    excludeAgencies: true,
    pinned: true,
    alertCadence: 'instant',
    lastHits: 3,
    avgLatencyMs: 18,
  },
  {
    id: 'sch_preset_03',
    name: 'Full-Stack React + Postgres Startups',
    rawQuery: 'react AND postgresql',
    workModes: ['remote', 'hybrid'],
    levels: ['entry', 'mid', 'senior'],
    requiredSkills: ['react', 'postgresql'],
    salaryMin: 110000,
    postedWithinDays: 30,
    visaOnly: false,
    excludeAgencies: true,
    pinned: false,
    alertCadence: 'weekly',
    lastHits: 3,
    avgLatencyMs: 12,
  },
];

const INITIAL_SYNONYMS: SynonymItem[] = [
  { id: 'syn_1', canonical: 'typescript', synonyms: ['ts', 'ts-node'], group: 'skill', boost: 1.2 },
  { id: 'syn_2', canonical: 'kubernetes', synonyms: ['k8s', 'eks', 'gke'], group: 'skill', boost: 1.25 },
  { id: 'syn_3', canonical: 'postgresql', synonyms: ['postgres', 'psql', 'pg'], group: 'skill', boost: 1.15 },
  { id: 'syn_4', canonical: 'backend', synonyms: ['server', 'platform', 'distributed'], group: 'role_title', boost: 1.3 },
  { id: 'syn_5', canonical: 'staff', synonyms: ['l6', 'principal', 'architect'], group: 'seniority', boost: 1.2 },
];

const SKILL_PALETTE = ['typescript', 'react', 'nodejs', 'go', 'python', 'rust', 'kubernetes', 'postgresql', 'terraform', 'pytorch'];

export const SearchFiltersWorkbenchPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'explorer' | 'presets' | 'synonyms' | 'diagnostics'>('explorer');
  const [rawQuery, setRawQuery] = useState('(backend OR platform OR developer) AND typescript');
  const [workModes, setWorkModes] = useState<WorkMode[]>(['remote', 'hybrid']);
  const [levels, setLevels] = useState<ExperienceLevel[]>(['senior', 'staff', 'mid']);
  const [requiredSkills, setRequiredSkills] = useState<string[]>(['typescript']);
  const [salaryMin, setSalaryMin] = useState<number>(140000);
  const [postedWithinDays, setPostedWithinDays] = useState<number | null>(30);
  const [visaOnly, setVisaOnly] = useState<boolean>(false);
  const [excludeAgencies, setExcludeAgencies] = useState<boolean>(true);
  const [applySynonyms, setApplySynonyms] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<'relevance' | 'salary' | 'freshness'>('relevance');

  const [presets, setPresets] = useState<FilterPresetItem[]>(INITIAL_PRESETS);
  const [newPresetName, setNewPresetName] = useState('');
  const [synonyms, setSynonyms] = useState<SynonymItem[]>(INITIAL_SYNONYMS);
  const [newCanonical, setNewCanonical] = useState('');
  const [newSynonymList, setNewSynonymList] = useState('');
  const [copiedQuery, setCopiedQuery] = useState(false);

  const synonymLookup = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of synonyms) {
      map.set(item.canonical.toLowerCase(), [item.canonical.toLowerCase(), ...item.synonyms.map((s) => s.toLowerCase())]);
    }
    return map;
  }, [synonyms]);

  const filteredResults = useMemo(() => {
    const qTokens = rawQuery
      .toLowerCase()
      .replace(/[()"]/g, ' ')
      .split(/\s+/)
      .filter((t) => t && t !== 'and' && t !== 'or' && t !== 'not');

    const matches = ROLE_CATALOG.filter((role) => {
      if (workModes.length > 0 && !workModes.includes(role.workMode)) return false;
      if (levels.length > 0 && !levels.includes(role.level)) return false;
      if (role.salaryMax < salaryMin) return false;
      if (postedWithinDays !== null && role.postedDaysAgo > postedWithinDays) return false;
      if (visaOnly && !role.visaSponsored) return false;
      if (excludeAgencies && role.isAgency) return false;

      const haystack = `${role.title} ${role.company} ${role.location} ${role.skills.join(' ')}`.toLowerCase();
      if (requiredSkills.length > 0) {
        const hasSkill = requiredSkills.some((sk) => role.skills.includes(sk.toLowerCase()));
        if (!hasSkill) return false;
      }

      if (qTokens.length > 0) {
        const anyQueryHit = qTokens.some((tok) => {
          const variants = applySynonyms ? (synonymLookup.get(tok) ?? [tok]) : [tok];
          return variants.some((v) => haystack.includes(v));
        });
        if (!anyQueryHit) return false;
      }
      return true;
    }).map((role) => {
      const skillCoverage =
        requiredSkills.length > 0
          ? requiredSkills.filter((sk) => role.skills.includes(sk)).length / requiredSkills.length
          : 1;
      const computedScore = Math.min(99, Math.round(role.baseFit * 0.72 + skillCoverage * 24 + (role.postedDaysAgo <= 3 ? 4 : 0)));
      return { ...role, computedScore };
    });

    matches.sort((a, b) => {
      if (sortBy === 'salary') return b.salaryMax - a.salaryMax;
      if (sortBy === 'freshness') return a.postedDaysAgo - b.postedDaysAgo;
      return b.computedScore - a.computedScore;
    });

    return matches;
  }, [rawQuery, workModes, levels, requiredSkills, salaryMin, postedWithinDays, visaOnly, excludeAgencies, applySynonyms, sortBy, synonymLookup]);

  const facetCounts = useMemo(() => {
    const byWorkMode: Record<WorkMode, number> = { remote: 0, hybrid: 0, onsite: 0 };
    const bySkill = new Map<string, number>();
    const byStage = new Map<string, number>();
    for (const r of filteredResults) {
      byWorkMode[r.workMode] += 1;
      byStage.set(r.companyStage, (byStage.get(r.companyStage) ?? 0) + 1);
      for (const sk of r.skills) {
        bySkill.set(sk, (bySkill.get(sk) ?? 0) + 1);
      }
    }
    return {
      byWorkMode,
      topSkills: [...bySkill.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7),
      byStage: [...byStage.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [filteredResults]);

  const serializedFilterDsl = useMemo(() => {
    const parts: string[] = [];
    if (rawQuery.trim()) parts.push(rawQuery.trim());
    if (workModes.length > 0) parts.push(`workMode:${workModes.join(',')}`);
    if (levels.length > 0) parts.push(`level:${levels.join(',')}`);
    if (requiredSkills.length > 0) parts.push(`skills:${requiredSkills.join(',')}`);
    if (salaryMin > 0) parts.push(`salary>=${salaryMin}`);
    if (postedWithinDays !== null) parts.push(`postedWithin:${postedWithinDays}d`);
    if (visaOnly) parts.push('visa:true');
    if (excludeAgencies) parts.push('-agency:true');
    return parts.join(' ');
  }, [rawQuery, workModes, levels, requiredSkills, salaryMin, postedWithinDays, visaOnly, excludeAgencies]);

  const toggleWorkMode = (mode: WorkMode) => {
    setWorkModes((prev) => (prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]));
  };

  const toggleLevel = (lvl: ExperienceLevel) => {
    setLevels((prev) => (prev.includes(lvl) ? prev.filter((l) => l !== lvl) : [...prev, lvl]));
  };

  const toggleSkill = (skill: string) => {
    setRequiredSkills((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));
  };

  const handleSavePreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    const nextItem: FilterPresetItem = {
      id: `sch_${Date.now()}`,
      name: trimmed,
      rawQuery,
      workModes: [...workModes],
      levels: [...levels],
      requiredSkills: [...requiredSkills],
      salaryMin,
      postedWithinDays,
      visaOnly,
      excludeAgencies,
      pinned: false,
      alertCadence: 'daily',
      lastHits: filteredResults.length,
      avgLatencyMs: 13,
    };
    setPresets((prev) => [nextItem, ...prev]);
    setNewPresetName('');
  };

  const applyPreset = (preset: FilterPresetItem) => {
    setRawQuery(preset.rawQuery);
    setWorkModes([...preset.workModes]);
    setLevels([...preset.levels]);
    setRequiredSkills([...preset.requiredSkills]);
    setSalaryMin(preset.salaryMin);
    setPostedWithinDays(preset.postedWithinDays);
    setVisaOnly(preset.visaOnly);
    setExcludeAgencies(preset.excludeAgencies);
    setActiveTab('explorer');
  };

  const resetFilters = () => {
    setRawQuery('');
    setWorkModes([]);
    setLevels([]);
    setRequiredSkills([]);
    setSalaryMin(0);
    setPostedWithinDays(null);
    setVisaOnly(false);
    setExcludeAgencies(false);
  };

  const handleAddSynonym = () => {
    const canon = newCanonical.trim().toLowerCase();
    const syns = newSynonymList
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!canon || syns.length === 0) return;
    setSynonyms((prev) => [
      { id: `syn_${Date.now()}`, canonical: canon, synonyms: syns, group: 'skill', boost: 1.2 },
      ...prev,
    ]);
    setNewCanonical('');
    setNewSynonymList('');
  };

  const resultColumns: TableColumn<(typeof filteredResults)[number]>[] = [
    {
      key: 'title',
      header: 'Role & Company',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {r.company} · {r.location}
          </div>
        </div>
      ),
    },
    {
      key: 'workMode',
      header: 'Arrangement',
      render: (r) => <Badge tone={r.workMode === 'remote' ? 'success' : 'info'}>{r.workMode}</Badge>,
    },
    {
      key: 'level',
      header: 'Level',
      render: (r) => <span style={{ textTransform: 'capitalize' }}>{r.level}</span>,
    },
    {
      key: 'salaryMax',
      header: 'Annual Comp',
      render: (r) => (
        <span>
          ${Math.round(r.salaryMin / 1000)}k–${Math.round(r.salaryMax / 1000)}k
        </span>
      ),
    },
    {
      key: 'skills',
      header: 'Matched Stack',
      render: (r) => (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {r.skills.slice(0, 4).map((sk) => (
            <Badge key={sk} tone={requiredSkills.includes(sk) ? 'info' : 'neutral'}>
              {sk}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'computedScore',
      header: 'Fit Score',
      render: (r) => (
        <Badge tone={r.computedScore >= 88 ? 'success' : r.computedScore >= 75 ? 'info' : 'warning'}>
          {r.computedScore}%
        </Badge>
      ),
    },
  ];

  const maxSkillCount = Math.max(1, ...facetCounts.topSkills.map(([, c]) => c));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Faceted Search & Filter Workbench</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Boolean query compiler, multi-facet distribution analytics, synonym expansion, and saved alert presets
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['explorer', 'presets', 'synonyms', 'diagnostics'] as const).map((tab) => (
            <Button
              key={tab}
              size="sm"
              variant={activeTab === tab ? 'primary' : 'secondary'}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'explorer'
                ? 'Facet Explorer'
                : tab === 'presets'
                  ? `Saved Presets (${presets.length})`
                  : tab === 'synonyms'
                    ? `Synonyms (${synonyms.length})`
                    : 'Zero-Result Diagnostics'}
            </Button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        <StatCard label="Matching Roles" value={filteredResults.length} delta={`of ${ROLE_CATALOG.length} indexed open roles`} icon={<Search size={18} />} />
        <StatCard label="Pinned Presets" value={presets.filter((p) => p.pinned).length} delta={`${presets.filter((p) => p.alertCadence !== 'off').length} alerts active`} icon={<Pin size={18} />} />
        <StatCard label="Synonym Boost Rules" value={synonyms.length} delta={applySynonyms ? 'Expansion active' : 'Exact tokens only'} icon={<Sparkles size={18} />} />
        <StatCard
          label="Top Match Score"
          value={filteredResults[0] ? `${filteredResults[0].computedScore}%` : '—'}
          delta="Weighted BM25 + facet coverage"
          icon={<BarChart3 size={18} />}
        />
      </div>

      {activeTab === 'explorer' && (
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
          <Card>
            <CardHeader
              title="Facet Controls"
              subtitle="Combine structured facets with Boolean syntax"
              actions={
                <Button size="sm" variant="ghost" onClick={resetFilters} leftIcon={<RefreshCw size={13} />}>
                  Reset
                </Button>
              }
            />
            <CardBody>
              <div style={{ display: 'grid', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Work Arrangement</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(['remote', 'hybrid', 'onsite'] as const).map((wm) => (
                      <Button
                        key={wm}
                        size="sm"
                        variant={workModes.includes(wm) ? 'primary' : 'secondary'}
                        onClick={() => toggleWorkMode(wm)}
                      >
                        {wm} ({facetCounts.byWorkMode[wm]})
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Seniority Level</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(['entry', 'mid', 'senior', 'staff', 'principal'] as const).map((lvl) => (
                      <Button
                        key={lvl}
                        size="sm"
                        variant={levels.includes(lvl) ? 'primary' : 'secondary'}
                        onClick={() => toggleLevel(lvl)}
                      >
                        {lvl}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                    Minimum Annual Compensation: ${salaryMin.toLocaleString()}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={260000}
                    step={10000}
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Freshness Window</div>
                  <select
                    value={postedWithinDays ?? ''}
                    onChange={(e) => setPostedWithinDays(e.target.value ? Number(e.target.value) : null)}
                    style={{ width: '100%', padding: 8, borderRadius: 6 }}
                  >
                    <option value="">Any posting age</option>
                    <option value="3">Last 3 days</option>
                    <option value="7">Last 7 days</option>
                    <option value="14">Last 14 days</option>
                    <option value="30">Last 30 days</option>
                  </select>
                </div>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Required Skills</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {SKILL_PALETTE.map((sk) => (
                      <Button
                        key={sk}
                        size="sm"
                        variant={requiredSkills.includes(sk) ? 'primary' : 'ghost'}
                        onClick={() => toggleSkill(sk)}
                      >
                        {sk}
                      </Button>
                    ))}
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={visaOnly} onChange={(e) => setVisaOnly(e.target.checked)} />
                  Visa sponsorship required
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={excludeAgencies} onChange={(e) => setExcludeAgencies(e.target.checked)} />
                  Exclude staffing agencies
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={applySynonyms} onChange={(e) => setApplySynonyms(e.target.checked)} />
                  Expand query with synonym graph
                </label>
              </div>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gap: 16 }}>
            <Card>
              <CardHeader
                title="Boolean Query Bar & DSL Compiler"
                subtitle="Combine parentheses, OR/AND operators, quoted phrases, and directives"
                actions={
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={copiedQuery ? <Check size={14} /> : <Copy size={14} />}
                    onClick={() => {
                      navigator.clipboard?.writeText(serializedFilterDsl);
                      setCopiedQuery(true);
                      setTimeout(() => setCopiedQuery(false), 1800);
                    }}
                  >
                    {copiedQuery ? 'Copied DSL' : 'Copy DSL'}
                  </Button>
                }
              />
              <CardBody>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      value={rawQuery}
                      onChange={(e) => setRawQuery(e.target.value)}
                      placeholder='e.g. (backend OR platform) AND "distributed systems" -agency'
                      style={{ flex: 1, padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                    />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                      style={{ padding: '8px 10px', borderRadius: 6 }}
                    >
                      <option value="relevance">Sort: Relevance</option>
                      <option value="salary">Sort: Top Comp</option>
                      <option value="freshness">Sort: Most Recent</option>
                    </select>
                  </div>
                  <div style={{ padding: 10, borderRadius: 6, background: 'var(--surface-muted)', fontFamily: 'monospace', fontSize: 12 }}>
                    {serializedFilterDsl || '(unfiltered catalog query)'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="Save current filter configuration as preset..."
                      style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                    />
                    <Button size="sm" onClick={handleSavePreset} leftIcon={<Plus size={14} />}>
                      Save Preset
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Live Facet Histogram (Matching Pool)"
                subtitle="Real-time distribution across skills and funding stages"
              />
              <CardBody>
                {facetCounts.topSkills.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', padding: 12 }}>
                    <AlertTriangle size={18} />
                    <span>Zero matching roles. Relax salary floor or clear required skill intersections.</span>
                  </div>
                ) : (
                  <svg width="100%" height={Math.max(120, facetCounts.topSkills.length * 26 + 16)} role="img" aria-label="Skill facet distribution">
                    {facetCounts.topSkills.map(([skill, count], idx) => {
                      const y = idx * 26 + 8;
                      const barWidthPct = Math.round((count / maxSkillCount) * 62);
                      return (
                        <g key={skill} transform={`translate(0, ${y})`}>
                          <text x={4} y={14} fontSize={12} fill="currentColor">
                            {skill}
                          </text>
                          <rect x={110} y={3} width={`${barWidthPct}%`} height={14} rx={4} fill="#4f46e5" opacity={0.85} />
                          <text x="82%" y={14} fontSize={12} fill="currentColor">
                            {count} roles
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Ranked Matching Roles"
                subtitle={`Showing ${filteredResults.length} candidates evaluated via AST + synonym expansion`}
              />
              <CardBody>
                <DataTable
                  columns={resultColumns}
                  rows={filteredResults}
                  rowKey={(r) => r.id}
                  emptyMessage="No roles matched your active facet combination."
                />
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'presets' && (
        <Card>
          <CardHeader
            title="Saved Search Presets & Alert Rules"
            subtitle="One-click replay, alert cadence management, and JSON export"
            actions={
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Download size={14} />}
                onClick={() => {
                  const blob = new Blob([JSON.stringify(presets, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'search-presets.json';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Export JSON
              </Button>
            }
          />
          <CardBody>
            <div style={{ display: 'grid', gap: 10 }}>
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: 12,
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>{preset.name}</strong>
                      {preset.pinned && <Badge tone="info">Pinned</Badge>}
                      <StatusPill status={preset.alertCadence === 'off' ? 'cancelled' : 'active'} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      Query: <code>{preset.rawQuery || '(none)'}</code> · Salary ≥ ${preset.salaryMin.toLocaleString()} · Avg {preset.avgLatencyMs}ms
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button size="sm" variant="primary" onClick={() => applyPreset(preset)} leftIcon={<Filter size={13} />}>
                      Load in Explorer
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setPresets((prev) =>
                          prev.map((p) => (p.id === preset.id ? { ...p, pinned: !p.pinned } : p))
                        )
                      }
                    >
                      {preset.pinned ? 'Unpin' : 'Pin'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPresets((prev) => prev.filter((p) => p.id !== preset.id))}
                      leftIcon={<Trash2 size={13} />}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'synonyms' && (
        <Card>
          <CardHeader
            title="Domain Synonym Dictionary"
            subtitle="Expand terse tokens (e.g., k8s, ts, pg) into canonical job taxonomy terms"
          />
          <CardBody>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={newCanonical}
                onChange={(e) => setNewCanonical(e.target.value)}
                placeholder="Canonical term (e.g. graphql)"
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
              <input
                type="text"
                value={newSynonymList}
                onChange={(e) => setNewSynonymList(e.target.value)}
                placeholder="Comma-separated synonyms (e.g. gql, apollo)"
                style={{ flex: 1, minWidth: 220, padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
              />
              <Button size="sm" onClick={handleAddSynonym} leftIcon={<Plus size={14} />}>
                Add Rule
              </Button>
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {synonyms.map((syn) => (
                <div
                  key={syn.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 6,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <strong>{syn.canonical}</strong> → {syn.synonyms.join(', ')}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Badge tone="neutral">{syn.group}</Badge>
                    <Badge tone="info">boost {syn.boost}x</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'diagnostics' && (
        <Card>
          <CardHeader
            title="Zero-Result Relaxation & Query Health"
            subtitle="Automated bottleneck detection when facet intersections become over-constrained"
          />
          <CardBody>
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sliders size={18} />
                <span>
                  Current query restrictiveness:{' '}
                  <strong>
                    {filteredResults.length === 0
                      ? 'Over-constrained (0 hits)'
                      : filteredResults.length <= 2
                        ? 'Highly focused'
                        : 'Healthy candidate density'}
                  </strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" variant="secondary" onClick={() => setSalaryMin(120000)}>
                  Relax Salary Floor to $120k
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setPostedWithinDays(null)}>
                  Remove Freshness Cap
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setRequiredSkills((prev) => prev.slice(0, 1))}>
                  Keep Single Primary Skill
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
};
