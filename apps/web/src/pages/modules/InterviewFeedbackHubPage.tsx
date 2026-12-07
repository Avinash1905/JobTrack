import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type FeedbackTab = 'packets' | 'submit' | 'calibration' | 'rubrics';
type Recommendation = 'strong_hire' | 'hire' | 'lean_hire' | 'lean_no' | 'no_hire';

interface CompetencyScore {
  key: string;
  label: string;
  score: number;
  weight: number;
}

interface ScorecardPacket {
  id: string;
  candidateName: string;
  roleTitle: string;
  companyName: string;
  interviewRound: string;
  interviewerName: string;
  interviewerRole: string;
  recommendation: Recommendation;
  confidence: number;
  overallScore: number;
  linterScore: number;
  blindLocked: boolean;
  strengths: string;
  concerns: string;
  evidenceQuotes: string[];
  competencies: CompetencyScore[];
  submittedAt: string;
}

interface CompetencyCatalogItem {
  key: string;
  label: string;
  weight: number;
  anchors: Record<number, string>;
}

const COMPETENCY_CATALOG: CompetencyCatalogItem[] = [
  {
    key: 'coding',
    label: 'Coding Fluency',
    weight: 1.25,
    anchors: {
      1: 'Struggles to translate prompt to working code.',
      2: 'Partial solution with significant edge-case bugs.',
      3: 'Clean working solution covering primary cases.',
      4: 'Idiomatic code with proactive complexity analysis.',
      5: 'Multiple optimal designs and invariant proofs.',
    },
  },
  {
    key: 'system_design',
    label: 'System Design',
    weight: 1.3,
    anchors: {
      1: 'Cannot reason about latency, storage, or failures.',
      2: 'Generic boxes without scale or bottleneck math.',
      3: 'Covers API, schema, and primary scaling levers.',
      4: 'Resilient distributed topology with clear trade-offs.',
      5: 'Staff-level mastery of multi-region consistency and cost.',
    },
  },
  {
    key: 'debugging',
    label: 'Debugging Rigor',
    weight: 1.0,
    anchors: {
      1: 'Random guessing without telemetry hypotheses.',
      2: 'Linear trial-and-error without isolating state.',
      3: 'Methodical log/metric narrowing to root cause.',
      4: 'Rapid isolation plus regression prevention guardrails.',
      5: 'Predicts cascading concurrency failure modes early.',
    },
  },
  {
    key: 'product_craft',
    label: 'Product Sense',
    weight: 1.0,
    anchors: {
      1: 'Ignores customer outcomes and user friction.',
      2: 'Surface features disconnected from metrics.',
      3: 'Balances user value vs engineering complexity.',
      4: 'Uncovers subtle accessibility and telemetry needs.',
      5: 'Reframes ambiguity into high-leverage strategy.',
    },
  },
  {
    key: 'ownership',
    label: 'Ownership & Drive',
    weight: 1.1,
    anchors: {
      1: 'Waits passively; deflects responsibility.',
      2: 'Handles narrow tasks; misses dependencies.',
      3: 'Accountable for deliverables and early escalation.',
      4: 'Drives ambiguous initiatives end-to-end.',
      5: 'Raises org-wide execution bar and resilience.',
    },
  },
  {
    key: 'communication',
    label: 'Communication',
    weight: 1.0,
    anchors: {
      1: 'Dismissive of feedback or incoherent reasoning.',
      2: 'Verbose or unclear under clarifying probes.',
      3: 'Clear explanation; incorporates hints cleanly.',
      4: 'Structured, collaborative, surfaces assumptions upfront.',
      5: 'Exceptional clarity across engineering and exec levels.',
    },
  },
];

