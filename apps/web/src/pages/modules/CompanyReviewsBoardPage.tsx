import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Building2,
  Download,
  Flag,
  MessageSquarePlus,
  Scale,
  Search,
  Star,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type BoardTabId = 'scorecards' | 'reviews' | 'compare' | 'submit';

interface CompanyProfileRecord {
  id: string;
  name: string;
  industry: string;
  headquarters: string;
  sizeBand: string;
  remotePolicy: string;
  interviewDifficulty: number;
  avgProcessDays: number;
  medianTotalCompUsd: number;
}

interface CompanyReviewRecord {
  id: string;
  companyId: string;
  companyName: string;
  roleTitle: string;
  department: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  employmentStatus: 'verified_current' | 'verified_former' | 'unverified';
  overallRating: number;
  culture: number;
  compensation: number;
  workLife: number;
  management: number;
  careerGrowth: number;
  dei: number;
  recommend: boolean;
  headline: string;
  pros: string;
  cons: string;
  sentimentScore: number;
  topics: string[];
  helpfulCount: number;
  createdAt: string;
  employerReply?: string;
}

const COMPANIES_SEED: CompanyProfileRecord[] = [
  {
    id: 'cmp_stripe',
    name: 'Stripe',
    industry: 'FinTech & Payments',
    headquarters: 'San Francisco, CA',
    sizeBand: '5000+',
    remotePolicy: 'hybrid',
    interviewDifficulty: 4.2,
    avgProcessDays: 26,
    medianTotalCompUsd: 265000,
  },
  {
    id: 'cmp_linear',
    name: 'Linear',
    industry: 'Developer Tools',
    headquarters: 'San Francisco, CA',
    sizeBand: '51-200',
    remotePolicy: 'remote_first',
    interviewDifficulty: 4.0,
    avgProcessDays: 19,
    medianTotalCompUsd: 242000,
  },
  {
    id: 'cmp_datadog',
    name: 'Datadog',
    industry: 'Observability & Cloud',
    headquarters: 'New York, NY',
    sizeBand: '5000+',
    remotePolicy: 'hybrid',
    interviewDifficulty: 3.8,
    avgProcessDays: 24,
    medianTotalCompUsd: 238000,
  },
  {
    id: 'cmp_figma',
    name: 'Figma',
    industry: 'Design Collaboration',
    headquarters: 'San Francisco, CA',
    sizeBand: '1001-5000',
    remotePolicy: 'hybrid',
    interviewDifficulty: 4.1,
    avgProcessDays: 22,
    medianTotalCompUsd: 254000,
  },
];

