import { nowIso } from '@jobtrack/shared';
import type {
  CompetencyRatingInput,
  CompetencyRatingRow,
  ConsensusDecisionStatus,
  Recommendation,
  ScorecardPacketRecord,
  ScorecardPacketRow,
} from './interview-feedback.types.js';

export const RECOMMENDATION_NUMERIC: Record<Recommendation, number> = {
  strong_hire: 5.0,
  hire: 4.0,
  lean_hire: 3.0,
  lean_no: 2.0,
  no_hire: 1.0,
};

export interface FeedbackBiasRule {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  pattern: RegExp;
  suggestion: string;
}

export const BIAS_AND_QUALITY_RULES: readonly FeedbackBiasRule[] = [
  {
    code: 'CULTURE_FIT_VAGUE',
    severity: 'warning',
    pattern: /\b(culture\s*fit|not\s+a\s+fit|vibe|beer\s+test|personality\s+clash)\b/i,
    suggestion: 'Replace subjective "culture fit" phrasing with observable collaboration behaviors.',
  },
  {
    code: 'AGE_TENURE_PROXY',
    severity: 'critical',
    pattern: /\b(digital\s+native|overqualified|too\s+senior\s+for\s+team|young\s+energy|old\s+school)\b/i,
    suggestion: 'Remove age/tenure proxy language and evaluate strictly against role level anchors.',
  },
  {
    code: 'GENDERED_DESCRIPTOR',
    severity: 'warning',
    pattern: /\b(abrasive|bossy|aggressive|emotional|timid|pushy)\b/i,
    suggestion: 'Cite specific communication behaviors and impact instead of gendered personality labels.',
  },
  {
    code: 'UNSUPPORTED_GUT_FEEL',
    severity: 'warning',
    pattern: /\b(gut\s+feeling|instinct\s+says|just\s+didn't\s+click|felt\s+off)\b/i,
    suggestion: 'Anchor assessment in concrete interview prompts, candidate quotes, or system artifacts.',
  },
  {
    code: 'PEDIGREE_HALO',
    severity: 'info',
    pattern: /\b(pedigree|ex-faang|ivy\s+league|rockstar|ninja|10x)\b/i,
    suggestion: 'Focus on demonstrated rubric evidence in this session rather than prior employer pedigree.',
  },
];

export interface FeedbackLintResult {
  linterScore: number;
  findings: Array<{
    ruleCode: string;
    severity: 'info' | 'warning' | 'critical';
    matchedPhrase: string;
    suggestion: string;
  }>;
}

export function computeWeightedOverallScore(ratings: readonly CompetencyRatingInput[]): number {
  if (ratings.length === 0) return 3.0;
  let weightedSum = 0;
  let weightTotal = 0;
  for (const r of ratings) {
    const w = Math.max(0.25, r.weight);
    weightedSum += r.score * w;
    weightTotal += w;
  }
  return Math.round((weightedSum / Math.max(0.25, weightTotal)) * 100) / 100;
}

export function lintScorecardEvidence(input: {
  strengthsSummary: string;
  concernsSummary: string;
  evidenceQuotes: readonly string[];
  overallScore: number;
  recommendation: Recommendation;
  ratings: readonly CompetencyRatingInput[];
}): FeedbackLintResult {
  const findings: FeedbackLintResult['findings'] = [];
  const combined = `${input.strengthsSummary}\n${input.concernsSummary}\n${input.ratings.map((r) => r.evidenceNote).join('\n')}`;

  for (const rule of BIAS_AND_QUALITY_RULES) {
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
      suggestion: 'Document at least 2 concrete observed strengths mapped to rubric criteria.',
    });
  }

  if (input.concernsSummary.trim().length < 25 && input.recommendation !== 'strong_hire') {
    findings.push({
      ruleCode: 'MISSING_GROWTH_OR_RISKS',
      severity: 'info',
      matchedPhrase: '(concerns < 25 chars)',
      suggestion: 'Capture probing areas, risks, or ramp-up focus areas for committee balance.',
    });
  }

  if (input.evidenceQuotes.length === 0) {
    findings.push({
      ruleCode: 'NO_VERBATIM_EVIDENCE',
      severity: 'warning',
      matchedPhrase: '(0 verbatim quotes)',
      suggestion: 'Include at least one verbatim candidate quote or code/architecture artifact note.',
    });
  }

  const missingRatingEvidence = input.ratings.filter((r) => r.evidenceNote.trim().length < 10).length;
  if (missingRatingEvidence > 0) {
    findings.push({
      ruleCode: 'SPARSE_COMPETENCY_NOTES',
      severity: 'info',
      matchedPhrase: `${missingRatingEvidence} competencies missing notes`,
      suggestion: 'Add brief behavioral or technical evidence notes for each scored competency.',
    });
  }

  const recTarget = RECOMMENDATION_NUMERIC[input.recommendation];
  if (Math.abs(recTarget - input.overallScore) >= 1.35) {
    findings.push({
      ruleCode: 'SCORE_RECOMMENDATION_DRIFT',
      severity: 'warning',
      matchedPhrase: `overall=${input.overallScore.toFixed(2)} vs ${input.recommendation}`,
      suggestion: 'Align numeric competency scores with your overall hire recommendation.',
    });
  }

  let penalty = 0;
  for (const f of findings) {
    penalty += f.severity === 'critical' ? 25 : f.severity === 'warning' ? 12 : 5;
  }

  return {
    linterScore: Math.max(10, Math.min(100, 100 - penalty)),
    findings,
  };
}

