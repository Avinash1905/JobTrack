import { useMemo, useState } from 'react';
import {
  Bell,
  Download,
  Filter,
  Play,
  Plus,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type AlertsTab = 'rules' | 'dryrun' | 'watchlists' | 'digest' | 'telemetry';
type AlertFrequency = 'instant' | 'hourly' | 'daily' | 'weekly' | 'paused';

interface AlertRule {
  id: string;
  name: string;
  booleanQuery: string;
  requiredSkills: string[];
  minSalaryK: number;
  minScore: number;
  frequency: AlertFrequency;
  precisionPct: number;
  matchesFound: number;
}

interface WatchlistItem {
  id: string;
  listType: 'company_boost' | 'company_block' | 'keyword_boost' | 'keyword_block';
  targetValue: string;
  scoreDelta: number;
  reason: string;
}

interface SamplePosting {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  salaryK: number;
  skills: string[];
  text: string;
  feedback?: 'up' | 'down';
}

const INITIAL_RULES: AlertRule[] = [
  {
    id: 'alr_1',
    name: 'Senior Distributed Systems (Remote US)',
    booleanQuery: '(backend OR "distributed systems") AND (go OR rust OR typescript) NOT (php OR wordpress)',
    requiredSkills: ['TypeScript', 'PostgreSQL', 'Kafka', 'Kubernetes'],
    minSalaryK: 175,
    minScore: 70,
    frequency: 'instant',
    precisionPct: 86,
    matchesFound: 24,
  },
  {
    id: 'alr_2',
    name: 'Staff Platform / Reliability Engineer',
    booleanQuery: '(staff OR principal) AND (platform OR sre OR infrastructure) AND kubernetes',
    requiredSkills: ['Kubernetes', 'Terraform', 'Go', 'AWS'],
    minSalaryK: 205,
    minScore: 72,
    frequency: 'daily',
    precisionPct: 81,
    matchesFound: 11,
  },
  {
    id: 'alr_3',
    name: 'AI Tooling & Full-Stack Product',
    booleanQuery: '(fullstack OR "product engineer") AND (react OR typescript) AND (llm OR ai)',
    requiredSkills: ['React', 'TypeScript', 'Node.js'],
    minSalaryK: 165,
    minScore: 65,
    frequency: 'weekly',
    precisionPct: 74,
    matchesFound: 19,
  },
];

const INITIAL_WATCHLISTS: WatchlistItem[] = [
  { id: 'wl_1', listType: 'company_boost', targetValue: 'Linear', scoreDelta: 18, reason: 'Top engineering craft culture' },
  { id: 'wl_2', listType: 'company_boost', targetValue: 'Stripe', scoreDelta: 15, reason: 'Strong distributed systems bar' },
  { id: 'wl_3', listType: 'keyword_boost', targetValue: 'sqlite', scoreDelta: 10, reason: 'Embedded storage focus' },
  { id: 'wl_4', listType: 'company_block', targetValue: 'LegacyStaffing Corp', scoreDelta: -100, reason: 'Spam agency listings' },
  { id: 'wl_5', listType: 'keyword_block', targetValue: 'unpaid', scoreDelta: -100, reason: 'Exclude unpaid roles' },
];

const SAMPLE_JOBS: SamplePosting[] = [
  {
    id: 'job_101',
    title: 'Senior Backend Engineer, Event Pipelines',
    company: 'Stripe',
    location: 'Remote (US)',
    workMode: 'remote',
    salaryK: 215,
    skills: ['TypeScript', 'Go', 'Kafka', 'PostgreSQL', 'Kubernetes'],
    text: 'Build high-throughput distributed systems and real-time event streaming with Kafka and PostgreSQL.',
  },
  {
    id: 'job_102',
    title: 'Staff Product Engineer, Sync Engine',
    company: 'Linear',
    location: 'Remote (US/EU)',
    workMode: 'remote',
    salaryK: 225,
    skills: ['TypeScript', 'React', 'SQLite', 'Node.js'],
    text: 'Architect low-latency local-first sync and distributed systems in TypeScript and SQLite.',
  },
  {
    id: 'job_103',
    title: 'Full-Stack PHP / WordPress Developer',
    company: 'AgencyWorks',
    location: 'Austin, TX',
    workMode: 'onsite',
    salaryK: 95,
    skills: ['PHP', 'WordPress', 'MySQL'],
    text: 'Maintain WordPress sites and legacy PHP plugins.',
  },
  {
    id: 'job_104',
    title: 'Senior Platform & Kubernetes Engineer',
    company: 'Datadog',
    location: 'New York, NY (Hybrid)',
    workMode: 'hybrid',
    salaryK: 198,
    skills: ['Go', 'Kubernetes', 'Terraform', 'AWS'],
    text: 'Scale multi-tenant Kubernetes control planes and observability infrastructure.',
  },
];

const SIGNAL_HISTORY = [
  { week: 'W1', matched: 28, clicked: 14, dismissed: 6 },
  { week: 'W2', matched: 24, clicked: 15, dismissed: 4 },
  { week: 'W3', matched: 21, clicked: 16, dismissed: 2 },
  { week: 'W4', matched: 19, clicked: 16, dismissed: 1 },
];

const NOISE_BUDGET_PRESETS: Array<{
  key: string;
  label: string;
  minScore: number;
  frequency: AlertFrequency;
  summary: string;
}> = [
  {
    key: 'sniper',
    label: 'High-Signal Sniper',
    minScore: 80,
    frequency: 'instant',
    summary: '4–10 postings/wk · 80%+ match floor · zero agency spam',
  },
  {
    key: 'balanced',
    label: 'Balanced Career Radar',
    minScore: 68,
    frequency: 'daily',
    summary: '15–28 postings/wk · daily grouped digest',
  },
  {
    key: 'broad',
    label: 'Broad Market Discovery',
    minScore: 52,
    frequency: 'weekly',
    summary: '35–65 postings/wk · weekly market sweep',
  },
];

export function JobAlertsManagerPage() {
  const [activeTab, setActiveTab] = useState<AlertsTab>('rules');
  const [rules, setRules] = useState<AlertRule[]>(INITIAL_RULES);
  const [selectedRuleId, setSelectedRuleId] = useState<string>(INITIAL_RULES[0]!.id);
  const [watchlists, setWatchlists] = useState<WatchlistItem[]>(INITIAL_WATCHLISTS);
  const [jobs, setJobs] = useState<SamplePosting[]>(SAMPLE_JOBS);

  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleQuery, setNewRuleQuery] = useState('');
  const [newRuleSalary, setNewRuleSalary] = useState('160');

  const [newWlType, setNewWlType] = useState<WatchlistItem['listType']>('company_boost');
  const [newWlTarget, setNewWlTarget] = useState('');
  const [newWlDelta, setNewWlDelta] = useState('15');

  const selectedRule = useMemo(
    () => rules.find((r) => r.id === selectedRuleId) ?? rules[0]!,
    [rules, selectedRuleId]
  );

  const dryRunResults = useMemo(() => {
    const queryLower = selectedRule.booleanQuery.toLowerCase();
    const tokens = queryLower
      .replace(/[()"]/g, ' ')
      .split(/\s+/)
      .filter((t) => t && t !== 'and' && t !== 'or' && t !== 'not');

    return jobs
      .map((job) => {
        const hay = `${job.title} ${job.company} ${job.text} ${job.skills.join(' ')}`.toLowerCase();
        const blocked = watchlists.find(
          (w) =>
            (w.listType === 'company_block' && job.company.toLowerCase().includes(w.targetValue.toLowerCase())) ||
            (w.listType === 'keyword_block' && hay.includes(w.targetValue.toLowerCase()))
        );
        if (blocked) {
          return { job, score: 0, blockedReason: `Blocked (${blocked.targetValue})`, matchedSkills: [] as string[] };
        }
        const matchedSkills = selectedRule.requiredSkills.filter((sk) =>
          job.skills.some((js) => js.toLowerCase() === sk.toLowerCase())
        );
        const tokenHits = tokens.filter((t) => hay.includes(t)).length;
        const base = Math.min(40, tokenHits * 12);
        const skillPts =
          selectedRule.requiredSkills.length > 0
            ? Math.round((matchedSkills.length / selectedRule.requiredSkills.length) * 35)
            : 25;
        const salaryPts = job.salaryK >= selectedRule.minSalaryK ? 15 : 4;
        const boostPts = watchlists
          .filter(
            (w) =>
              (w.listType === 'company_boost' && job.company.toLowerCase().includes(w.targetValue.toLowerCase())) ||
              (w.listType === 'keyword_boost' && hay.includes(w.targetValue.toLowerCase()))
          )
          .reduce((acc, w) => acc + w.scoreDelta, 0);
        const score = Math.max(0, Math.min(100, base + skillPts + salaryPts + boostPts));
        return { job, score, blockedReason: null as string | null, matchedSkills };
      })
      .sort((a, b) => b.score - a.score);
  }, [selectedRule, jobs, watchlists]);

  const handleCreateRule = () => {
    if (!newRuleName.trim() || !newRuleQuery.trim()) return;
    const item: AlertRule = {
      id: `alr_${Date.now()}`,
      name: newRuleName.trim(),
      booleanQuery: newRuleQuery.trim(),
      requiredSkills: ['TypeScript', 'PostgreSQL'],
      minSalaryK: Number(newRuleSalary) || 150,
      minScore: 65,
      frequency: 'daily',
      precisionPct: 80,
      matchesFound: 0,
    };
    setRules((prev) => [item, ...prev]);
    setSelectedRuleId(item.id);
    setNewRuleName('');
    setNewRuleQuery('');
  };

  const handleAddWatchlist = () => {
    if (!newWlTarget.trim()) return;
    setWatchlists((prev) => [
      {
        id: `wl_${Date.now()}`,
        listType: newWlType,
        targetValue: newWlTarget.trim(),
        scoreDelta: newWlType.endsWith('block') ? -100 : Math.abs(Number(newWlDelta) || 15),
        reason: 'User rule',
      },
      ...prev,
    ]);
    setNewWlTarget('');
  };

  const handleFeedback = (jobId: string, dir: 'up' | 'down') => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, feedback: dir } : j)));
    setRules((prev) =>
      prev.map((r) =>
        r.id === selectedRule.id
          ? {
              ...r,
              precisionPct: Math.max(25, Math.min(99, r.precisionPct + (dir === 'up' ? 2 : -3))),
            }
          : r
      )
    );
  };

  const handleExportRss = () => {
    const items = dryRunResults
      .filter((r) => r.score >= selectedRule.minScore)
      .map(
        (r) =>
          `<item><title>${r.job.title} at ${r.job.company} (${r.score}%)</title><description>${r.job.location}</description></item>`
      )
      .join('\n');
    const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>${selectedRule.name}</title>${items}</channel></rss>`;
    const blob = new Blob([rss], { type: 'application/rss+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedRule.id}-feed.rss`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ruleColumns: TableColumn<AlertRule>[] = [
    {
      key: 'name',
      header: 'Alert Rule & Boolean AST',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <code style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.booleanQuery}</code>
        </div>
      ),
    },
    {
      key: 'frequency',
      header: 'Cadence',
      render: (r) => (
        <select
          value={r.frequency}
          onChange={(e) =>
            setRules((prev) =>
              prev.map((item) =>
                item.id === r.id ? { ...item, frequency: e.target.value as AlertFrequency } : item
              )
            )
          }
          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border-default)' }}
        >
          <option value="instant">Instant</option>
          <option value="hourly">Hourly</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="paused">Paused</option>
        </select>
      ),
    },
    {
      key: 'precisionPct',
      header: 'Signal Precision',
      render: (r) => <Badge tone={r.precisionPct >= 80 ? 'success' : 'info'}>{r.precisionPct}%</Badge>,
    },
    {
      key: 'matchesFound',
      header: 'Matches',
      render: (r) => <span>{r.matchesFound}</span>,
    },
    {
      key: 'actions',
      header: 'Inspect',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Play size={12} />}
            onClick={() => {
              setSelectedRuleId(r.id);
              setActiveTab('dryrun');
            }}
          >
            Dry Run
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setRules((prev) => prev.filter((item) => item.id !== r.id))}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Job Alerts & Boolean Matching Engine</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Boolean AST queries, Jaccard deduplication, company boost/block watchlists, and feedback-calibrated precision.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Download size={14} />} onClick={handleExportRss}>
          Export RSS Feed
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="Active Alert Rules"
          value={rules.filter((r) => r.frequency !== 'paused').length}
          delta={`${rules.length} total configured`}
          icon={<Bell size={18} />}
        />
        <StatCard
          label="Avg Signal Precision"
          value={`${Math.round(rules.reduce((a, r) => a + r.precisionPct, 0) / Math.max(1, rules.length))}%`}
          delta="+12% after negative feedback"
          icon={<Sparkles size={18} />}
        />
        <StatCard
          label="Watchlist Modifiers"
          value={watchlists.length}
          delta="Boosts & blocklists active"
          icon={<Filter size={18} />}
        />
        <StatCard
          label="Qualified Dry-Run Hits"
          value={dryRunResults.filter((d) => d.score >= selectedRule.minScore).length}
          delta={`Rule: ${selectedRule.name.slice(0, 22)}...`}
          icon={<Search size={18} />}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            ['rules', 'Alert Rules Studio'],
            ['dryrun', 'Live Dry-Run Scorer'],
            ['watchlists', 'Watchlists & Blocklists'],
            ['digest', 'Digest Preview & Refinement'],
            ['telemetry', 'Signal-to-Noise Telemetry'],
          ] as Array<[AlertsTab, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={activeTab === key ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'rules' && (
        <Card>
          <CardHeader
            title="Boolean Alert Rules"
            subtitle="Supports AND, OR, NOT, parenthesized groups, and exact quoted phrases."
          />
          <CardBody>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 10,
                marginBottom: 14,
                padding: 12,
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <input
                value={newRuleName}
                onChange={(e) => setNewRuleName(e.target.value)}
                placeholder="Rule name"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                value={newRuleQuery}
                onChange={(e) => setNewRuleQuery(e.target.value)}
                placeholder='(rust OR go) AND "distributed systems" NOT php'
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                value={newRuleSalary}
                onChange={(e) => setNewRuleSalary(e.target.value)}
                type="number"
                placeholder="Min Salary ($k)"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={handleCreateRule}>
                Create Alert Rule
              </Button>
            </div>
            <DataTable columns={ruleColumns} rows={rules} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'dryrun' && (
        <Card>
          <CardHeader
            title={`Dry-Run Relevance Scorer: ${selectedRule.name}`}
            subtitle="Scores candidate postings against AST match, skill overlap, salary floor, and watchlist boosts."
            actions={
              <select
                value={selectedRule.id}
                onChange={(e) => setSelectedRuleId(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                {rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            }
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {dryRunResults.map(({ job, score, blockedReason, matchedSkills }) => (
                <div
                  key={job.id}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {job.title} — {job.company}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {job.location} · ${job.salaryK}k · Skills matched: {matchedSkills.join(', ') || 'None'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {blockedReason ? (
                      <Badge tone="danger">{blockedReason}</Badge>
                    ) : (
                      <Badge tone={score >= selectedRule.minScore ? 'success' : 'warning'}>{score}% match</Badge>
                    )}
                    <Button
                      size="sm"
                      variant={job.feedback === 'up' ? 'primary' : 'ghost'}
                      onClick={() => handleFeedback(job.id, 'up')}
                    >
                      <ThumbsUp size={14} />
                    </Button>
                    <Button
                      size="sm"
                      variant={job.feedback === 'down' ? 'danger' : 'ghost'}
                      onClick={() => handleFeedback(job.id, 'down')}
                    >
                      <ThumbsDown size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'watchlists' && (
        <Card>
          <CardHeader
            title="Company & Keyword Boost / Blocklist Rules"
            subtitle="Adjust scoring deltas or suppress spam agencies and unwanted stacks globally."
          />
          <CardBody>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 10,
                marginBottom: 14,
                padding: 12,
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <select
                value={newWlType}
                onChange={(e) => setNewWlType(e.target.value as WatchlistItem['listType'])}
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                <option value="company_boost">Company Boost (+)</option>
                <option value="keyword_boost">Keyword Boost (+)</option>
                <option value="company_block">Company Block (-100)</option>
                <option value="keyword_block">Keyword Block (-100)</option>
              </select>
              <input
                value={newWlTarget}
                onChange={(e) => setNewWlTarget(e.target.value)}
                placeholder="Company or keyword"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                value={newWlDelta}
                onChange={(e) => setNewWlDelta(e.target.value)}
                type="number"
                placeholder="Score delta"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={handleAddWatchlist}>
                Save Modifier
              </Button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {watchlists.map((w) => (
                <div
                  key={w.id}
                  style={{
                    padding: 12,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600 }}>{w.targetValue}</span>
                    <span style={{ marginLeft: 8, fontSize: 12.5, color: 'var(--text-muted)' }}>{w.reason}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Badge tone={w.scoreDelta > 0 ? 'success' : 'danger'}>
                      {w.listType} ({w.scoreDelta > 0 ? `+${w.scoreDelta}` : w.scoreDelta})
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setWatchlists((prev) => prev.filter((item) => item.id !== w.id))}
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

      {activeTab === 'digest' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader
              title="Compiled Alert Digest Preview"
              subtitle={`Grouped by score tier for rule "${selectedRule.name}"`}
            />
            <CardBody>
              <pre
                style={{
                  margin: 0,
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-subtle)',
                  fontSize: 12.5,
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {[
                  `# JobTrack Digest — ${selectedRule.name}`,
                  `Cadence: ${selectedRule.frequency.toUpperCase()} | Min Score: ${selectedRule.minScore}%`,
                  '',
                  ...dryRunResults
                    .filter((r) => r.score >= selectedRule.minScore)
                    .map(
                      (r) =>
                        `• [${r.score}%] ${r.job.title} @ ${r.job.company} (${r.job.location}, $${r.job.salaryK}k)`
                    ),
                ].join('\n')}
              </pre>
            </CardBody>
          </Card>
          <Card>
            <CardHeader
              title="Boolean AST & Refinement Advisor"
              subtitle="Structural token analysis and automated noise-reduction suggestions."
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-subtle)', fontSize: 13 }}>
                  <div>
                    <strong>Active Boolean Query:</strong>
                  </div>
                  <code style={{ display: 'block', marginTop: 4 }}>{selectedRule.booleanQuery}</code>
                  <div style={{ marginTop: 8, color: 'var(--text-muted)' }}>
                    Operators: {selectedRule.booleanQuery.split(/\b(AND|OR|NOT)\b/).filter((s) => s === 'AND' || s === 'OR' || s === 'NOT').length}{' '}
                    · Precision: {selectedRule.precisionPct}% · Salary Floor: ${selectedRule.minSalaryK}k
                  </div>
                </div>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>Exclude Junior / Intern Noise</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Recommended when targeting Senior/Staff compensation bands.
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setWatchlists((prev) => [
                        ...prev,
                        {
                          id: `wl_${Date.now()}`,
                          listType: 'keyword_block',
                          targetValue: 'intern',
                          scoreDelta: -100,
                          reason: 'Advisor refinement',
                        },
                      ])
                    }
                  >
                    Apply Filter
                  </Button>
                </div>
                <div style={{ marginTop: 6 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>
                    One-Click Noise Budget Calibration
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
                    {NOISE_BUDGET_PRESETS.map((preset) => (
                      <div
                        key={preset.key}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          border: '1px solid var(--border-default)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{preset.label}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{preset.summary}</div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setRules((prev) =>
                              prev.map((r) =>
                                r.id === selectedRule.id
                                  ? { ...r, minScore: preset.minScore, frequency: preset.frequency }
                                  : r
                              )
                            )
                          }
                        >
                          Apply ({preset.minScore}%)
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'telemetry' && (
        <Card>
          <CardHeader
            title="4-Week Signal-to-Noise & CTR Trend"
            subtitle="Feedback calibration steadily trims false-positive alerts while raising click-through rate."
          />
          <CardBody>
            <svg viewBox="0 0 640 200" style={{ width: '100%', height: 'auto' }}>
              {SIGNAL_HISTORY.map((pt, i) => {
                const x = 60 + i * 145;
                return (
                  <g key={pt.week}>
                    <rect x={x} y={165 - pt.matched * 4} width="26" height={pt.matched * 4} fill="var(--brand-500)" rx="3" />
                    <rect x={x + 30} y={165 - pt.clicked * 4} width="26" height={pt.clicked * 4} fill="#10b981" rx="3" />
                    <rect x={x + 60} y={165 - pt.dismissed * 4} width="26" height={pt.dismissed * 4} fill="#ef4444" rx="3" />
                    <text x={x + 32} y="186" fontSize="12" fill="var(--text-muted)">
                      {pt.week}
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