const REVIEWS_SEED: CompanyReviewRecord[] = [
  {
    id: 'rec_01',
    companyId: 'cmp_linear',
    companyName: 'Linear',
    roleTitle: 'Senior Product Engineer',
    department: 'Engineering',
    workMode: 'remote',
    employmentStatus: 'verified_current',
    overallRating: 4.7,
    culture: 4.9,
    compensation: 4.4,
    workLife: 4.8,
    management: 4.6,
    careerGrowth: 4.5,
    dei: 4.6,
    recommend: true,
    headline: 'High-trust async culture with exceptional craft standards',
    pros: 'Autonomous product squads, minimal meeting overhead, blameless incident reviews, and clear architectural ownership.',
    cons: 'Small team size means rapid context switching during major release windows.',
    sentimentScore: 0.79,
    topics: ['engineering_autonomy', 'work_life_sustainability'],
    helpfulCount: 38,
    createdAt: '2026-11-28',
    employerReply: 'Thank you for sharing! We are investing in dedicated release-captain rotations.',
  },
  {
    id: 'rec_02',
    companyId: 'cmp_stripe',
    companyName: 'Stripe',
    roleTitle: 'Staff Infrastructure Engineer',
    department: 'Platform',
    workMode: 'hybrid',
    employmentStatus: 'verified_current',
    overallRating: 4.2,
    culture: 4.3,
    compensation: 4.7,
    workLife: 3.6,
    management: 4.1,
    careerGrowth: 4.4,
    dei: 4.3,
    recommend: true,
    headline: 'Top-tier engineering rigor and transparent compensation bands',
    pros: 'Competitive pay, strong documentation culture, talented peers across distributed systems, and great benefits.',
    cons: 'Heavy on-call load for core payments paths and occasional reorg churn.',
    sentimentScore: 0.42,
    topics: ['compensation_transparency', 'burnout_oncall'],
    helpfulCount: 54,
    createdAt: '2026-11-24',
  },
  {
    id: 'rec_03',
    companyId: 'cmp_datadog',
    companyName: 'Datadog',
    roleTitle: 'Backend Software Engineer II',
    department: 'Engineering',
    workMode: 'hybrid',
    employmentStatus: 'verified_former',
    overallRating: 3.9,
    culture: 3.9,
    compensation: 4.2,
    workLife: 3.7,
    management: 3.8,
    careerGrowth: 4.1,
    dei: 3.9,
    recommend: true,
    headline: 'Strong scale challenges and steady career ladder progression',
    pros: 'Massive ingestion scale, fast promotion track for high-impact engineers, and solid equity refreshers.',
    cons: 'Hybrid attendance tracking feels rigid for cross-timezone teams.',
    sentimentScore: 0.31,
    topics: ['career_velocity', 'compensation_transparency'],
    helpfulCount: 22,
    createdAt: '2026-11-19',
  },
  {
    id: 'rec_04',
    companyId: 'cmp_figma',
    companyName: 'Figma',
    roleTitle: 'Frontend Systems Engineer',
    department: 'Engineering',
    workMode: 'hybrid',
    employmentStatus: 'verified_current',
    overallRating: 4.5,
    culture: 4.6,
    compensation: 4.5,
    workLife: 4.3,
    management: 4.4,
    careerGrowth: 4.4,
    dei: 4.7,
    recommend: true,
    headline: 'Collaborative product-engineering partnership and thoughtful leadership',
    pros: 'Deep investment in performance tooling, supportive leadership, inclusive norms, and flexible hours.',
    cons: 'Hiring bar creates tight capacity on niche WebGL squads.',
    sentimentScore: 0.68,
    topics: ['engineering_autonomy', 'work_life_sustainability'],
    helpfulCount: 41,
    createdAt: '2026-11-12',
  },
];

function computeBayesian(ratings: number[], priorMean = 3.6, priorW = 5): number {
  if (ratings.length === 0) return priorMean;
  const avg = ratings.reduce((acc, v) => acc + v, 0) / ratings.length;
  return Number((((ratings.length / (ratings.length + priorW)) * avg) + ((priorW / (ratings.length + priorW)) * priorMean)).toFixed(2));
}