const INITIAL_PACKETS: ScorecardPacket[] = [
  {
    id: 'int_101',
    candidateName: 'Aarav Mehta',
    roleTitle: 'Senior Backend Engineer',
    companyName: 'Stripe',
    interviewRound: 'System Design',
    interviewerName: 'Elena Vance',
    interviewerRole: 'Principal Engineer',
    recommendation: 'strong_hire',
    confidence: 5,
    overallScore: 4.55,
    linterScore: 96,
    blindLocked: false,
    strengths: 'Derived idempotent ledger outbox pattern with bounded backpressure and cleanly reasoned about hot-partition sharding.',
    concerns: 'Could probe deeper into cold-start cache stampede mitigation under regional failover.',
    evidenceQuotes: ['"We can shard the outbox by merchant_id prefix and cap retry jitter at 30s."'],
    competencies: [
      { key: 'coding', label: 'Coding Fluency', score: 4, weight: 1.25 },
      { key: 'system_design', label: 'System Design', score: 5, weight: 1.3 },
      { key: 'debugging', label: 'Debugging Rigor', score: 4, weight: 1.0 },
      { key: 'product_craft', label: 'Product Sense', score: 4, weight: 1.0 },
      { key: 'ownership', label: 'Ownership & Drive', score: 5, weight: 1.1 },
      { key: 'communication', label: 'Communication', score: 5, weight: 1.0 },
    ],
    submittedAt: '2026-12-05T18:20:00Z',
  },
  {
    id: 'int_102',
    candidateName: 'Aarav Mehta',
    roleTitle: 'Senior Backend Engineer',
    companyName: 'Stripe',
    interviewRound: 'Coding & Algorithms',
    interviewerName: 'Marcus Chen',
    interviewerRole: 'Staff Engineer',
    recommendation: 'lean_no',
    confidence: 4,
    overallScore: 2.75,
    linterScore: 88,
    blindLocked: false,
    strengths: 'Communicated invariant assumptions clearly before writing code and wrote clean helper signatures.',
    concerns: 'Hit off-by-one boundary error in sliding window rate limiter and required two hints to resolve concurrency lock ordering.',
    evidenceQuotes: ['"I forgot to check elapsed_ms == window_ms on the bucket rollover boundary."'],
    competencies: [
      { key: 'coding', label: 'Coding Fluency', score: 2, weight: 1.25 },
      { key: 'system_design', label: 'System Design', score: 3, weight: 1.3 },
      { key: 'debugging', label: 'Debugging Rigor', score: 3, weight: 1.0 },
      { key: 'product_craft', label: 'Product Sense', score: 3, weight: 1.0 },
      { key: 'ownership', label: 'Ownership & Drive', score: 3, weight: 1.1 },
      { key: 'communication', label: 'Communication', score: 3, weight: 1.0 },
    ],
    submittedAt: '2026-12-05T20:10:00Z',
  },
  {
    id: 'int_103',
    candidateName: 'Aarav Mehta',
    roleTitle: 'Senior Backend Engineer',
    companyName: 'Stripe',
    interviewRound: 'Hiring Manager & Ownership',
    interviewerName: 'Sofia Rodriguez',
    interviewerRole: 'Engineering Manager',
    recommendation: 'hire',
    confidence: 4,
    overallScore: 4.15,
    linterScore: 95,
    blindLocked: false,
    strengths: 'Owned post-incident remediation for 99.99% webhook delivery migration; quantified P99 latency drop from 420ms to 68ms.',
    concerns: 'Limited experience mentoring more than 2 junior engineers simultaneously.',
    evidenceQuotes: ['"I led the zero-downtime dual-write cutover across 14 microservices over 3 weeks."'],
    competencies: [
      { key: 'coding', label: 'Coding Fluency', score: 4, weight: 1.25 },
      { key: 'system_design', label: 'System Design', score: 4, weight: 1.3 },
      { key: 'debugging', label: 'Debugging Rigor', score: 4, weight: 1.0 },
      { key: 'product_craft', label: 'Product Sense', score: 4, weight: 1.0 },
      { key: 'ownership', label: 'Ownership & Drive', score: 5, weight: 1.1 },
      { key: 'communication', label: 'Communication', score: 4, weight: 1.0 },
    ],
    submittedAt: '2026-12-06T15:05:00Z',
  },
  {
    id: 'int_104',
    candidateName: 'Nadia Okafor',
    roleTitle: 'Staff ML Platform Engineer',
    companyName: 'Anthropic',
    interviewRound: 'Distributed Inference',
    interviewerName: 'Elena Vance',
    interviewerRole: 'Principal Engineer',
    recommendation: 'hire',
    confidence: 5,
    overallScore: 4.35,
    linterScore: 98,
    blindLocked: false,
    strengths: 'Strong KV-cache memory budgeting math and practical GPU batching trade-offs.',
    concerns: 'Minor gap on multi-tenant fairness preemption edge cases.',
    evidenceQuotes: ['"Continuous batching reduces tail TTFT by 38% when prompt lengths vary 4x."'],
    competencies: [
      { key: 'coding', label: 'Coding Fluency', score: 4, weight: 1.25 },
      { key: 'system_design', label: 'System Design', score: 5, weight: 1.3 },
      { key: 'debugging', label: 'Debugging Rigor', score: 4, weight: 1.0 },
      { key: 'product_craft', label: 'Product Sense', score: 4, weight: 1.0 },
      { key: 'ownership', label: 'Ownership & Drive', score: 4, weight: 1.1 },
      { key: 'communication', label: 'Communication', score: 5, weight: 1.0 },
    ],
    submittedAt: '2026-12-06T19:00:00Z',
  },
];