export interface PanelConsensusAnalysis {
  candidateName: string;
  roleTitle: string;
  companyName: string;
  panelSize: number;
  weightedPanelScore: number;
  simpleMeanScore: number;
  scoreStdDev: number;
  agreementIndex: number;
  splitPanelDetected: boolean;
  hireVotes: number;
  leanHireVotes: number;
  noHireVotes: number;
  recommendedOutcome: ConsensusDecisionStatus;
  competencyBreakdown: Array<{
    competencyKey: string;
    competencyLabel: string;
    meanScore: number;
    minScore: number;
    maxScore: number;
    spread: number;
  }>;
  synthesizedStrengths: string[];
  synthesizedConcerns: string[];
  debriefFocusTopics: string[];
}

export function analyzePanelConsensus(
  packets: readonly ScorecardPacketRow[],
  ratingsByPacket: ReadonlyMap<string, readonly CompetencyRatingRow[]>
): PanelConsensusAnalysis {
  if (packets.length === 0) {
    return {
      candidateName: 'Unknown',
      roleTitle: 'Unknown',
      companyName: 'Unknown',
      panelSize: 0,
      weightedPanelScore: 0,
      simpleMeanScore: 0,
      scoreStdDev: 0,
      agreementIndex: 1,
      splitPanelDetected: false,
      hireVotes: 0,
      leanHireVotes: 0,
      noHireVotes: 0,
      recommendedOutcome: 'pending_debrief',
      competencyBreakdown: [],
      synthesizedStrengths: [],
      synthesizedConcerns: [],
      debriefFocusTopics: [],
    };
  }

  const first = packets[0]!;
  let weightedSum = 0;
  let weightTotal = 0;
  let simpleSum = 0;
  let hireVotes = 0;
  let leanHireVotes = 0;
  let noHireVotes = 0;

  const compMap = new Map<string, { label: string; scores: number[] }>();
  const synthesizedStrengths: string[] = [];
  const synthesizedConcerns: string[] = [];

  for (const pkt of packets) {
    const weight = Math.max(1, pkt.confidence_level);
    weightedSum += pkt.overall_score * weight;
    weightTotal += weight;
    simpleSum += pkt.overall_score;

    if (pkt.recommendation === 'strong_hire' || pkt.recommendation === 'hire') {
      hireVotes += 1;
    } else if (pkt.recommendation === 'lean_hire') {
      leanHireVotes += 1;
    } else {
      noHireVotes += 1;
    }

    if (pkt.strengths_summary.trim()) {
      synthesizedStrengths.push(`[${pkt.interview_round}] ${pkt.strengths_summary.trim()}`);
    }
    if (pkt.concerns_summary.trim()) {
      synthesizedConcerns.push(`[${pkt.interview_round}] ${pkt.concerns_summary.trim()}`);
    }

    const ratings = ratingsByPacket.get(pkt.id) ?? [];
    for (const r of ratings) {
      const entry = compMap.get(r.competency_key) ?? { label: r.competency_label, scores: [] };
      entry.scores.push(r.score);
      compMap.set(r.competency_key, entry);
    }
  }

  const simpleMeanScore = Math.round((simpleSum / packets.length) * 100) / 100;
  const weightedPanelScore = Math.round((weightedSum / Math.max(1, weightTotal)) * 100) / 100;
  const variance =
    packets.reduce((acc, p) => acc + (p.overall_score - simpleMeanScore) ** 2, 0) / packets.length;
  const scoreStdDev = Math.round(Math.sqrt(variance) * 100) / 100;
  const agreementIndex = Math.round(Math.max(0, 1 - scoreStdDev / 2.0) * 1000) / 1000;
  const splitPanelDetected = (hireVotes > 0 && noHireVotes > 0) || scoreStdDev >= 0.95;

  let recommendedOutcome: ConsensusDecisionStatus = 'pending_debrief';
  if (splitPanelDetected) {
    recommendedOutcome = 'hold_additional_round';
  } else if (weightedPanelScore >= 3.7 && noHireVotes === 0) {
    recommendedOutcome = 'offer_approved';
  } else if (weightedPanelScore < 2.8 || noHireVotes > hireVotes) {
    recommendedOutcome = 'reject';
  }

  const competencyBreakdown = Array.from(compMap.entries()).map(([key, item]) => {
    const meanScore = Math.round((item.scores.reduce((s, v) => s + v, 0) / Math.max(1, item.scores.length)) * 100) / 100;
    const minScore = Math.min(...item.scores);
    const maxScore = Math.max(...item.scores);
    return {
      competencyKey: key,
      competencyLabel: item.label,
      meanScore,
      minScore,
      maxScore,
      spread: maxScore - minScore,
    };
  });

  const debriefFocusTopics: string[] = [];
  for (const comp of competencyBreakdown) {
    if (comp.spread >= 2) {
      debriefFocusTopics.push(
        `Calibrate diverging ratings on ${comp.competencyLabel} (${comp.minScore}..${comp.maxScore}).`
      );
    } else if (comp.meanScore < 3.2) {
      debriefFocusTopics.push(
        `Assess risk mitigation for below-bar competency: ${comp.competencyLabel} (avg ${comp.meanScore}/5).`
      );
    }
  }
  if (splitPanelDetected && debriefFocusTopics.length === 0) {
    debriefFocusTopics.push('Panel shows split hire/no-hire recommendations; review verbatim evidence quotes.');
  }

  return {
    candidateName: first.candidate_name,
    roleTitle: first.role_title,
    companyName: first.company_name,
    panelSize: packets.length,
    weightedPanelScore,
    simpleMeanScore,
    scoreStdDev,
    agreementIndex,
    splitPanelDetected,
    hireVotes,
    leanHireVotes,
    noHireVotes,
    recommendedOutcome,
    competencyBreakdown,
    synthesizedStrengths,
    synthesizedConcerns,
    debriefFocusTopics,
  };
}