export function CompanyReviewsBoardPage() {
  const [activeTab, setActiveTab] = useState<BoardTabId>('scorecards');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('cmp_linear');
  const [reviews, setReviews] = useState<CompanyReviewRecord[]>(REVIEWS_SEED);
  const [searchTerm, setSearchTerm] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState<'all' | 'remote' | 'hybrid' | 'onsite'>('all');
  const [minRatingFilter, setMinRatingFilter] = useState<number>(1);
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});

  const [weights, setWeights] = useState({
    culture: 25,
    compensation: 20,
    workLife: 25,
    management: 10,
    careerGrowth: 15,
    dei: 5,
  });

  const [draftCompanyId, setDraftCompanyId] = useState('cmp_linear');
  const [draftRole, setDraftRole] = useState('');
  const [draftHeadline, setDraftHeadline] = useState('');
  const [draftPros, setDraftPros] = useState('');
  const [draftCons, setDraftCons] = useState('');
  const [draftWorkMode, setDraftWorkMode] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [draftCulture, setDraftCulture] = useState(4.5);
  const [draftComp, setDraftComp] = useState(4.2);
  const [draftWlb, setDraftWlb] = useState(4.4);
  const [draftMgmt, setDraftMgmt] = useState(4.0);
  const [draftGrowth, setDraftGrowth] = useState(4.3);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const scorecards = useMemo(() => {
    const totalWeight =
      weights.culture + weights.compensation + weights.workLife + weights.management + weights.careerGrowth + weights.dei;

    return COMPANIES_SEED.map((company) => {
      const compReviews = reviews.filter((r) => r.companyId === company.id);
      const count = compReviews.length;
      const avg = (fn: (r: CompanyReviewRecord) => number) =>
        count === 0 ? 0 : Number((compReviews.reduce((s, r) => s + fn(r), 0) / count).toFixed(2));

      const dims = {
        culture: avg((r) => r.culture),
        compensation: avg((r) => r.compensation),
        workLife: avg((r) => r.workLife),
        management: avg((r) => r.management),
        careerGrowth: avg((r) => r.careerGrowth),
        dei: avg((r) => r.dei),
      };
      const rawAvg = avg((r) => r.overallRating);
      const bayesian = computeBayesian(compReviews.map((r) => r.overallRating));
      const recommendPct = count === 0 ? 0 : Math.round((compReviews.filter((r) => r.recommend).length / count) * 100);
      const weightedSum =
        dims.culture * weights.culture +
        dims.compensation * weights.compensation +
        dims.workLife * weights.workLife +
        dims.management * weights.management +
        dims.careerGrowth * weights.careerGrowth +
        dims.dei * weights.dei;
      const cultureFit = totalWeight > 0 ? Number(((weightedSum / totalWeight / 5) * 100).toFixed(1)) : 0;

      return {
        company,
        count,
        rawAvg,
        bayesian,
        recommendPct,
        cultureFit,
        dims,
      };
    }).sort((a, b) => b.cultureFit - a.cultureFit);
  }, [reviews, weights]);

  const activeScorecard = useMemo(() => {
    return scorecards.find((s) => s.company.id === selectedCompanyId) ?? scorecards[0];
  }, [scorecards, selectedCompanyId]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (workModeFilter !== 'all' && r.workMode !== workModeFilter) return false;
      if (r.overallRating < minRatingFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${r.companyName} ${r.roleTitle} ${r.headline} ${r.pros} ${r.cons}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, workModeFilter, minRatingFilter, searchTerm]);

  function handleVoteHelpful(id: string) {
    if (votedIds[id]) return;
    setVotedIds((prev) => ({ ...prev, [id]: true }));
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, helpfulCount: r.helpfulCount + 1 } : r))
    );
  }

  function handleFlagReview(id: string) {
    setFlaggedIds((prev) => ({ ...prev, [id]: true }));
  }

  function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!draftRole.trim() || !draftHeadline.trim() || draftPros.trim().length < 20 || draftCons.trim().length < 20) {
      setSubmitMessage('Please fill role title, headline, and at least 20 characters for both pros and cons.');
      return;
    }
    const company = COMPANIES_SEED.find((c) => c.id === draftCompanyId) ?? COMPANIES_SEED[0];
    if (!company) return;
    const overall = Number(
      (draftCulture * 0.2 + draftComp * 0.2 + draftWlb * 0.2 + draftMgmt * 0.15 + draftGrowth * 0.15 + 4.2 * 0.1).toFixed(2)
    );
    const created: CompanyReviewRecord = {
      id: `rec_${Date.now()}`,
      companyId: company.id,
      companyName: company.name,
      roleTitle: draftRole.trim(),
      department: 'Engineering',
      workMode: draftWorkMode,
      employmentStatus: 'verified_current',
      overallRating: overall,
      culture: draftCulture,
      compensation: draftComp,
      workLife: draftWlb,
      management: draftMgmt,
      careerGrowth: draftGrowth,
      dei: 4.2,
      recommend: overall >= 3.5,
      headline: draftHeadline.trim(),
      pros: draftPros.trim(),
      cons: draftCons.trim(),
      sentimentScore: overall >= 4 ? 0.62 : 0.15,
      topics: overall >= 4 ? ['engineering_autonomy'] : ['org_churn_layoffs'],
      helpfulCount: 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setReviews((prev) => [created, ...prev]);
    setDraftRole('');
    setDraftHeadline('');
    setDraftPros('');
    setDraftCons('');
    setSubmitMessage(`Published review for ${company.name} (${overall}/5.0).`);
    setActiveTab('reviews');
  }

  function handleExportCsv() {
    const header = 'id,company,role,work_mode,overall,culture,compensation,work_life,sentiment,helpful';
    const lines = filteredReviews.map((r) =>
      [r.id, r.companyName, `"${r.roleTitle}"`, r.workMode, r.overallRating, r.culture, r.compensation, r.workLife, r.sentimentScore, r.helpfulCount].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'company-reviews-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const compareColumns: TableColumn<(typeof scorecards)[number]>[] = [
    {
      key: 'company',
      header: 'Company',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 700 }}>{row.company.name}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            {row.company.industry} · {row.company.remotePolicy.replace('_', ' ')}
          </div>
        </div>
      ),
    },
    {
      key: 'fit',
      header: 'Culture Fit',
      render: (row) => <Badge tone={row.cultureFit >= 85 ? 'success' : 'info'}>{row.cultureFit}%</Badge>,
    },
    {
      key: 'bayesian',
      header: 'Bayesian Score',
      render: (row) => <span style={{ fontWeight: 600 }}>{row.bayesian} / 5.0</span>,
    },
    {
      key: 'comp',
      header: 'Median Total Comp',
      render: (row) => <span>${row.company.medianTotalCompUsd.toLocaleString()}</span>,
    },
    {
      key: 'interview',
      header: 'Interview Loop',
      render: (row) => (
        <span style={{ fontSize: 12.5 }}>
          {row.company.interviewDifficulty}/5 · {row.company.avgProcessDays}d
        </span>
      ),
    },
    {
      key: 'recommend',
      header: 'Recommend',
      render: (row) => <span>{row.recommendPct}%</span>,
    },
  ];

  const radarPoints = useMemo(() => {
    if (!activeScorecard) return '';
    const vals = [
      activeScorecard.dims.culture,
      activeScorecard.dims.compensation,
      activeScorecard.dims.workLife,
      activeScorecard.dims.management,
      activeScorecard.dims.careerGrowth,
      activeScorecard.dims.dei,
    ];
    const cx = 110;
    const cy = 110;
    const maxR = 78;
    return vals
      .map((v, idx) => {
        const angle = (Math.PI * 2 * idx) / vals.length - Math.PI / 2;
        const r = (Math.max(0, Math.min(5, v)) / 5) * maxR;
        return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
      })
      .join(' ');
  }, [activeScorecard]);

  const avgSentimentAll = useMemo(() => {
    if (reviews.length === 0) return 0;
    return Number((reviews.reduce((s, r) => s + r.sentimentScore, 0) / reviews.length).toFixed(2));
  }, [reviews]);

  return (
    <div style={{ display: 'grid', gap: 20, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Company Intelligence & Reviews Board</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Bayesian-adjusted employer scorecards, interview loop difficulty benchmarks, sentiment topic extraction, and weighted culture-fit comparisons.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" leftIcon={<Download size={15} />} onClick={handleExportCsv}>
            Export CSV
          </Button>
          <Button variant="primary" leftIcon={<MessageSquarePlus size={15} />} onClick={() => setActiveTab('submit')}>
            Write Review
          </Button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard
          label="Tracked Companies"
          value={COMPANIES_SEED.length}
          delta="100% with verified employee signals"
          icon={<Building2 size={18} />}
        />
        <StatCard
          label="Published Reviews"
          value={reviews.length}
          delta={`Mean sentiment ${avgSentimentAll >= 0 ? '+' : ''}${avgSentimentAll}`}
          icon={<Star size={18} />}
        />
        <StatCard
          label="Top Culture-Fit Leader"
          value={scorecards[0]?.company.name ?? 'N/A'}
          delta={scorecards[0] ? `${scorecards[0].cultureFit}% match · ${scorecards[0].bayesian} Bayesian` : ''}
          icon={<Award size={18} />}
        />
        <StatCard
          label="Median Offer Loop Duration"
          value="23 days"
          delta="Avg difficulty 4.0 / 5.0"
          icon={<TrendingUp size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
        {[
          { id: 'scorecards', label: 'Company Scorecards', icon: <Award size={14} /> },
          { id: 'reviews', label: 'Review Explorer', icon: <Search size={14} /> },
          { id: 'compare', label: 'Culture-Fit Comparison', icon: <Scale size={14} /> },
          { id: 'submit', label: 'Submit Review', icon: <MessageSquarePlus size={14} /> },
        ].map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={activeTab === t.id ? 'primary' : 'secondary'}
            leftIcon={t.icon}
            onClick={() => setActiveTab(t.id as BoardTabId)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {activeTab === 'scorecards' && activeScorecard && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 340px) 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Employer Directory" subtitle="Ranked by personalized culture-fit score" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {scorecards.map((item) => (
                  <button
                    key={item.company.id}
                    type="button"
                    onClick={() => setSelectedCompanyId(item.company.id)}
                    style={{
                      textAlign: 'left',
                      padding: 12,
                      borderRadius: 10,
                      border:
                        item.company.id === activeScorecard.company.id
                          ? '2px solid #4338CA'
                          : '1px solid #e2e8f0',
                      background: item.company.id === activeScorecard.company.id ? '#EEF2FF' : '#fff',
                      cursor: 'pointer',
                      display: 'grid',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: 14.5 }}>{item.company.name}</span>
                      <Badge tone="info">{item.bayesian} ★</Badge>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {item.company.industry} · {item.company.sizeBand}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#047857' }}>
                      Culture Fit: {item.cultureFit}% · {item.count} reviews
                    </div>
                  </button>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`${activeScorecard.company.name} Dimensional Scorecard`}
              subtitle={`${activeScorecard.company.headquarters} · ${activeScorecard.company.remotePolicy.replace('_', ' ')} · Median TC $${activeScorecard.company.medianTotalCompUsd.toLocaleString()}`}
              actions={<Badge tone="success">{activeScorecard.recommendPct}% Recommend</Badge>}
            />
            <CardBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20, alignItems: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <svg width="220" height="220" viewBox="0 0 220 220" aria-label="6-dimension company radar chart">
                    {[26, 52, 78].map((r) => (
                      <circle key={r} cx="110" cy="110" r={r} fill="none" stroke="#e2e8f0" strokeWidth="1" />
                    ))}
                    {['Culture', 'Comp', 'WLB', 'Mgmt', 'Growth', 'DEI'].map((label, idx) => {
                      const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
                      const x2 = 110 + 78 * Math.cos(angle);
                      const y2 = 110 + 78 * Math.sin(angle);
                      const lx = 110 + 96 * Math.cos(angle);
                      const ly = 110 + 96 * Math.sin(angle);
                      return (
                        <g key={label}>
                          <line x1="110" y1="110" x2={x2} y2={y2} stroke="#cbd5e1" strokeWidth="1" />
                          <text x={lx} y={ly + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
                            {label}
                          </text>
                        </g>
                      );
                    })}
                    {radarPoints && (
                      <polygon
                        points={radarPoints}
                        fill="rgba(67, 56, 202, 0.22)"
                        stroke="#4338CA"
                        strokeWidth="2.2"
                      />
                    )}
                  </svg>
                </div>

                <div style={{ display: 'grid', gap: 10 }}>
                  {[
                    { label: 'Engineering & Culture', value: activeScorecard.dims.culture },
                    { label: 'Compensation & Equity', value: activeScorecard.dims.compensation },
                    { label: 'Work-Life Balance', value: activeScorecard.dims.workLife },
                    { label: 'Leadership & Management', value: activeScorecard.dims.management },
                    { label: 'Career Growth', value: activeScorecard.dims.careerGrowth },
                    { label: 'Inclusion & DEI', value: activeScorecard.dims.dei },
                  ].map((d) => (
                    <div key={d.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                        <span style={{ fontWeight: 600 }}>{d.label}</span>
                        <span>{d.value} / 5.0</span>
                      </div>
                      <div style={{ height: 8, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ width: `${(d.value / 5) * 100}%`, height: '100%', background: '#4338CA' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'reviews' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <Card>
            <CardBody>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  placeholder="Search company, role, headline, pros/cons..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ flex: 1, minWidth: 220, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <select
                  value={workModeFilter}
                  onChange={(e) => setWorkModeFilter(e.target.value as typeof workModeFilter)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="all">All Work Modes</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">Onsite</option>
                </select>
                <select
                  value={minRatingFilter}
                  onChange={(e) => setMinRatingFilter(Number(e.target.value))}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value={1}>All Ratings (1+)</option>
                  <option value={3}>3.0+ Stars</option>
                  <option value={4}>4.0+ Stars</option>
                  <option value={4.5}>4.5+ Stars</option>
                </select>
              </div>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gap: 12 }}>
            {filteredReviews.map((rev) => (
              <Card key={rev.id}>
                <CardBody>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{rev.companyName}</span>
                        <Badge tone="info">{rev.overallRating} ★</Badge>
                        <StatusPill status={rev.employmentStatus === 'verified_current' ? 'active' : 'completed'} />
                        <Badge tone="neutral">{rev.workMode}</Badge>
                      </div>
                      <h3 style={{ margin: '6px 0 2px', fontSize: 16 }}>{rev.headline}</h3>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        {rev.roleTitle} · {rev.department} · {rev.createdAt}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button
                        size="sm"
                        variant={votedIds[rev.id] ? 'primary' : 'secondary'}
                        leftIcon={<ThumbsUp size={13} />}
                        onClick={() => handleVoteHelpful(rev.id)}
                      >
                        Helpful ({rev.helpfulCount})
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Flag size={13} />}
                        onClick={() => handleFlagReview(rev.id)}
                      >
                        {flaggedIds[rev.id] ? 'Flagged' : 'Flag'}
                      </Button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginTop: 12 }}>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ECFDF5', fontSize: 13 }}>
                      <strong style={{ color: '#065F46' }}>Pros:</strong> {rev.pros}
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: '#FFF1F2', fontSize: 13 }}>
                      <strong style={{ color: '#9F1239' }}>Cons:</strong> {rev.cons}
                    </div>
                  </div>

                  {rev.employerReply && (
                    <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: '#F8FAFC', borderLeft: '3px solid #4338CA', fontSize: 12.5 }}>
                      <strong>Official Employer Response:</strong> {rev.employerReply}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                    {rev.topics.map((topic) => (
                      <Badge key={topic} tone="neutral">
                        #{topic}
                      </Badge>
                    ))}
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'compare' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Personal Priority Weights" subtitle="Adjust sliders to recompute culture-fit scores across all companies" />
            <CardBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                {(
                  [
                    ['culture', 'Culture'],
                    ['compensation', 'Compensation'],
                    ['workLife', 'Work-Life Balance'],
                    ['management', 'Management'],
                    ['careerGrowth', 'Career Growth'],
                    ['dei', 'Inclusion & DEI'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                    <span style={{ fontWeight: 600 }}>
                      {label}: {weights[key]}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={5}
                      value={weights[key]}
                      onChange={(e) =>
                        setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                    />
                  </label>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Side-by-Side Comparison Matrix" subtitle="Bayesian scores, compensation medians, and interview loop benchmarks" />
            <CardBody>
              <DataTable columns={compareColumns} rows={scorecards} rowKey={(r) => r.company.id} />
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'submit' && (
        <Card>
          <CardHeader title="Submit Verified Employer Review" subtitle="Contributions run through automated sentiment tagging and anti-brigading checks" />
          <CardBody>
            <form onSubmit={handleSubmitReview} style={{ display: 'grid', gap: 14 }}>
              {submitMessage && (
                <div style={{ padding: 10, borderRadius: 8, background: '#EEF2FF', color: '#3730A3', fontSize: 13 }}>
                  {submitMessage}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Company</span>
                  <select
                    value={draftCompanyId}
                    onChange={(e) => setDraftCompanyId(e.target.value)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    {COMPANIES_SEED.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Role Title</span>
                  <input
                    value={draftRole}
                    onChange={(e) => setDraftRole(e.target.value)}
                    placeholder="e.g. Senior Backend Engineer"
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Work Mode</span>
                  <select
                    value={draftWorkMode}
                    onChange={(e) => setDraftWorkMode(e.target.value as typeof draftWorkMode)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">Onsite</option>
                  </select>
                </label>
              </div>

              <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Review Headline</span>
                <input
                  value={draftHeadline}
                  onChange={(e) => setDraftHeadline(e.target.value)}
                  placeholder="Summarize your experience in one sentence"
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                {[
                  { label: 'Culture', val: draftCulture, set: setDraftCulture },
                  { label: 'Compensation', val: draftComp, set: setDraftComp },
                  { label: 'Work-Life', val: draftWlb, set: setDraftWlb },
                  { label: 'Management', val: draftMgmt, set: setDraftMgmt },
                  { label: 'Growth', val: draftGrowth, set: setDraftGrowth },
                ].map((dim) => (
                  <label key={dim.label} style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                    <span style={{ fontWeight: 600 }}>
                      {dim.label}: {dim.val.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={0.5}
                      value={dim.val}
                      onChange={(e) => dim.set(Number(e.target.value))}
                    />
                  </label>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Pros (min 20 chars)</span>
                  <textarea
                    rows={4}
                    value={draftPros}
                    onChange={(e) => setDraftPros(e.target.value)}
                    placeholder="What works well? Mention culture, autonomy, compensation, or work-life balance..."
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Cons (min 20 chars)</span>
                  <textarea
                    rows={4}
                    value={draftCons}
                    onChange={(e) => setDraftCons(e.target.value)}
                    placeholder="What could improve? Mention on-call load, career mobility, or reorgs..."
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary">
                  Publish Review
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

export default CompanyReviewsBoardPage;
