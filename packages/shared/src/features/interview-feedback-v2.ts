import { z } from 'zod';
import { nowIso } from '../utils/ids-and-dates.js';

export const RecommendationDecisionSchema = z.enum([
  'strong_hire',
  'hire',
  'lean_hire',
  'lean_no',
  'no_hire',
]);
export type RecommendationDecision = z.infer<typeof RecommendationDecisionSchema>;

export const CompetencySignalSchema = z.enum([
  'strong_positive',
  'positive',
  'mixed',
  'negative',
  'red_flag',
]);
export type CompetencySignal = z.infer<typeof CompetencySignalSchema>;

export const ConsensusOutcomeSchema = z.enum([
  'offer_approved',
  'hold_additional_round',
  'reject',
  'pending_debrief',
]);
export type ConsensusOutcome = z.infer<typeof ConsensusOutcomeSchema>;

export interface CompetencyAnchorDefinition {
  key: string;
  label: string;
  category: 'technical' | 'architecture' | 'product' | 'leadership' | 'collaboration';
  defaultWeight: number;
  anchors: Record<1 | 2 | 3 | 4 | 5, string>;
  probeQuestions: readonly string[];
}

export const STRUCTURED_COMPETENCY_CATALOG: readonly CompetencyAnchorDefinition[] = [
  {
    key: 'coding_correctness',
    label: 'Coding & Algorithmic Fluency',
    category: 'technical',
    defaultWeight: 1.25,
    anchors: {
      1: 'Unable to translate requirements into working code; misses core edge cases even with heavy hints.',
      2: 'Produces partial solution with significant bugs or suboptimal complexity; requires repeated prompting.',
      3: 'Implements working solution for core path and handles major edge cases after light clarification.',
      4: 'Writes clean, idiomatic, bug-free code with strong complexity awareness and proactive edge-case tests.',
      5: 'Exceptional fluency; articulates multiple optimal approaches, trade-offs, and invariants effortlessly.',
    },
    probeQuestions: [
      'How would this behave under memory pressure or skewed input distribution?',
      'What invariants guarantee termination and correctness?',
    ],
  },
  {
    key: 'system_architecture',
    label: 'System Design & Scalability',
    category: 'architecture',
    defaultWeight: 1.3,
    anchors: {
      1: 'Conflates basic components; cannot reason about latency, storage, or failure modes.',
      2: 'Proposes generic diagram without quantifying scale, bottlenecks, or consistency guarantees.',
      3: 'Covers functional API, data model, and primary scaling levers with minor guidance.',
      4: 'Designs resilient distributed topology with realistic SLAs, backpressure, and clear trade-offs.',
      5: 'Demonstrates staff-level mastery of multi-region consistency, cost-latency Pareto frontiers, and operability.',
    },
    probeQuestions: [
      'Where is the single point of failure when traffic spikes 10x?',
      'How do you handle idempotency and out-of-order events?',
    ],
  },
  {
    key: 'debugging_rigor',
    label: 'Debugging & Root-Cause Rigor',
    category: 'technical',
    defaultWeight: 1.0,
    anchors: {
      1: 'Guesses randomly without forming falsifiable hypotheses or reading logs.',
      2: 'Follows linear trial-and-error; struggles to isolate state vs network vs timing defects.',
      3: 'Systematically narrows scope using telemetry and reproduces issues reliably.',
      4: 'Rapidly isolates root cause, validates fix with regression checks, and proposes preventive guardrails.',
      5: 'Identifies subtle concurrency, memory, or systemic failure cascades before reproduction completes.',
    },
    probeQuestions: [
      'What single metric or trace would falsify your top hypothesis?',
      'What guardrail prevents this class of incident from recurring?',
    ],
  },
  {
    key: 'product_craft',
    label: 'Product Sense & User Empathy',
    category: 'product',
    defaultWeight: 1.0,
    anchors: {
      1: 'Ignores user workflows or business goals; optimizes purely for arbitrary technical novelty.',
      2: 'Identifies surface features without connecting them to measurable customer outcomes.',
      3: 'Balances user friction against engineering effort for common use cases.',
      4: 'Proactively uncovers unstated user edge cases, accessibility needs, and instrumentation metrics.',
      5: 'Reframes ambiguous problem into high-leverage product strategy backed by clear success criteria.',
    },
    probeQuestions: [
      'Which user cohort suffers most if this constraint is violated?',
      'How would you measure adoption vs false-positive friction in week one?',
    ],
  },
  {
    key: 'ownership_execution',
    label: 'Ownership & Execution Drive',
    category: 'leadership',
    defaultWeight: 1.1,
    anchors: {
      1: 'Attributes setbacks exclusively to others; waits passively for step-by-step instructions.',
      2: 'Completes narrowly scoped tasks but misses cross-team dependencies or post-launch follow-through.',
      3: 'Takes accountability for assigned deliverables and escalates blockers early.',
      4: 'Drives ambiguous initiatives end-to-end, anticipates risks, and closes operational loops.',
      5: 'Elevates team-wide execution bar; turns systemic crises into durable process improvements.',
    },
    probeQuestions: [
      'Tell me about a time you noticed a silent failure nobody asked you to fix.',
      'What did you intentionally deprioritize and how did you align stakeholders?',
    ],
  },
  {
    key: 'communication_clarity',
    label: 'Communication & Collaboration',
    category: 'collaboration',
    defaultWeight: 1.0,
    anchors: {
      1: 'Dismissive of feedback or unable to articulate reasoning coherently.',
      2: 'Verbose or unclear under questioning; struggles to adapt explanation to audience.',
      3: 'Explains decisions clearly, listens actively, and incorporates interviewer hints.',
      4: 'Structured, concise, collaborative; surfaces assumptions upfront and welcomes constructive pushback.',
      5: 'Exceptional clarity across technical and non-technical levels; elevates shared problem-solving.',
    },
    probeQuestions: [
      'How did you resolve a high-stakes technical disagreement with a peer or PM?',
      'Can you summarize the key trade-off for an executive sponsor in 30 seconds?',
    ],
  },
];