export interface InterviewerCalibrationMetrics {
  interviewerName: string;
  evaluationCount: number;
  meanScore: number;
  scoreStdDev: number;
  orgBaselineMean: number;
  harshnessZScore: number;
  calibrationBand: 'lenient' | 'calibrated' | 'strict' | 'central_tendency';
  avgLinterScore: number;
  strongHireRatePct: number;
  noHireRatePct: number;
}

export function computeInterviewerCalibrationMatrix(
  packets: readonly ScorecardPacketRow[]
): {
  orgBaselineMean: number;
  orgStdDev: number;
  interviewers: InterviewerCalibrationMetrics[];
} {
  if (packets.length === 0) {
    return { orgBaselineMean: 3.4, orgStdDev: 0.75, interviewers: [] };
  }

  const orgBaselineMean =
    Math.round((packets.reduce((s, p) => s + p.overall_score, 0) / packets.length) * 100) / 100;
  const orgVariance =
    packets.reduce((s, p) => s + (p.overall_score - orgBaselineMean) ** 2, 0) / packets.length;
  const orgStdDev = Math.max(0.25, Math.round(Math.sqrt(orgVariance) * 100) / 100);

  const byInterviewer = new Map<string, ScorecardPacketRow[]>();
  for (const p of packets) {
    const list = byInterviewer.get(p.interviewer_name) ?? [];
    list.push(p);
    byInterviewer.set(p.interviewer_name, list);
  }

  const interviewers: InterviewerCalibrationMetrics[] = [];
  for (const [name, list] of byInterviewer.entries()) {
    const meanScore =
      Math.round((list.reduce((s, p) => s + p.overall_score, 0) / list.length) * 100) / 100;
    const variance =
      list.reduce((s, p) => s + (p.overall_score - meanScore) ** 2, 0) / list.length;
    const scoreStdDev = Math.round(Math.sqrt(variance) * 100) / 100;
    const harshnessZScore = Math.round(((meanScore - orgBaselineMean) / orgStdDev) * 100) / 100;

    let calibrationBand: InterviewerCalibrationMetrics['calibrationBand'] = 'calibrated';
    if (list.length >= 3 && scoreStdDev < 0.25) {
      calibrationBand = 'central_tendency';
    } else if (harshnessZScore >= 0.85) {
      calibrationBand = 'lenient';
    } else if (harshnessZScore <= -0.85) {
      calibrationBand = 'strict';
    }

    const avgLinterScore =
      Math.round((list.reduce((s, p) => s + p.linter_score, 0) / list.length) * 10) / 10;
    const strongHireCount = list.filter((p) => p.recommendation === 'strong_hire').length;
    const noHireCount = list.filter((p) => p.recommendation === 'lean_no' || p.recommendation === 'no_hire').length;

    interviewers.push({
      interviewerName: name,
      evaluationCount: list.length,
      meanScore,
      scoreStdDev,
      orgBaselineMean,
      harshnessZScore,
      calibrationBand,
      avgLinterScore,
      strongHireRatePct: Math.round((strongHireCount / list.length) * 1000) / 10,
      noHireRatePct: Math.round((noHireCount / list.length) * 1000) / 10,
    });
  }

  return {
    orgBaselineMean,
    orgStdDev,
    interviewers: interviewers.sort((a, b) => Math.abs(b.harshnessZScore) - Math.abs(a.harshnessZScore)),
  };
}