function runClientBiasLinter(strengths: string, concerns: string, quote: string) {
  const flags: Array<{ code: string; message: string; severity: 'warning' | 'critical' | 'info' }> = [];
  const combined = `${strengths} ${concerns}`;
  if (/\b(culture\s*fit|vibe|beer\s*test)\b/i.test(combined)) {
    flags.push({ code: 'CULTURE_FIT', severity: 'warning', message: 'Avoid vague "culture fit"; cite observable collaboration behaviors.' });
  }
  if (/\b(overqualified|digital\s*native|young\s*energy)\b/i.test(combined)) {
    flags.push({ code: 'AGE_PROXY', severity: 'critical', message: 'Remove age/tenure proxy language; evaluate against rubric anchors.' });
  }
  if (/\b(gut\s*feeling|instinct|just\s*didn't\s*click)\b/i.test(combined)) {
    flags.push({ code: 'GUT_FEEL', severity: 'warning', message: 'Anchor impression in concrete quotes or technical artifacts.' });
  }
  if (strengths.trim().length < 35) {
    flags.push({ code: 'THIN_STRENGTHS', severity: 'info', message: 'Add more detailed strengths evidence (>= 35 chars).' });
  }
  if (!quote.trim()) {
    flags.push({ code: 'NO_QUOTE', severity: 'warning', message: 'Include at least one verbatim candidate quote.' });
  }
  const penalty = flags.reduce((s, f) => s + (f.severity === 'critical' ? 25 : f.severity === 'warning' ? 12 : 5), 0);
  return { score: Math.max(15, 100 - penalty), flags };
}

export function InterviewFeedbackHubPage() {
  const [tab, setTab] = useState<FeedbackTab>('packets');
  const [packets, setPackets] = useState<ScorecardPacket[]>(INITIAL_PACKETS);
  const [selectedCandidate, setSelectedCandidate] = useState<string>('Aarav Mehta');
  const [blindMode, setBlindMode] = useState<boolean>(false);
  const [viewerName, setViewerName] = useState<string>('Marcus Chen');

  const [candName, setCandName] = useState('Aarav Mehta');
  const [roleTitle, setRoleTitle] = useState('Senior Backend Engineer');
  const [roundName, setRoundName] = useState('Architecture & Reliability');
  const [interviewer, setInterviewer] = useState('Liam Patel');
  const [rec, setRec] = useState<Recommendation>('hire');
  const [confidence, setConfidence] = useState(4);
  const [strengths, setStrengths] = useState('');
  const [concerns, setConcerns] = useState('');
  const [quote, setQuote] = useState('');
  const [compScores, setCompScores] = useState<Record<string, number>>({
    coding: 4,
    system_design: 4,
    debugging: 4,
    product_craft: 3,
    ownership: 4,
    communication: 4,
  });

  const candidates = useMemo(
    () => Array.from(new Set(packets.map((p) => p.candidateName))),
    [packets]
  );

  const candidatePackets = useMemo(
    () => packets.filter((p) => p.candidateName === selectedCandidate),
    [packets, selectedCandidate]
  );

  const consensus = useMemo(() => {
    if (candidatePackets.length === 0) {
      return { weightedMean: 0, stdDev: 0, agreementPct: 100, splitDetected: false, compAverages: [] as Array<{ label: string; avg: number }> };
    }
    const wSum = candidatePackets.reduce((s, p) => s + p.overallScore * p.confidence, 0);
    const wTot = candidatePackets.reduce((s, p) => s + p.confidence, 0);
    const simpleMean = candidatePackets.reduce((s, p) => s + p.overallScore, 0) / candidatePackets.length;
    const variance = candidatePackets.reduce((s, p) => s + (p.overallScore - simpleMean) ** 2, 0) / candidatePackets.length;
    const stdDev = Math.round(Math.sqrt(variance) * 100) / 100;
    const agreementPct = Math.round(Math.max(0, 1 - stdDev / 2) * 1000) / 10;
    const hasHire = candidatePackets.some((p) => p.recommendation === 'strong_hire' || p.recommendation === 'hire');
    const hasNo = candidatePackets.some((p) => p.recommendation === 'lean_no' || p.recommendation === 'no_hire');
    const splitDetected = (hasHire && hasNo) || stdDev >= 0.9;

    const compAverages = COMPETENCY_CATALOG.map((cat) => {
      const vals = candidatePackets
        .map((p) => p.competencies.find((c) => c.key === cat.key)?.score)
        .filter((v): v is number => typeof v === 'number');
      const avg = vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100 : 0;
      return { label: cat.label, avg };
    });

    return {
      weightedMean: Math.round((wSum / Math.max(1, wTot)) * 100) / 100,
      stdDev,
      agreementPct,
      splitDetected,
      compAverages,
    };
  }, [candidatePackets]);

  const calibrationStats = useMemo(() => {
    const orgMean = packets.length > 0 ? packets.reduce((s, p) => s + p.overallScore, 0) / packets.length : 3.5;
    const orgVar = packets.length > 0 ? packets.reduce((s, p) => s + (p.overallScore - orgMean) ** 2, 0) / packets.length : 0.5;
    const orgStd = Math.max(0.25, Math.sqrt(orgVar));

    const map = new Map<string, ScorecardPacket[]>();
    for (const p of packets) {
      const list = map.get(p.interviewerName) ?? [];
      list.push(p);
      map.set(p.interviewerName, list);
    }

    return Array.from(map.entries()).map(([name, list]) => {
      const mean = Math.round((list.reduce((s, p) => s + p.overallScore, 0) / list.length) * 100) / 100;
      const z = Math.round(((mean - orgMean) / orgStd) * 100) / 100;
      const avgLinter = Math.round((list.reduce((s, p) => s + p.linterScore, 0) / list.length) * 10) / 10;
      const band = z >= 0.8 ? 'lenient' : z <= -0.8 ? 'strict' : 'calibrated';
      return { name, count: list.length, mean, z, avgLinter, band };
    });
  }, [packets]);

  const draftLint = useMemo(
    () => runClientBiasLinter(strengths, concerns, quote),
    [strengths, concerns, quote]
  );

  function handleSubmitScorecard(e: FormEvent) {
    e.preventDefault();
    const competencies: CompetencyScore[] = COMPETENCY_CATALOG.map((c) => ({
      key: c.key,
      label: c.label,
      score: compScores[c.key] ?? 3,
      weight: c.weight,
    }));
    const wSum = competencies.reduce((s, c) => s + c.score * c.weight, 0);
    const wTot = competencies.reduce((s, c) => s + c.weight, 0);
    const overallScore = Math.round((wSum / Math.max(0.1, wTot)) * 100) / 100;

    const newPkt: ScorecardPacket = {
      id: `int_${Date.now()}`,
      candidateName: candName.trim() || 'Candidate',
      roleTitle: roleTitle.trim() || 'Engineer',
      companyName: 'Stripe',
      interviewRound: roundName.trim() || 'Technical Panel',
      interviewerName: interviewer.trim() || 'Interviewer',
      interviewerRole: 'Senior Engineer',
      recommendation: rec,
      confidence,
      overallScore,
      linterScore: draftLint.score,
      blindLocked: true,
      strengths: strengths.trim() || 'Structured problem solving observed.',
      concerns: concerns.trim() || 'No major concerns flagged.',
      evidenceQuotes: quote.trim() ? [quote.trim()] : [],
      competencies,
      submittedAt: new Date().toISOString(),
    };

    setPackets((prev) => [newPkt, ...prev]);
    setSelectedCandidate(newPkt.candidateName);
    setStrengths('');
    setConcerns('');
    setQuote('');
    setTab('packets');
  }

  function downloadDebriefMarkdown() {
    const lines = [
      `# Hiring Committee Debrief: ${selectedCandidate}`,
      `Weighted Score: ${consensus.weightedMean}/5 | Agreement: ${consensus.agreementPct}%`,
      '',
      ...candidatePackets.map(
        (p) => `## ${p.interviewRound} (${p.interviewerName}) — ${p.recommendation.toUpperCase()} (${p.overallScore}/5)\n- Strengths: ${p.strengths}\n- Concerns: ${p.concerns}`
      ),
    ];
    const blob = new Blob([lines.join('\n\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedCandidate.toLowerCase().replace(/\s+/g, '-')}-debrief.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const packetColumns: TableColumn<ScorecardPacket>[] = [
    {
      key: 'interviewer',
      header: 'Interviewer & Round',
      render: (p) => (
        <div>
          <div style={{ fontWeight: 600 }}>{p.interviewerName}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.interviewRound}</div>
        </div>
      ),
    },
    {
      key: 'recommendation',
      header: 'Decision',
      render: (p) => {
        const hidden = blindMode && p.interviewerName !== viewerName;
        if (hidden) return <Badge tone="neutral">Blind Locked</Badge>;
        return <StatusPill status={p.recommendation.includes('hire') ? 'completed' : 'rejected'} />;
      },
    },
    {
      key: 'score',
      header: 'Weighted Score',
      render: (p) => {
        const hidden = blindMode && p.interviewerName !== viewerName;
        return hidden ? '—' : <strong>{p.overallScore.toFixed(2)} / 5</strong>;
      },
    },
    {
      key: 'linter',
      header: 'Evidence Quality',
      render: (p) => (
        <Badge tone={p.linterScore >= 85 ? 'success' : p.linterScore >= 65 ? 'warning' : 'danger'}>
          {p.linterScore} / 100
        </Badge>
      ),
    },
    {
      key: 'notes',
      header: 'Strengths & Evidence',
      render: (p) => {
        const hidden = blindMode && p.interviewerName !== viewerName;
        return (
          <div style={{ maxWidth: 360, fontSize: 12.5 }}>
            {hidden ? '[Redacted under blind-review policy]' : p.strengths}
          </div>
        );
      },
    },
  ];

  // Radar geometry for 6 competencies
  const radarCenter = 135;
  const radarRadius = 96;
  const radarPolygonPoints = useMemo(() => {
    return consensus.compAverages
      .map((c, idx) => {
        const angle = (Math.PI * 2 * idx) / Math.max(1, consensus.compAverages.length) - Math.PI / 2;
        const r = (c.avg / 5) * radarRadius;
        return `${radarCenter + r * Math.cos(angle)},${radarCenter + r * Math.sin(angle)}`;
      })
      .join(' ');
  }, [consensus.compAverages]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Interview Feedback & Hiring Committee Consensus Hub"
          subtitle="Structured competency rubrics, blind-review lock, bias/evidence linting, and interviewer calibration analytics"
          actions={
            <>
              <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={downloadDebriefMarkdown}>
                Export Debrief .MD
              </Button>
              <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setTab('submit')}>
                Submit Scorecard
              </Button>
            </>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'packets', label: 'Committee Packets', icon: <Award size={14} /> },
                  { id: 'submit', label: 'Submit Scorecard', icon: <CheckCircle2 size={14} /> },
                  { id: 'calibration', label: 'Calibration & Drift', icon: <Sliders size={14} /> },
                  { id: 'rubrics', label: 'Rubric Anchors', icon: <ShieldCheck size={14} /> },
                ] as const
              ).map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  variant={tab === item.id ? 'primary' : 'secondary'}
                  leftIcon={item.icon}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <select
                value={selectedCandidate}
                onChange={(e) => setSelectedCandidate(e.target.value)}
                aria-label="Select candidate"
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                {candidates.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant={blindMode ? 'primary' : 'ghost'}
                leftIcon={<Eye size={14} />}
                onClick={() => setBlindMode((v) => !v)}
              >
                {blindMode ? `Blind Lock (${viewerName})` : 'Blind Lock: Off'}
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard label="Weighted Panel Score" value={`${consensus.weightedMean} / 5`} delta={`${candidatePackets.length} panelists`} />
        <StatCard label="Agreement Index" value={`${consensus.agreementPct}%`} delta={`Score StdDev: ${consensus.stdDev}`} />
        <StatCard
          label="Split Panel Status"
          value={consensus.splitDetected ? 'Debrief Needed' : 'Aligned'}
          delta={consensus.splitDetected ? 'Conflicting hire/no-hire votes' : 'Consensus within threshold'}
        />
        <StatCard
          label="Avg Evidence Quality"
          value={`${
            candidatePackets.length > 0
              ? Math.round(candidatePackets.reduce((s, p) => s + p.linterScore, 0) / candidatePackets.length)
              : 0
          }/100`}
          delta="Bias & quote completeness check"
        />
      </div>

      {tab === 'packets' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title={`6-Axis Competency Radar: ${selectedCandidate}`} subtitle="Panel averages vs 3.5 hiring bar" />
            <CardBody>
              <svg viewBox="0 0 270 270" style={{ width: '100%', maxHeight: 270 }} role="img" aria-label="Competency radar chart">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <circle
                    key={lvl}
                    cx={radarCenter}
                    cy={radarCenter}
                    r={(lvl / 5) * radarRadius}
                    fill="none"
                    stroke="#cbd5e1"
                    strokeDasharray={lvl === 3 ? '4 2' : undefined}
                  />
                ))}
                {consensus.compAverages.map((comp, idx) => {
                  const angle = (Math.PI * 2 * idx) / Math.max(1, consensus.compAverages.length) - Math.PI / 2;
                  const x2 = radarCenter + radarRadius * Math.cos(angle);
                  const y2 = radarCenter + radarRadius * Math.sin(angle);
                  const lx = radarCenter + (radarRadius + 20) * Math.cos(angle);
                  const ly = radarCenter + (radarRadius + 16) * Math.sin(angle);
                  return (
                    <g key={comp.label}>
                      <line x1={radarCenter} y1={radarCenter} x2={x2} y2={y2} stroke="#cbd5e1" />
                      <text x={lx} y={ly} fontSize={9.5} textAnchor="middle" fill="currentColor">
                        {comp.label.split(' ')[0]} ({comp.avg})
                      </text>
                    </g>
                  );
                })}
                {radarPolygonPoints && (
                  <polygon points={radarPolygonPoints} fill="#4f46e5" fillOpacity={0.28} stroke="#4f46e5" strokeWidth={2.2} />
                )}
              </svg>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Panelist Scorecard Ledger" subtitle="Confidence-weighted evaluations & evidence audit" />
            <CardBody>
              {consensus.splitDetected && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 8,
                    marginBottom: 12,
                    background: 'var(--warning-bg)',
                    color: 'var(--warning-text)',
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  <AlertTriangle size={15} />
                  Split panel detected (StdDev {consensus.stdDev}). Schedule 20-minute hiring committee debrief.
                </div>
              )}
              <DataTable columns={packetColumns} rows={candidatePackets} rowKey={(p) => p.id} />
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'submit' && (
        <Card>
          <CardHeader title="Structured Scorecard Submission & Real-Time Evidence Linter" subtitle="Rate competencies with behavioral anchors and verify objective feedback quality" />
          <CardBody>
            <form onSubmit={handleSubmitScorecard} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Candidate Name</label>
                  <input value={candName} onChange={(e) => setCandName(e.target.value)} style={{ width: '100%', padding: 7 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Role Title</label>
                  <input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} style={{ width: '100%', padding: 7 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Interview Round</label>
                  <input value={roundName} onChange={(e) => setRoundName(e.target.value)} style={{ width: '100%', padding: 7 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Interviewer</label>
                  <input
                    value={interviewer}
                    onChange={(e) => {
                      setInterviewer(e.target.value);
                      setViewerName(e.target.value);
                    }}
                    style={{ width: '100%', padding: 7 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Recommendation</label>
                  <select value={rec} onChange={(e) => setRec(e.target.value as Recommendation)} style={{ width: '100%', padding: 7 }}>
                    <option value="strong_hire">Strong Hire</option>
                    <option value="hire">Hire</option>
                    <option value="lean_hire">Lean Hire</option>
                    <option value="lean_no">Lean No</option>
                    <option value="no_hire">No Hire</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Confidence (1-5)</label>
                  <input type="number" min={1} max={5} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} style={{ width: '100%', padding: 7 }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {COMPETENCY_CATALOG.map((c) => {
                  const val = compScores[c.key] ?? 3;
                  return (
                    <div key={c.key} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-default)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <strong style={{ fontSize: 13 }}>{c.label}</strong>
                        <Badge tone={val >= 4 ? 'success' : val === 3 ? 'info' : 'warning'}>{val} / 5</Badge>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={val}
                        onChange={(e) => setCompScores((prev) => ({ ...prev, [c.key]: Number(e.target.value) }))}
                        style={{ width: '100%' }}
                      />
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{c.anchors[val]}</div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Observed Strengths</label>
                  <textarea rows={3} value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="Specific behaviors, code trade-offs, and metrics..." style={{ width: '100%', padding: 8 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Concerns & Probing Areas</label>
                  <textarea rows={3} value={concerns} onChange={(e) => setConcerns(e.target.value)} placeholder="Gaps observed or areas for next round..." style={{ width: '100%', padding: 8 }} />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Verbatim Candidate Quote / Artifact</label>
                <input value={quote} onChange={(e) => setQuote(e.target.value)} placeholder='e.g. "We partitioned the event log by tenant_id to preserve ordering."' style={{ width: '100%', padding: 8 }} />
              </div>

              <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong style={{ fontSize: 13 }}>Live Bias & Evidence Linter</strong>
                  <Badge tone={draftLint.score >= 85 ? 'success' : draftLint.score >= 65 ? 'warning' : 'danger'}>
                    Quality Score: {draftLint.score} / 100
                  </Badge>
                </div>
                {draftLint.flags.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--success-text)' }}>All evidence and neutrality checks passed.</div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
                    {draftLint.flags.map((f) => (
                      <li key={f.code}>
                        <strong>{f.code}:</strong> {f.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <Button type="submit">Submit Structured Scorecard</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {tab === 'calibration' && (
        <Card>
          <CardHeader title="Interviewer Calibration & Harshness Z-Score Drift" subtitle="Identify lenient/strict scoring outliers across the hiring bar" />
          <CardBody>
            <svg viewBox="0 0 600 180" style={{ width: '100%', height: 180, marginBottom: 16 }} role="img" aria-label="Calibration z-score plot">
              <line x1={300} y1={15} x2={300} y2={155} stroke="#94a3b8" strokeDasharray="4 2" />
              <line x1={40} y1={155} x2={560} y2={155} stroke="#cbd5e1" />
              {calibrationStats.map((st, idx) => {
                const cx = Math.max(60, Math.min(540, 300 + st.z * 90));
                const cy = 35 + idx * 30;
                const fill = st.band === 'calibrated' ? '#10b981' : st.band === 'lenient' ? '#f59e0b' : '#ef4444';
                return (
                  <g key={st.name}>
                    <circle cx={cx} cy={cy} r={8} fill={fill} />
                    <text x={cx + 12} y={cy + 4} fontSize={11.5} fill="currentColor">
                      {st.name} (mean {st.mean}, z={st.z})
                    </text>
                  </g>
                );
              })}
              <text x={50} y={172} fontSize={11} fill="var(--text-muted)">← Stricter (-z)</text>
              <text x={275} y={172} fontSize={11} fill="var(--text-muted)">Org Mean</text>
              <text x={480} y={172} fontSize={11} fill="var(--text-muted)">Lenient (+z) →</text>
            </svg>
            <DataTable
              columns={[
                { key: 'name', header: 'Interviewer', render: (r) => <strong>{r.name}</strong> },
                { key: 'count', header: 'Scorecards', render: (r) => r.count },
                { key: 'mean', header: 'Mean Score', render: (r) => `${r.mean} / 5` },
                { key: 'z', header: 'Harshness Z-Score', render: (r) => r.z.toFixed(2) },
                { key: 'avgLinter', header: 'Avg Evidence Quality', render: (r) => `${r.avgLinter}/100` },
                {
                  key: 'band',
                  header: 'Calibration Band',
                  render: (r) => <Badge tone={r.band === 'calibrated' ? 'success' : 'warning'}>{r.band}</Badge>,
                },
              ]}
              rows={calibrationStats}
              rowKey={(r) => r.name}
            />
          </CardBody>
        </Card>
      )}

      {tab === 'rubrics' && (
        <Card>
          <CardHeader title="Structured Competency Rubric Anchor Matrix" subtitle="Standardized 1–5 behavioral anchors shared across interview panels" />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
              {COMPETENCY_CATALOG.map((c) => (
                <div key={c.key} style={{ padding: 14, borderRadius: 8, border: '1px solid var(--border-default)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong>{c.label}</strong>
                    <Badge tone="info">Weight {c.weight}x</Badge>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                    {[5, 4, 3, 2, 1].map((lvl) => (
                      <div key={lvl}>
                        <strong>{lvl}:</strong> {c.anchors[lvl]}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
