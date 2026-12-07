import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Sliders,
  Sparkles,
  Target,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';

type WorkMode = 'remote' | 'hybrid' | 'onsite';
type SeniorityLevel = 'mid' | 'senior' | 'staff';

interface CandidateProfileState {
  mustHaveSkills: string[];
  minBaseSalary: number;
  preferredModes: WorkMode[];
  targetLevel: SeniorityLevel;
  summaryText: string;
}

interface JobPostingCandidate {
  id: string;
  companyName: string;
  jobTitle: string;
  workMode: WorkMode;
  experienceLevel: SeniorityLevel;
  salaryMin: number;
  salaryMax: number;
  requiredSkills: string[];
  description: string;
  feedback?: 'applied' | 'saved' | 'dismissed';
}

const INITIAL_JOBS: JobPostingCandidate[] = [
  {
    id: 'jm_1',
    companyName: 'Stripe',
    jobTitle: 'Staff Distributed Systems Engineer',
    workMode: 'hybrid',
    experienceLevel: 'staff',
    salaryMin: 215000,
    salaryMax: 255000,
    requiredSkills: ['TypeScript', 'Go', 'PostgreSQL', 'Kafka', 'System Design'],
    description:
      'Architect idempotent financial ledger pipelines, multi-region replication, and resilient API gateways using Go, PostgreSQL, and Kafka.',
  },
  {
    id: 'jm_2',
    companyName: 'Linear',
    jobTitle: 'Senior Product Infrastructure Engineer',
    workMode: 'remote',
    experienceLevel: 'senior',
    salaryMin: 185000,
    salaryMax: 220000,
    requiredSkills: ['TypeScript', 'React', 'PostgreSQL', 'Node.js'],
    description:
      'Build real-time local-first sync engines, optimistic GraphQL mutation layers, and sub-50ms TypeScript data stores.',
  },
  {
    id: 'jm_3',
    companyName: 'Anthropic',
    jobTitle: 'Senior AI Evaluation Platform Engineer',
    workMode: 'hybrid',
    experienceLevel: 'senior',
    salaryMin: 210000,
    salaryMax: 260000,
    requiredSkills: ['Python', 'TypeScript', 'PostgreSQL', 'LLM Evaluation', 'React'],
    description:
      'Design automated regression evaluation harnesses, citation-grounded telemetry dashboards, and high-throughput Python inference pipelines.',
  },
  {
    id: 'jm_4',
    companyName: 'Cloudflare',
    jobTitle: 'Systems Engineer, Edge Runtime',
    workMode: 'remote',
    experienceLevel: 'senior',
    salaryMin: 170000,
    salaryMax: 205000,
    requiredSkills: ['Rust', 'Go', 'Linux', 'Networking', 'Kubernetes'],
    description:
      'Optimize multi-tenant isolate scheduling, eBPF packet filtering, and zero-copy edge proxies at global POP scale.',
  },
];