export function applyBlindRedactionIfNeeded(
  packets: readonly ScorecardPacketRecord[],
  viewerInterviewerName?: string
): ScorecardPacketRecord[] {
  if (!viewerInterviewerName || !viewerInterviewerName.trim()) {
    return [...packets];
  }
  const viewerLower = viewerInterviewerName.trim().toLowerCase();
  const submittedCandidates = new Set(
    packets
      .filter((p) => p.interviewerName.toLowerCase() === viewerLower)
      .map((p) => `${p.candidateName.toLowerCase()}::${p.roleTitle.toLowerCase()}`)
  );

  return packets.map((pkt) => {
    const key = `${pkt.candidateName.toLowerCase()}::${pkt.roleTitle.toLowerCase()}`;
    const isOwn = pkt.interviewerName.toLowerCase() === viewerLower;
    if (!pkt.blindLocked || isOwn || submittedCandidates.has(key)) {
      return pkt;
    }
    return {
      ...pkt,
      recommendation: 'redacted_blind',
      overallScore: null,
      blindRedactedForViewer: true,
      strengthsSummary: '[Hidden under blind-review lock until you submit your own scorecard]',
      concernsSummary: '[Hidden under blind-review lock]',
      ratings: pkt.ratings.map((r) => ({ ...r, score: null, evidenceNote: '[Blind locked]' })),
    };
  });
}

export function buildConsensusPacketMarkdown(
  analysis: PanelConsensusAnalysis,
  packets: readonly ScorecardPacketRecord[]
): string {
  const lines: string[] = [
    `# Hiring Committee Debrief Packet — ${analysis.candidateName}`,
    `**Role:** ${analysis.roleTitle} | **Company:** ${analysis.companyName}`,
    `**Generated At:** ${nowIso()}`,
    '',
    '## Panel Consensus Metrics',
    `- **Interviewers:** ${analysis.panelSize}`,
    `- **Weighted Mean Score:** ${analysis.weightedPanelScore.toFixed(2)} / 5.00`,
    `- **Inter-Rater Agreement Index:** ${(analysis.agreementIndex * 100).toFixed(1)}% (StdDev ${analysis.scoreStdDev.toFixed(2)})`,
    `- **Split Panel Detected:** ${analysis.splitPanelDetected ? 'YES' : 'No'}`,
    `- **Votes:** ${analysis.hireVotes} Hire / ${analysis.leanHireVotes} Lean Hire / ${analysis.noHireVotes} No Hire`,
    `- **Recommended Outcome:** ${analysis.recommendedOutcome.replace(/_/g, ' ').toUpperCase()}`,
    '',
    '## Competency Averages',
  ];

  for (const c of analysis.competencyBreakdown) {
    lines.push(`- **${c.competencyLabel}:** ${c.meanScore.toFixed(2)}/5 (min ${c.minScore}, max ${c.maxScore})`);
  }

  if (analysis.debriefFocusTopics.length > 0) {
    lines.push('', '## Debrief Focus Topics');
    for (const topic of analysis.debriefFocusTopics) {
      lines.push(`- ${topic}`);
    }
  }

  lines.push('', '## Individual Scorecards');
  for (const p of packets) {
    lines.push(
      `### ${p.interviewRound} — ${p.interviewerName} (${p.interviewerRole})`,
      `- **Recommendation:** ${String(p.recommendation).toUpperCase()} | **Score:** ${p.overallScore !== null ? p.overallScore.toFixed(2) : 'REDACTED'} | **Confidence:** ${p.confidenceLevel}/5 | **Evidence Quality:** ${p.linterScore}/100`,
      `- **Strengths:** ${p.strengthsSummary}`,
      `- **Concerns:** ${p.concernsSummary}`,
      ''
    );
  }

  return lines.join('\n');
}
