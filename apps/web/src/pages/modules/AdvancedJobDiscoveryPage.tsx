import { useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bookmark,
  Compass,
  Download,
  Filter,
  Globe,
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type WorkMode = 'remote' | 'hybrid' | 'onsite';
type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'staff';
type RecommendationTier = 'top_pick' | 'strong_fit' | 'stretch' | 'monitor' | 'skip';
type TriageDecision = 'shortlisted' | 'deep_dive' | 'applied' | 'snoozed' | 'dismissed';

interface DiscoveryJobItem {
  id: string;
  companyName: string;
  title: string;
  location: string;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  nominalMinUsd: number;
  nominalMaxUsd: number;
  colaIndex: number;
  skills: string[];
  publishedDaysAgo: number;
  source: string;
  triageDecision: TriageDecision | null;
}

interface SavedBooleanQuery {
  id: string;
  name: string;
  rawQuery: string;
  cadence: 'realtime' | 'daily' | 'weekly';
  pinned: boolean;
  lastMatches: number;
}

interface FeedConnector {
  id: string;
  name: string;
  sourceType: 'greenhouse' | 'lever' | 'ashby' | 'rss';
  status: 'active' | 'paused';
  intervalMinutes: number;
  totalIngested: number;
}

const INITIAL_JOBS: DiscoveryJobItem[] = [
  {
    id: 'job_01JDISCOVERY00001',
    companyName: 'Linear',
    title: 'Senior Distributed Systems Engineer',
    location: 'San Francisco, CA',
    workMode: 'remote',
    experienceLevel: 'senior',
    nominalMinUsd: 195000,
    nominalMaxUsd: 245000,
    colaIndex: 1.0,
    skills: ['typescript', 'postgresql', 'react', 'distributed systems', 'node.js'],
    publishedDaysAgo: 1,
    source: 'ashby',
    triageDecision: 'shortlisted',
  },
  {
    id: 'job_01JDISCOVERY00002',
    companyName: 'Stripe',
    title: 'Staff Backend Engineer, Ledger Infrastructure',
    location: 'Seattle, WA',
    workMode: 'hybrid',
    experienceLevel: 'staff',
    nominalMinUsd: 235000,
    nominalMaxUsd: 295000,
    colaIndex: 1.28,
    skills: ['go', 'java', 'postgresql', 'kafka', 'distributed systems', 'aws'],
    publishedDaysAgo: 3,
    source: 'greenhouse',
    triageDecision: 'deep_dive',
  },
  {
    id: 'job_01JDISCOVERY00003',
    companyName: 'Vercel',
    title: 'Senior Platform Engineer, Edge Runtime',
    location: 'Remote (US)',
    workMode: 'remote',
    experienceLevel: 'senior',
    nominalMinUsd: 185000,
    nominalMaxUsd: 225000,
    colaIndex: 1.0,
    skills: ['rust', 'typescript', 'node.js', 'kubernetes', 'aws'],
    publishedDaysAgo: 2,
    source: 'greenhouse',
    triageDecision: null,
  },
  {
    id: 'job_01JDISCOVERY00004',
    companyName: 'Datadog',
    title: 'Senior Query Engine Engineer',
    location: 'New York, NY',
    workMode: 'hybrid',
    experienceLevel: 'senior',
    nominalMinUsd: 205000,
    nominalMaxUsd: 255000,
    colaIndex: 1.44,
    skills: ['go', 'rust', 'kafka', 'kubernetes', 'prometheus'],
    publishedDaysAgo: 5,
    source: 'greenhouse',
    triageDecision: null,
  },
  {
    id: 'job_01JDISCOVERY00005',
    companyName: 'Figma',
    title: 'Product Engineer, Design Systems',
    location: 'San Francisco, CA',
    workMode: 'hybrid',
    experienceLevel: 'mid',
    nominalMinUsd: 170000,
    nominalMaxUsd: 210000,
    colaIndex: 1.48,
    skills: ['typescript', 'react', 'css', 'accessibility', 'testing'],
    publishedDaysAgo: 7,
    source: 'lever',
    triageDecision: 'applied',
  },
  {
    id: 'job_01JDISCOVERY00006',
    companyName: 'Anthropic',
    title: 'Senior Evaluation Infrastructure Engineer',
    location: 'San Francisco, CA',
    workMode: 'hybrid',
    experienceLevel: 'senior',
    nominalMinUsd: 240000,
    nominalMaxUsd: 310000,
    colaIndex: 1.48,
    skills: ['python', 'typescript', 'postgresql', 'kubernetes', 'llm'],
    publishedDaysAgo: 2,
    source: 'ashby',
    triageDecision: 'shortlisted',
  },
  {
    id: 'job_01JDISCOVERY00007',
    companyName: 'Grafana Labs',
    title: 'Senior Backend Engineer, Tempo Tracing',
    location: 'Remote (US/EU)',
    workMode: 'remote',
    experienceLevel: 'senior',
    nominalMinUsd: 168000,
    nominalMaxUsd: 202000,
    colaIndex: 1.0,
    skills: ['go', 'kubernetes', 'prometheus', 'distributed systems', 'aws'],
    publishedDaysAgo: 9,
    source: 'greenhouse',
    triageDecision: null,
  },
  {
    id: 'job_01JDISCOVERY00008',
    companyName: 'PostHog',
    title: 'Fullstack Product Engineer',
    location: 'Remote',
    workMode: 'remote',
    experienceLevel: 'mid',
    nominalMinUsd: 155000,
    nominalMaxUsd: 190000,
    colaIndex: 1.0,
    skills: ['typescript', 'react', 'python', 'postgresql', 'kafka'],
    publishedDaysAgo: 4,
    source: 'ashby',
    triageDecision: null,
  },
];

const INITIAL_QUERIES: SavedBooleanQuery[] = [
  {
    id: 'sch_01DISCOVERYQ1',
    name: 'Remote Senior TS + Postgres',
    rawQuery: '(typescript OR go) AND postgresql AND mode:remote NOT intern',
    cadence: 'daily',
    pinned: true,
    lastMatches: 14,
  },
  {
    id: 'sch_01DISCOVERYQ2',
    name: 'AI Eval & Infra',
    rawQuery: '(python OR typescript) AND (llm OR "distributed systems")',
    cadence: 'realtime',
    pinned: true,
    lastMatches: 9,
  },
  {
    id: 'sch_01DISCOVERYQ3',
    name: 'Observability & Tracing',
    rawQuery: '(go OR rust) AND (kubernetes OR prometheus)',
    cadence: 'weekly',
    pinned: false,
    lastMatches: 6,
  },
];

const INITIAL_FEEDS: FeedConnector[] = [
  {
    id: 'imp_01FEED01',
    name: 'Ashby AI & DevTools Watchlist',
    sourceType: 'ashby',
    status: 'active',
    intervalMinutes: 60,
    totalIngested: 184,
  },
  {
    id: 'imp_01FEED02',
    name: 'Greenhouse Infra Engineering',
    sourceType: 'greenhouse',
    status: 'active',
    intervalMinutes: 180,
    totalIngested: 412,
  },
  {
    id: 'imp_01FEED03',
    name: 'Lever Design Systems RSS',
    sourceType: 'lever',
    status: 'paused',
    intervalMinutes: 360,
    totalIngested: 79,
  },
];

function evaluateQueryMatch(rawQuery: string, job: DiscoveryJobItem): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;
  const corpus = `${job.title} ${job.companyName} ${job.location} ${job.workMode} ${job.experienceLevel} ${job.skills.join(' ')}`.toLowerCase();

  const orClauses = trimmed.split(/\s+or\s+/i);
  return orClauses.some((clause) => {
    const tokens = clause
      .replace(/[()]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 0 && t !== 'and');

    let negateNext = false;
    for (const token of tokens) {
      if (token === 'not') {
        negateNext = true;
        continue;
      }
      let matched = false;
      if (token.startsWith('mode:')) {
        matched = job.workMode === token.slice(5);
      } else if (token.startsWith('level:')) {
        matched = job.experienceLevel === token.slice(6);
      } else if (token.startsWith('company:')) {
        matched = job.companyName.toLowerCase().includes(token.slice(8));
      } else {
        const cleanTerm = token.replace(/^"|"$/g, '');
        matched = corpus.includes(cleanTerm);
      }
      if (negateNext) {
        if (matched) return false;
        negateNext = false;
      } else if (!matched) {
        return false;
      }
    }
    return true;
  });
}