export const RECOMMENDATION_SCORE_MAP: Record<RecommendationDecision, number> = {
  strong_hire: 5,
  hire: 4,
  lean_hire: 3,
  lean_no: 2,
  no_hire: 1,
};

export interface BiasLinterRule {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  pattern: RegExp;
  suggestion: string;
}

export const FEEDBACK_BIAS_LINTER_RULES: readonly BiasLinterRule[] = [
  {
    code: 'CULTURE_FIT_VAGUE',
    severity: 'warning',
    pattern: /\b(culture\s*fit|not\s+a\s+fit|vibe|beer\s+test|personality\s+clash)\b/i,
    suggestion: 'Replace subjective "culture fit" phrasing with observable collaboration or value behaviors.',
  },
  {
    code: 'AGE_TENURE_PROXY',
    severity: 'critical',
    pattern: /\b(digital\s+native|overqualified|too\s+senior\s+for\s+team|young\s+energy|old\s+school)\b/i,
    suggestion: 'Remove age/tenure proxy language; evaluate strictly against role level rubric anchors.',
  },
  {
    code: 'GENDERED_DESCRIPTOR',
    severity: 'warning',
    pattern: /\b(abrasive|bossy|aggressive|emotional|timid|pushy)\b/i,
    suggestion: 'Describe specific communication actions and impact rather than gendered personality labels.',
  },
  {
    code: 'UNSUPPORTED_GUT_FEEL',
    severity: 'warning',
    pattern: /\b(gut\s+feeling|instinct\s+says|just\s+didn't\s+click|felt\s+off)\b/i,
    suggestion: 'Cite concrete interview prompts, candidate quotes, or code/design artifacts.',
  },
  {
    code: 'HALO_SHORTCUT',
    severity: 'info',
    pattern: /\b(pedigree|ex-faang|ivy\s+league|rockstar|ninja|10x)\b/i,
    suggestion: 'Focus on demonstrated rubric evidence in this loop rather than prior employer pedigree or buzzwords.',
  },
];

export interface LinterFinding {
  ruleCode: string;
  severity: 'info' | 'warning' | 'critical';
  matchedPhrase: string;
  suggestion: string;
}

export function lintInterviewFeedbackText(input: {
  strengthsSummary: string;
  concernsSummary: string;
  evidenceQuotes: readonly string[];
  overallScore: number;
  recommendation: RecommendationDecision;
}): { qualityScore: number; findings: LinterFinding[] } {
  const findings: LinterFinding[] = [];
  const combined = `${input.strengthsSummary}\n${input.concernsSummary}`;

  for (const rule of FEEDBACK_BIAS_LINTER_RULES) {
    const match = rule.pattern.exec(combined);
    if (match) {
      findings.push({
        ruleCode: rule.code,
        severity: rule.severity,
        matchedPhrase: match[0],
        suggestion: rule.suggestion,
      });
    }
  }

  if (input.strengthsSummary.trim().length < 40) {
    findings.push({
      ruleCode: 'THIN_STRENGTHS_EVIDENCE',
      severity: 'warning',
      matchedPhrase: '(strengths < 40 chars)',
      suggestion: 'Provide at least 2 specific observed strengths tied to rubric competencies.',
    });
  }

  if (input.concernsSummary.trim().length < 25 && input.recommendation !== 'strong_hire') {
    findings.push({
      ruleCode: 'MISSING_RISKS_OR_GROWTH',
      severity: 'info',
      matchedPhrase: '(concerns < 25 chars)',
      suggestion: 'Document probing areas, risks, or ramp-up expectations for balanced committee review.',
    });
  }

  if (input.evidenceQuotes.length === 0) {
    findings.push({
      ruleCode: 'NO_VERBATIM_EVIDENCE',
      severity: 'warning',
      matchedPhrase: '(0 evidence quotes)',
      suggestion: 'Attach at least one verbatim candidate quote or code/architecture observation.',
    });
  }

  const recNumeric = RECOMMENDATION_SCORE_MAP[input.recommendation];
  if (Math.abs(recNumeric - input.overallScore) >= 1.4) {
    findings.push({
      ruleCode: 'SCORE_RECOMMENDATION_DRIFT',
      severity: 'warning',
      matchedPhrase: `score=${input.overallScore.toFixed(1)} vs ${input.recommendation}`,
      suggestion: 'Reconcile competency ratings with your overall hire recommendation before submitting.',
    });
  }

  let penalty = 0;
  for (const f of findings) {
    penalty += f.severity === 'critical' ? 25 : f.severity === 'warning' ? 12 : 5;
  }

  return {
    qualityScore: Math.max(10, Math.min(100, 100 - penalty)),
    findings,
  };
}

export interface PanelConsensusSummary {
  candidateName: string;
  roleTitle: string;
  panelCount: number;
  weightedMeanScore: number;
  simpleMeanScore: number;
  scoreStdDev: number;
  agreementIndex: number;
  splitPanelDetected: boolean;
  hireVotes: number;
  noHireVotes: number;
  recommendedOutcome: ConsensusOutcome;
  competencyAverages: Array<{ key: string; label: string; averageScore: number; minScore: number; maxScore: number }>;
}

export function computePanelConsensusSummary(
  packets: ReadonlyArray<{
    candidateName: string;
    roleTitle: string;
    overallScore: number;
    confidenceLevel: number;
    recommendation: RecommendationDecision;
    competencies: ReadonlyArray<{ key: string; label: string; score: number }>;
  }>
): PanelConsensusSummary {
  if (packets.length === 0) {
    return {
      candidateName: 'Unknown',
      roleTitle: 'Unknown',
      panelCount: 0,
      weightedMeanScore: 0,
      simpleMeanScore: 0,
      scoreStdDev: 0,
      agreementIndex: 1,
      splitPanelDetected: false,
      hireVotes: 0,
      noHireVotes: 0,
      recommendedOutcome: 'pending_debrief',
      competencyAverages: [],
    };
  }

  const first = packets[0]!;
  let weightedSum = 0;
  let weightTotal = 0;
  let simpleSum = 0;
  let hireVotes = 0;
  let noHireVotes = 0;

  const compMap = new Map<string, { label: string; scores: number[] }>();

  for (const pkt of packets) {
    const weight = Math.max(1, pkt.confidenceLevel);
    weightedSum += pkt.overallScore * weight;
    weightTotal += weight;
    simpleSum += pkt.overallScore;

    if (pkt.recommendation === 'strong_hire' || pkt.recommendation === 'hire') {
      hireVotes += 1;
    } else if (pkt.recommendation === 'lean_no' || pkt.recommendation === 'no_hire') {
      noHireVotes += 1;
    }

    for (const c of pkt.competencies) {
      const entry = compMap.get(c.key) ?? { label: c.label, scores: [] };
      entry.scores.push(c.score);
      compMap.set(c.key, entry);
    }
  }

  const simpleMeanScore = Math.round((simpleSum / packets.length) * 100) / 100;
  const weightedMeanScore = Math.round((weightedSum / Math.max(1, weightTotal)) * 100) / 100;
  const variance =
    packets.reduce((acc, p) => acc + (p.overallScore - simpleMeanScore) ** 2, 0) / packets.length;
  const scoreStdDev = Math.round(Math.sqrt(variance) * 100) / 100;

  // Normalized inter-rater agreement index in [0, 1] over 1..5 scale (max stdDev = 2.0)
  const agreementIndex = Math.round(Math.max(0, 1 - scoreStdDev / 2.0) * 1000) / 1000;
  const splitPanelDetected =
    (hireVotes > 0 && noHireVotes > 0) || scoreStdDev >= 0.95;

  let recommendedOutcome: ConsensusOutcome = 'pending_debrief';
  if (splitPanelDetected) {
    recommendedOutcome = 'hold_additional_round';
  } else if (weightedMeanScore >= 3.7 && noHireVotes === 0) {
    recommendedOutcome = 'offer_approved';
  } else if (weightedMeanScore < 2.8 || noHireVotes > hireVotes) {
    recommendedOutcome = 'reject';
  }

  const competencyAverages = Array.from(compMap.entries()).map(([key, val]) => {
    const sum = val.scores.reduce((s, x) => s + x, 0);
    const minScore = Math.min(...val.scores);
    const maxScore = Math.max(...val.scores);
    return {
      key,
      label: val.label,
      averageScore: Math.round((sum / Math.max(1, val.scores.length)) * 100) / 100,
      minScore,
      maxScore,
    };
  });

  return {
    candidateName: first.candidateName,
    roleTitle: first.roleTitle,
    panelCount: packets.length,
    weightedMeanScore,
    simpleMeanScore,
    scoreStdDev,
    agreementIndex,
    splitPanelDetected,
    hireVotes,
    noHireVotes,
    recommendedOutcome,
    competencyAverages,
  };
}

export function buildCommitteeDebriefMarkdown(input: {
  candidateName: string;
  roleTitle: string;
  companyName: string;
  consensus: PanelConsensusSummary;
  packets: ReadonlyArray<{
    interviewerName: string;
    interviewRound: string;
    recommendation: RecommendationDecision;
    overallScore: number;
    strengthsSummary: string;
    concernsSummary: string;
  }>;
}): string {
  const lines: string[] = [
    `# Hiring Committee Debrief Packet: ${input.candidateName}`,
    `**Role:** ${input.roleTitle} (${input.companyName})`,
    `**Generated:** ${nowIso()}`,
    '',
    '## Consensus Summary',
    `- **Panel Size:** ${input.consensus.panelCount} interviewers`,
    `- **Weighted Mean Score:** ${input.consensus.weightedMeanScore.toFixed(2)} / 5.00`,
    `- **Agreement Index:** ${(input.consensus.agreementIndex * 100).toFixed(1)}% (StdDev ${input.consensus.scoreStdDev.toFixed(2)})`,
    `- **Split Panel Alert:** ${input.consensus.splitPanelDetected ? 'YES - Debrief Required' : 'No'}`,
    `- **Recommended Decision:** ${input.consensus.recommendedOutcome.replace(/_/g, ' ').toUpperCase()}`,
    '',
    '## Competency Breakdown',
  ];

  for (const c of input.consensus.competencyAverages) {
    lines.push(`- **${c.label}:** ${c.averageScore.toFixed(2)}/5 (range ${c.minScore}..${c.maxScore})`);
  }

  lines.push('', '## Interviewer Scorecards');
  for (const pkt of input.packets) {
    lines.push(
      `### ${pkt.interviewRound} — ${pkt.interviewerName} (${pkt.recommendation.toUpperCase()}, ${pkt.overallScore.toFixed(1)}/5)`,
      `- **Strengths:** ${pkt.strengthsSummary || 'None noted'}`,
      `- **Concerns / Probes:** ${pkt.concernsSummary || 'None noted'}`,
      ''
    );
  }

  return lines.join('\n');
}