function computeLexicalOverlap(textA: string, textB: string): number {
  const tok = (t: string) =>
    new Set(
      t
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
  const setA = tok(textA);
  const setB = tok(textB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap += 1;
  }
  const denom = Math.sqrt(setA.size * setB.size);
  return Math.min(100, Math.round((overlap / Math.max(1, denom)) * 135));
}

export function SmartJobMatchingPage() {
  const [activeTab, setActiveTab] = useState<'feed' | 'explain' | 'weights' | 'custom_jd' | 'ab_compare'>('feed');
  const [jobs, setJobs] = useState<JobPostingCandidate[]>(INITIAL_JOBS);
  const [selectedJobId, setSelectedJobId] = useState<string>('jm_1');
  const [variantBTitle, setVariantBTitle] = useState('AI & Evaluation Platform Resume');
  const [variantBSkills, setVariantBSkills] = useState('Python, TypeScript, React, LLM Evaluation, PostgreSQL, PyTorch');
  const [alertScoreThreshold, setAlertScoreThreshold] = useState(78);
  const [alertRules, setAlertRules] = useState<Array<{ id: string; name: string; minScore: number; freq: string }>>([
    { id: 'ar_1', name: 'High-Fit Remote/Hybrid Staff Roles', minScore: 80, freq: 'daily' },
  ]);
  const [newRuleName, setNewRuleName] = useState('');

  const [profile, setProfile] = useState<CandidateProfileState>({
    mustHaveSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Go', 'System Design', 'Python'],
    minBaseSalary: 185000,
    preferredModes: ['remote', 'hybrid'],
    targetLevel: 'senior',
    summaryText:
      'Senior full-stack and distributed backend engineer specializing in TypeScript, PostgreSQL, Go, resilient ledger APIs, real-time sync, and evaluation harnesses.',
  });

  const [skillsDraft, setSkillsDraft] = useState(profile.mustHaveSkills.join(', '));
  const [wSkills, setWSkills] = useState(40);
  const [wLexical, setWLexical] = useState(25);
  const [wSalary, setWSalary] = useState(15);
  const [wLocation, setWLocation] = useState(10);
  const [wLevel, setWLevel] = useState(10);

  const [customCompany, setCustomCompany] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customSkills, setCustomSkills] = useState('');
  const [customDesc, setCustomDesc] = useState('');

  const levelRank: Record<SeniorityLevel, number> = { mid: 1, senior: 2, staff: 3 };

  const rankedJobs = useMemo(() => {
    const candSkills = new Set(profile.mustHaveSkills.map((s) => s.trim().toLowerCase()));
    const totalW = Math.max(1, wSkills + wLexical + wSalary + wLocation + wLevel);

    return jobs
      .map((job) => {
        const matched = job.requiredSkills.filter((s) => candSkills.has(s.toLowerCase()));
        const missing = job.requiredSkills.filter((s) => !candSkills.has(s.toLowerCase()));
        const skillScore =
          job.requiredSkills.length > 0
            ? Math.round((matched.length / job.requiredSkills.length) * 100)
            : 70;
        const lexicalScore = computeLexicalOverlap(
          `${profile.summaryText} ${profile.mustHaveSkills.join(' ')}`,
          `${job.jobTitle} ${job.description} ${job.requiredSkills.join(' ')}`
        );

        let salaryScore = 100;
        if (job.salaryMin < profile.minBaseSalary) {
          salaryScore =
            job.salaryMax >= profile.minBaseSalary
              ? Math.round(74 + ((job.salaryMax - profile.minBaseSalary) / Math.max(1, job.salaryMax - job.salaryMin)) * 26)
              : Math.max(20, Math.round(70 - ((profile.minBaseSalary - job.salaryMax) / Math.max(1, profile.minBaseSalary)) * 100));
        }

        const locationScore = profile.preferredModes.includes(job.workMode) ? 100 : 58;
        const diff = Math.abs(levelRank[profile.targetLevel] - levelRank[job.experienceLevel]);
        const levelScore = diff === 0 ? 100 : diff === 1 ? 82 : 55;

        const overallScore = Number(
          (
            (skillScore * wSkills +
              lexicalScore * wLexical +
              salaryScore * wSalary +
              locationScore * wLocation +
              levelScore * wLevel) /
            totalW
          ).toFixed(1)
        );

        let band: 'strong_apply' | 'tailor_and_apply' | 'stretch_role' | 'low_fit' = 'low_fit';
        if (overallScore >= 78 && missing.length <= 1) band = 'strong_apply';
        else if (overallScore >= 62 && missing.length <= 3) band = 'tailor_and_apply';
        else if (overallScore >= 46) band = 'stretch_role';

        return {
          ...job,
          matched,
          missing,
          skillScore,
          lexicalScore,
          salaryScore,
          locationScore,
          levelScore,
          overallScore,
          band,
        };
      })
      .sort((a, b) => b.overallScore - a.overallScore);
  }, [jobs, profile, wSkills, wLexical, wSalary, wLocation, wLevel]);

  const selectedEvaluated = useMemo(
    () => rankedJobs.find((j) => j.id === selectedJobId) ?? rankedJobs[0],
    [rankedJobs, selectedJobId]
  );

  function applySkillsUpdate(e: FormEvent) {
    e.preventDefault();
    const list = skillsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) return;
    setProfile((prev) => ({ ...prev, mustHaveSkills: list }));
  }

  function recordSignal(jobId: string, signal: 'applied' | 'dismissed') {
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, feedback: signal } : j))
    );
  }

  function handleScoreCustomJd(e: FormEvent) {
    e.preventDefault();
    if (!customTitle.trim() || !customDesc.trim()) return;
    const id = `jm_${Date.now()}`;
    setJobs((prev) => [
      {
        id,
        companyName: customCompany.trim() || 'Target Company',
        jobTitle: customTitle.trim(),
        workMode: 'hybrid',
        experienceLevel: profile.targetLevel,
        salaryMin: profile.minBaseSalary,
        salaryMax: profile.minBaseSalary + 45000,
        requiredSkills: customSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: customDesc.trim(),
      },
      ...prev,
    ]);
    setSelectedJobId(id);
    setActiveTab('explain');
    setCustomCompany('');
    setCustomTitle('');
    setCustomSkills('');
    setCustomDesc('');
  }

  function exportCsv() {
    const header = 'Company,Role,OverallScore,SkillScore,LexicalScore,SalaryScore,Band\n';
    const body = rankedJobs
      .map(
        (j) =>
          `"${j.companyName}","${j.jobTitle}",${j.overallScore},${j.skillScore},${j.lexicalScore},${j.salaryScore},${j.band}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'smart-job-matches.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Smart Hybrid Job Matching Console</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Multi-factor BM25 lexical + skill coverage + compensation + seniority ranking with transparent explainability.
          </p>
        </div>
        <Button variant="secondary" leftIcon={<Download size={14} />} onClick={exportCsv}>
          Export Match CSV
        </Button>
      </div>

      <div className="jt-grid-stats">
        <StatCard label="Scored Roles" value={rankedJobs.length} delta={`${rankedJobs.filter((j) => j.band === 'strong_apply').length} Strong Apply`} icon={<Sparkles size={18} />} />
        <StatCard label="Top Match" value={`${rankedJobs[0]?.overallScore ?? 0}%`} delta={`${rankedJobs[0]?.companyName ?? ''} — ${rankedJobs[0]?.jobTitle ?? ''}`} icon={<Target size={18} />} />
        <StatCard label="Comp Floor" value={`$${Math.round(profile.minBaseSalary / 1000)}k`} delta={`Target level: ${profile.targetLevel}`} icon={<TrendingUp size={18} />} />
        <StatCard label="Applied Signals" value={jobs.filter((j) => j.feedback === 'applied').length} delta="Used for weight calibration" icon={<CheckCircle2 size={18} />} />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['feed', 'Ranked Job Feed'],
            ['explain', 'Match Explainability'],
            ['weights', 'Weight Calibration Lab'],
            ['custom_jd', 'Score Custom JD'],
            ['ab_compare', 'A/B Resume & Alert Rules'],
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

      {activeTab === 'feed' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Card>
            <CardBody>
              <form onSubmit={applySkillsUpdate} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>Candidate Skills:</strong>
                <input
                  value={skillsDraft}
                  onChange={(e) => setSkillsDraft(e.target.value)}
                  style={{ flex: 1, minWidth: 260, padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <Button type="submit" size="sm">Re-Rank Feed</Button>
              </form>
            </CardBody>
          </Card>

          {rankedJobs.map((job) => (
            <Card key={job.id}>
              <CardBody>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 16 }}>{job.jobTitle}</strong>
                      <Badge tone="neutral">{job.companyName}</Badge>
                      <Badge
                        tone={
                          job.band === 'strong_apply'
                            ? 'success'
                            : job.band === 'tailor_and_apply'
                              ? 'info'
                              : 'warning'
                        }
                      >
                        {job.band.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                      {job.workMode} · {job.experienceLevel} · ${(job.salaryMin / 1000).toFixed(0)}k–${(job.salaryMax / 1000).toFixed(0)}k
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      {job.matched.map((m) => (
                        <Badge key={m} tone="success">{m} ✓</Badge>
                      ))}
                      {job.missing.map((m) => (
                        <Badge key={m} tone="danger">Missing: {m}</Badge>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#4f46e5' }}>{job.overallScore}%</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSelectedJobId(job.id);
                          setActiveTab('explain');
                        }}
                      >
                        Explain
                      </Button>
                      <Button
                        size="sm"
                        variant={job.feedback === 'applied' ? 'primary' : 'ghost'}
                        leftIcon={<ThumbsUp size={13} />}
                        onClick={() => recordSignal(job.id, 'applied')}
                      >
                        Apply
                      </Button>
                      <Button
                        size="sm"
                        variant={job.feedback === 'dismissed' ? 'danger' : 'ghost'}
                        leftIcon={<ThumbsDown size={13} />}
                        onClick={() => recordSignal(job.id, 'dismissed')}
                      >
                        Pass
                      </Button>
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'explain' && selectedEvaluated && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title={`Factor Decomposition — ${selectedEvaluated.companyName}`}
              subtitle={selectedEvaluated.jobTitle}
            />
            <CardBody>
              <svg viewBox="0 0 480 210" style={{ width: '100%', height: 210 }}>
                {[
                  { label: 'Skill Coverage', val: selectedEvaluated.skillScore, color: '#4f46e5' },
                  { label: 'Lexical BM25', val: selectedEvaluated.lexicalScore, color: '#0ea5e9' },
                  { label: 'Salary Fit', val: selectedEvaluated.salaryScore, color: '#16a34a' },
                  { label: 'Location Mode', val: selectedEvaluated.locationScore, color: '#8b5cf6' },
                  { label: 'Seniority Fit', val: selectedEvaluated.levelScore, color: '#f59e0b' },
                ].map((factor, idx) => {
                  const y = 20 + idx * 36;
                  const width = Math.round((factor.val / 100) * 260);
                  return (
                    <g key={factor.label}>
                      <text x={8} y={y + 16} fontSize="12" fontWeight="600" fill="#1e293b">
                        {factor.label}
                      </text>
                      <rect x={135} y={y + 2} width={260} height={18} rx={6} fill="#e2e8f0" />
                      <rect x={135} y={y + 2} width={width} height={18} rx={6} fill={factor.color} />
                      <text x={406} y={y + 16} fontSize="12" fontWeight="700" fill="#1e293b">
                        {factor.val}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Tailoring & Gap Action Plan" subtitle="Concrete adjustments to maximize interview conversion" />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ padding: 10, borderRadius: 8, background: '#eef2ff', border: '1px solid #c7d2fe' }}>
                  <strong>Overall Hybrid Score: {selectedEvaluated.overallScore}%</strong> ({selectedEvaluated.band.replace(/_/g, ' ')})
                </div>
                {selectedEvaluated.missing.length > 0 ? (
                  <div style={{ fontSize: 13 }}>
                    <strong>Missing Required Skills:</strong> {selectedEvaluated.missing.join(', ')}
                    <p style={{ margin: '6px 0 0', color: 'var(--text-muted)' }}>
                      Add measurable production bullets or proof artifacts covering these gaps before applying.
                    </p>
                  </div>
                ) : (
                  <div style={{ fontSize: 13, color: '#15803d' }}>
                    All listed required skills matched! Highlight system metrics and submit directly.
                  </div>
                )}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'weights' && (
        <Card>
          <CardHeader
            title="Live Hybrid Scoring Weight Calibration"
            subtitle="Tune relative factor weights or apply a preset to re-rank opportunities instantaneously"
            actions={<Sliders size={18} />}
          />
          <CardBody>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setWSkills(40); setWLexical(25); setWSalary(15); setWLocation(10); setWLevel(10);
                }}
              >
                Balanced Preset
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setWSkills(52); setWLexical(23); setWSalary(10); setWLocation(8); setWLevel(7);
                }}
              >
                Skills-First Preset
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setWSkills(32); setWLexical(18); setWSalary(30); setWLocation(10); setWLevel(10);
                }}
              >
                Comp-Optimized Preset
              </Button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ fontSize: 13 }}>
                Skills Coverage Weight: <strong>{wSkills}%</strong>
                <input type="range" min={10} max={70} value={wSkills} onChange={(e) => setWSkills(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: 13 }}>
                Lexical BM25 Similarity Weight: <strong>{wLexical}%</strong>
                <input type="range" min={5} max={50} value={wLexical} onChange={(e) => setWLexical(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: 13 }}>
                Salary Floor Fit Weight: <strong>{wSalary}%</strong>
                <input type="range" min={0} max={50} value={wSalary} onChange={(e) => setWSalary(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: 13 }}>
                Remote / Location Weight: <strong>{wLocation}%</strong>
                <input type="range" min={0} max={40} value={wLocation} onChange={(e) => setWLocation(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'custom_jd' && (
        <Card>
          <CardHeader title="Evaluate Custom Job Description" subtitle="Paste any JD to score against your active candidate profile" />
          <CardBody>
            <form onSubmit={handleScoreCustomJd} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input
                  value={customCompany}
                  onChange={(e) => setCustomCompany(e.target.value)}
                  placeholder="Company name"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Job title"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>
              <input
                value={customSkills}
                onChange={(e) => setCustomSkills(e.target.value)}
                placeholder="Required skills (comma-separated, e.g. TypeScript, PostgreSQL, Kafka)"
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <textarea
                rows={4}
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Paste full job description text..."
                style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <div>
                <Button type="submit">Score & Explain Fit</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {activeTab === 'ab_compare' && selectedEvaluated && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader
              title={`A/B Resume Profile Comparison — ${selectedEvaluated.companyName}`}
              subtitle="Compare Primary Resume vs Variant B against the selected job"
              actions={
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.companyName} — {j.jobTitle}
                    </option>
                  ))}
                </select>
              }
            />
            <CardBody>
              {(() => {
                const bSet = new Set(
                  variantBSkills
                    .split(',')
                    .map((s) => s.trim().toLowerCase())
                    .filter(Boolean)
                );
                const bMatched = selectedEvaluated.requiredSkills.filter((s) => bSet.has(s.toLowerCase()));
                const bSkillScore =
                  selectedEvaluated.requiredSkills.length > 0
                    ? Math.round((bMatched.length / selectedEvaluated.requiredSkills.length) * 100)
                    : 70;
                const bOverall = Number(
                  (
                    bSkillScore * 0.45 +
                    selectedEvaluated.lexicalScore * 0.25 +
                    selectedEvaluated.salaryScore * 0.15 +
                    selectedEvaluated.locationScore * 0.15
                  ).toFixed(1)
                );
                const winner = bOverall > selectedEvaluated.overallScore ? variantBTitle : 'Primary Systems Resume';

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <Badge tone="success">Recommended Variant: {winner}</Badge>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div style={{ padding: 12, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                        <div style={{ fontWeight: 700 }}>Primary Systems Resume</div>
                        <div style={{ fontSize: 22, fontWeight: 800, color: '#4f46e5', margin: '4px 0' }}>
                          {selectedEvaluated.overallScore}%
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Skill Match: {selectedEvaluated.skillScore}% ({selectedEvaluated.matched.length}/{selectedEvaluated.requiredSkills.length})
                        </div>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                        <div style={{ fontWeight: 700 }}>{variantBTitle}</div>
                        <div style={{ fontSize: 22, fontWeight: 800, color: '#0ea5e9', margin: '4px 0' }}>
                          {bOverall}%
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Skill Match: {bSkillScore}% ({bMatched.length}/{selectedEvaluated.requiredSkills.length})
                        </div>
                      </div>
                    </div>
                    <input
                      value={variantBTitle}
                      onChange={(e) => setVariantBTitle(e.target.value)}
                      placeholder="Variant B title"
                      style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                    <input
                      value={variantBSkills}
                      onChange={(e) => setVariantBSkills(e.target.value)}
                      placeholder="Variant B skills (comma-separated)"
                      style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                );
              })()}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Automated Match Alert Rules" subtitle="Trigger instant notifications when new roles pass score thresholds" />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {alertRules.map((rule) => (
                  <div key={rule.id} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{rule.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Threshold ≥ {rule.minScore}% · {rule.freq}
                      </div>
                    </div>
                    <Badge tone="success">Active</Badge>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <input
                  value={newRuleName}
                  onChange={(e) => setNewRuleName(e.target.value)}
                  placeholder="Alert rule name"
                  style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <label style={{ fontSize: 12.5 }}>
                  Minimum Match Score: <strong>{alertScoreThreshold}%</strong>
                  <input
                    type="range"
                    min={50}
                    max={95}
                    value={alertScoreThreshold}
                    onChange={(e) => setAlertScoreThreshold(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </label>
                <Button
                  size="sm"
                  onClick={() => {
                    if (!newRuleName.trim()) return;
                    setAlertRules((prev) => [
                      ...prev,
                      {
                        id: `ar_${Date.now()}`,
                        name: newRuleName.trim(),
                        minScore: alertScoreThreshold,
                        freq: 'daily',
                      },
                    ]);
                    setNewRuleName('');
                  }}
                >
                  Save Alert Rule
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