function scoreDiscoveryJob(
  job: DiscoveryJobItem,
  candidateSkills: readonly string[],
  targetCompUsd: number,
  preferredMode: WorkMode | 'all'
) {
  const candidateSet = new Set(candidateSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const matched = job.skills.filter((s) => candidateSet.has(s.toLowerCase()));
  const missing = job.skills.filter((s) => !candidateSet.has(s.toLowerCase()));

  const skillScore =
    job.skills.length > 0
      ? Math.round(25 + (matched.length / job.skills.length) * 75)
      : 70;
  const colaAdjMax = Math.round(job.nominalMaxUsd / job.colaIndex);
  const compRatio = targetCompUsd > 0 ? colaAdjMax / targetCompUsd : 1;
  const compScore =
    compRatio >= 1.2 ? 98 : compRatio >= 1.0 ? 86 : compRatio >= 0.85 ? 68 : 42;
  const locScore =
    preferredMode === 'all' || job.workMode === preferredMode
      ? 96
      : job.workMode === 'remote'
      ? 85
      : 54;
  const freshnessScore =
    job.publishedDaysAgo <= 2 ? 100 : job.publishedDaysAgo <= 5 ? 86 : 64;
  const overall = Math.round(
    (skillScore * 0.45 + compScore * 0.25 + locScore * 0.18 + freshnessScore * 0.12) * 10
  ) / 10;

  let tier: RecommendationTier = 'skip';
  if (overall >= 85) tier = 'top_pick';
  else if (overall >= 70) tier = 'strong_fit';
  else if (overall >= 52) tier = 'stretch';
  else if (overall >= 35) tier = 'monitor';

  return {
    overall,
    skillScore,
    compScore,
    locScore,
    freshnessScore,
    colaAdjMax,
    matched,
    missing,
    tier,
  };
}

export function AdvancedJobDiscoveryPage() {
  const [activeTab, setActiveTab] = useState<'feed' | 'queries' | 'connectors' | 'analytics'>('feed');
  const [jobs, setJobs] = useState<DiscoveryJobItem[]>(INITIAL_JOBS);
  const [queries, setQueries] = useState<SavedBooleanQuery[]>(INITIAL_QUERIES);
  const [feeds, setFeeds] = useState<FeedConnector[]>(INITIAL_FEEDS);
  const [booleanQuery, setBooleanQuery] = useState('(typescript OR go) AND postgresql');
  const [candidateSkillsInput, setCandidateSkillsInput] = useState(
    'typescript, react, postgresql, node.js, kubernetes, aws, distributed systems'
  );
  const [preferredMode, setPreferredMode] = useState<WorkMode | 'all'>('all');
  const [targetCompUsd, setTargetCompUsd] = useState<number>(185000);
  const [tierFilter, setTierFilter] = useState<RecommendationTier | 'all'>('all');
  const [showDismissed, setShowDismissed] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>(INITIAL_JOBS[0]?.id ?? '');
  const [sortBy, setSortBy] = useState<string>('overall');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [newQueryName, setNewQueryName] = useState('');
  const [newFeedName, setNewFeedName] = useState('');
  const [newFeedType, setNewFeedType] = useState<FeedConnector['sourceType']>('ashby');

  const candidateSkills = useMemo(
    () => candidateSkillsInput.split(',').map((s) => s.trim()).filter(Boolean),
    [candidateSkillsInput]
  );

  const scoredJobs = useMemo(() => {
    const list = jobs
      .filter((job) => showDismissed || job.triageDecision !== 'dismissed')
      .filter((job) => evaluateQueryMatch(booleanQuery, job))
      .map((job) => ({
        job,
        eval: scoreDiscoveryJob(job, candidateSkills, targetCompUsd, preferredMode),
      }))
      .filter((entry) => tierFilter === 'all' || entry.eval.tier === tierFilter);

    list.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'colaAdjMax') return (a.eval.colaAdjMax - b.eval.colaAdjMax) * mul;
      if (sortBy === 'company') return a.job.companyName.localeCompare(b.job.companyName) * mul;
      if (sortBy === 'freshness') return (b.job.publishedDaysAgo - a.job.publishedDaysAgo) * mul;
      return (a.eval.overall - b.eval.overall) * mul;
    });

    return list;
  }, [jobs, showDismissed, booleanQuery, candidateSkills, targetCompUsd, preferredMode, tierFilter, sortBy, sortDir]);

  const selectedEntry = useMemo(
    () => scoredJobs.find((e) => e.job.id === selectedJobId) ?? scoredJobs[0] ?? null,
    [scoredJobs, selectedJobId]
  );

  const analytics = useMemo(() => {
    const tierCounts: Record<RecommendationTier, number> = {
      top_pick: 0,
      strong_fit: 0,
      stretch: 0,
      monitor: 0,
      skip: 0,
    };
    const missingMap = new Map<string, number>();
    let scoreTotal = 0;

    for (const item of scoredJobs) {
      scoreTotal += item.eval.overall;
      tierCounts[item.eval.tier] += 1;
      for (const sk of item.eval.missing) {
        missingMap.set(sk, (missingMap.get(sk) ?? 0) + 1);
      }
    }

    const shortlisted = jobs.filter((j) => j.triageDecision === 'shortlisted').length;
    const avgScore = scoredJobs.length > 0 ? Math.round((scoreTotal / scoredJobs.length) * 10) / 10 : 0;
    const topMissing = Array.from(missingMap.entries())
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return { tierCounts, shortlisted, avgScore, topMissing };
  }, [scoredJobs, jobs]);

  function updateTriage(jobId: string, decision: TriageDecision) {
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, triageDecision: decision } : j))
    );
  }

  function handleSaveQuery(e: FormEvent) {
    e.preventDefault();
    if (!newQueryName.trim() || !booleanQuery.trim()) return;
    const created: SavedBooleanQuery = {
      id: `sch_${Date.now()}`,
      name: newQueryName.trim(),
      rawQuery: booleanQuery.trim(),
      cadence: 'daily',
      pinned: false,
      lastMatches: scoredJobs.length,
    };
    setQueries((prev) => [created, ...prev]);
    setNewQueryName('');
  }

  function handleAddFeed(e: FormEvent) {
    e.preventDefault();
    if (!newFeedName.trim()) return;
    const created: FeedConnector = {
      id: `imp_${Date.now()}`,
      name: newFeedName.trim(),
      sourceType: newFeedType,
      status: 'active',
      intervalMinutes: 120,
      totalIngested: 0,
    };
    setFeeds((prev) => [created, ...prev]);
    setNewFeedName('');
  }

  function exportCsv() {
    const header = 'id,company,title,location,work_mode,overall_score,cola_adj_max,tier,triage';
    const rows = scoredJobs.map(({ job, eval: ev }) =>
      [
        job.id,
        `"${job.companyName}"`,
        `"${job.title}"`,
        `"${job.location}"`,
        job.workMode,
        ev.overall,
        ev.colaAdjMax,
        ev.tier,
        job.triageDecision ?? 'untriaged',
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'advanced-job-discovery.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  type RowEntry = (typeof scoredJobs)[number];

  const columns: TableColumn<RowEntry>[] = [
    {
      key: 'company',
      header: 'Role & Company',
      sortable: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedJobId(row.job.id)}
          style={{
            background: 'transparent',
            border: 'none',
            textAlign: 'left',
            cursor: 'pointer',
            padding: 0,
            color: 'inherit',
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>{row.job.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {row.job.companyName} · {row.job.location}
          </div>
        </button>
      ),
    },
    {
      key: 'overall',
      header: 'Match',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 14 }}>{row.eval.overall}%</strong>
          <Badge
            tone={
              row.eval.tier === 'top_pick'
                ? 'success'
                : row.eval.tier === 'strong_fit'
                ? 'info'
                : row.eval.tier === 'stretch'
                ? 'warning'
                : 'neutral'
            }
          >
            {row.eval.tier.replace('_', ' ')}
          </Badge>
        </div>
      ),
    },
    {
      key: 'colaAdjMax',
      header: 'COLA-Adj Max',
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>${row.eval.colaAdjMax.toLocaleString('en-US')}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Nominal ${row.job.nominalMaxUsd.toLocaleString('en-US')} ({row.job.colaIndex}x)
          </div>
        </div>
      ),
    },
    {
      key: 'freshness',
      header: 'Mode / Age',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Badge tone="neutral">{row.job.workMode}</Badge>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {row.job.publishedDaysAgo}d ago
          </span>
        </div>
      ),
    },
    {
      key: 'triage',
      header: 'Triage',
      render: (row) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {row.job.triageDecision ? (
            <StatusPill status={row.job.triageDecision} />
          ) : (
            <Badge tone="neutral">untriaged</Badge>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => updateTriage(row.job.id, 'shortlisted')}
            title="Shortlist"
          >
            <Bookmark size={14} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => updateTriage(row.job.id, 'dismissed')}
            title="Dismiss"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ];

  const maxMissingCount = Math.max(1, ...analytics.topMissing.map((m) => m.count));

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Compass size={22} />
            Advanced Job Discovery
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Boolean AST search compiler, COLA-normalized compensation ranking, and triage pipeline
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" leftIcon={<Download size={15} />} onClick={exportCsv}>
            Export CSV
          </Button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="Matched Roles"
          value={scoredJobs.length}
          delta={`of ${jobs.length} indexed postings`}
          icon={<Search size={18} />}
        />
        <StatCard
          label="Mean Match Score"
          value={`${analytics.avgScore}%`}
          delta={`${analytics.tierCounts.top_pick} top picks`}
          icon={<Sparkles size={18} />}
        />
        <StatCard
          label="Shortlisted"
          value={analytics.shortlisted}
          delta="Ready for tailored outreach"
          icon={<Bookmark size={18} />}
        />
        <StatCard
          label="Active Feed Connectors"
          value={feeds.filter((f) => f.status === 'active').length}
          delta={`${feeds.reduce((acc, f) => acc + f.totalIngested, 0)} roles ingested`}
          icon={<Globe size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(['feed', 'queries', 'connectors', 'analytics'] as const).map((tab) => (
          <Button
            key={tab}
            variant={activeTab === tab ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'feed'
              ? 'Ranked Feed & Triage'
              : tab === 'queries'
              ? `Saved Boolean Queries (${queries.length})`
              : tab === 'connectors'
              ? `Feed Connectors (${feeds.length})`
              : 'Market & Gap Analytics'}
          </Button>
        ))}
      </div>

      {activeTab === 'feed' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="Boolean AST & Multi-Factor Filter Bar"
              subtitle="Supports AND, OR, NOT, quoted phrases, and field selectors (mode:remote, level:senior, company:linear)"
            />
            <CardBody>
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10 }}>
                  <input
                    value={booleanQuery}
                    onChange={(e) => setBooleanQuery(e.target.value)}
                    placeholder='e.g. (typescript OR go) AND postgresql NOT intern'
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--border-color, #d1d5db)',
                      fontSize: 13.5,
                    }}
                  />
                  <select
                    value={preferredMode}
                    onChange={(e) => setPreferredMode(e.target.value as WorkMode | 'all')}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-color, #d1d5db)',
                      fontSize: 13.5,
                    }}
                  >
                    <option value="all">All Work Modes</option>
                    <option value="remote">Remote Only</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">Onsite</option>
                  </select>
                  <select
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value as RecommendationTier | 'all')}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-color, #d1d5db)',
                      fontSize: 13.5,
                    }}
                  >
                    <option value="all">All Fit Tiers</option>
                    <option value="top_pick">Top Pick (85%+)</option>
                    <option value="strong_fit">Strong Fit (70%+)</option>
                    <option value="stretch">Stretch (52%+)</option>
                    <option value="monitor">Monitor</option>
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: 10, alignItems: 'center' }}>
                  <input
                    value={candidateSkillsInput}
                    onChange={(e) => setCandidateSkillsInput(e.target.value)}
                    placeholder="Candidate skills (comma-separated)"
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--border-color, #d1d5db)',
                      fontSize: 13,
                    }}
                  />
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <SlidersHorizontal size={14} />
                    <span>Min COLA Target:</span>
                    <input
                      type="number"
                      step={5000}
                      value={targetCompUsd}
                      onChange={(e) => setTargetCompUsd(Number(e.target.value) || 0)}
                      style={{
                        width: 100,
                        padding: '6px 8px',
                        borderRadius: 6,
                        border: '1px solid var(--border-color, #d1d5db)',
                      }}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={showDismissed}
                      onChange={(e) => setShowDismissed(e.target.checked)}
                    />
                    Show dismissed
                  </label>
                </div>
              </div>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, alignItems: 'start' }}>
            <Card>
              <CardHeader
                title="Ranked Opportunities"
                subtitle="Click any role to inspect COLA purchasing power & skill delta"
              />
              <CardBody>
                <DataTable
                  columns={columns}
                  rows={scoredJobs}
                  rowKey={(r) => r.job.id}
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSortChange={(key, nextDir) => {
                    setSortBy(key);
                    setSortDir(nextDir);
                  }}
                  emptyMessage="No jobs matched your boolean expression."
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title={selectedEntry ? selectedEntry.job.title : 'Match Inspector'}
                subtitle={selectedEntry ? `${selectedEntry.job.companyName} · ${selectedEntry.job.location}` : 'Select a role'}
              />
              <CardBody>
                {selectedEntry ? (
                  <div style={{ display: 'grid', gap: 14 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                      <div>Skill Fit: <strong>{selectedEntry.eval.skillScore}%</strong></div>
                      <div>Comp Fit: <strong>{selectedEntry.eval.compScore}%</strong></div>
                      <div>Location Fit: <strong>{selectedEntry.eval.locScore}%</strong></div>
                      <div>Freshness: <strong>{selectedEntry.eval.freshnessScore}%</strong></div>
                    </div>

                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Matched Skills</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {selectedEntry.eval.matched.map((s) => (
                          <Badge key={s} tone="success">{s}</Badge>
                        ))}
                        {selectedEntry.eval.matched.length === 0 && (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>None matched</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Missing / Gap Skills</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {selectedEntry.eval.missing.map((s) => (
                          <Badge key={s} tone="warning">{s}</Badge>
                        ))}
                        {selectedEntry.eval.missing.length === 0 && (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Zero skill gaps</span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Button size="sm" onClick={() => updateTriage(selectedEntry.job.id, 'shortlisted')}>
                        Shortlist
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => updateTriage(selectedEntry.job.id, 'deep_dive')}>
                        Deep Dive
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => updateTriage(selectedEntry.job.id, 'applied')}>
                        Mark Applied
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => updateTriage(selectedEntry.job.id, 'dismissed')}>
                        Dismiss
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                    Select a job row to inspect scoring components.
                  </p>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'queries' && (
        <Card>
          <CardHeader title="Saved Boolean Discovery Queries" subtitle="Save and re-run multi-clause search presets" />
          <CardBody>
            <form onSubmit={handleSaveQuery} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              <input
                value={newQueryName}
                onChange={(e) => setNewQueryName(e.target.value)}
                placeholder="Preset name (e.g. Staff Rust Infra)"
                style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              />
              <Button type="submit" leftIcon={<Plus size={15} />}>Save Current Query</Button>
            </form>
            <div style={{ display: 'grid', gap: 10 }}>
              {queries.map((q) => (
                <div
                  key={q.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border-color, #e5e7eb)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{q.name}</div>
                    <code style={{ fontSize: 12, color: 'var(--text-muted)' }}>{q.rawQuery}</code>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Badge tone="info">{q.cadence}</Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setBooleanQuery(q.rawQuery);
                        setActiveTab('feed');
                      }}
                    >
                      Run Query
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'connectors' && (
        <Card>
          <CardHeader title="ATS & Feed Connectors" subtitle="Manage automated ingestion endpoints" />
          <CardBody>
            <form onSubmit={handleAddFeed} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              <input
                value={newFeedName}
                onChange={(e) => setNewFeedName(e.target.value)}
                placeholder="Feed name"
                style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              />
              <select
                value={newFeedType}
                onChange={(e) => setNewFeedType(e.target.value as FeedConnector['sourceType'])}
                style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color, #d1d5db)' }}
              >
                <option value="ashby">Ashby</option>
                <option value="greenhouse">Greenhouse</option>
                <option value="lever">Lever</option>
                <option value="rss">RSS</option>
              </select>
              <Button type="submit" leftIcon={<Plus size={15} />}>Add Connector</Button>
            </form>
            <div style={{ display: 'grid', gap: 10 }}>
              {feeds.map((feed) => (
                <div
                  key={feed.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border-color, #e5e7eb)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{feed.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {feed.sourceType.toUpperCase()} · Every {feed.intervalMinutes}m · {feed.totalIngested} ingested
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <StatusPill status={feed.status === 'active' ? 'active' : 'preparing'} />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setFeeds((prev) =>
                          prev.map((f) =>
                            f.id === feed.id
                              ? { ...f, status: f.status === 'active' ? 'paused' : 'active' }
                              : f
                          )
                        )
                      }
                    >
                      {feed.status === 'active' ? 'Pause' : 'Resume'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'analytics' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Match Tier Distribution" subtitle="Evaluated opportunities by recommendation tier" />
            <CardBody>
              <svg viewBox="0 0 360 180" style={{ width: '100%', height: 180 }}>
                {(['top_pick', 'strong_fit', 'stretch', 'monitor', 'skip'] as const).map((tier, idx) => {
                  const count = analytics.tierCounts[tier];
                  const barHeight = Math.min(120, count * 28);
                  const x = 22 + idx * 66;
                  const y = 140 - barHeight;
                  return (
                    <g key={tier}>
                      <rect x={x} y={y} width={44} height={barHeight} rx={6} fill="#4f46e5" opacity={0.85} />
                      <text x={x + 22} y={y - 6} textAnchor="middle" fontSize={12} fill="#111827">
                        {count}
                      </text>
                      <text x={x + 22} y={160} textAnchor="middle" fontSize={10} fill="#6b7280">
                        {tier.replace('_', ' ')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Top Missing Skills Across Feed" subtitle="High-leverage skills appearing in unmatched requirements" />
            <CardBody>
              <svg viewBox="0 0 360 180" style={{ width: '100%', height: 180 }}>
                {analytics.topMissing.map((item, idx) => {
                  const width = Math.round((item.count / maxMissingCount) * 210);
                  const y = 16 + idx * 27;
                  return (
                    <g key={item.skill}>
                      <text x={4} y={y + 13} fontSize={11.5} fill="#374151">
                        {item.skill}
                      </text>
                      <rect x={115} y={y} width={width} height={18} rx={4} fill="#0ea5e9" />
                      <text x={122 + width} y={y + 13} fontSize={11} fill="#111827">
                        {item.count}
                      </text>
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
}
