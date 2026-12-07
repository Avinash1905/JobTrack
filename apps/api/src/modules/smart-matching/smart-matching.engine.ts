import type {
  JobSpecInputSchema,
  MatchingEvaluationRow,
  MatchingFeedbackRow,
  MatchingProfileRow,
  RecommendationBand,
  SeniorityLevel,
} from './smart-matching.types.js';
import type { z } from 'zod';

const SYNONYM_MAP: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  ecmascript: 'javascript',
  postgres: 'postgresql',
  psql: 'postgresql',
  k8s: 'kubernetes',
  nodejs: 'node.js',
  node: 'node.js',
  reactjs: 'react',
  'react.js': 'react',
  'amazon web services': 'aws',
  'google cloud': 'gcp',
  'machine learning': 'ml',
  cicd: 'ci/cd',
};

const LEVEL_INDEX: Record<SeniorityLevel, number> = {
  intern: 0,
  entry: 1,
  associate: 2,
  mid: 3,
  senior: 4,
  staff: 5,
  principal: 6,
  executive: 7,
};

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'you', 'are', 'our', 'will',
  'have', 'has', 'into', 'your', 'role', 'team', 'work', 'experience', 'years',
]);

function parseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

export function normalizeSkill(raw: string): string {
  const lowered = raw.trim().toLowerCase();
  return SYNONYM_MAP[lowered] ?? lowered;
}

export function tokenizeText(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9.+#/-\s]/g, ' ')
    .split(/\s+/)
    .map((t) => normalizeSkill(t))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function computeTfIdfCosineScore(textA: string, textB: string): number {
  const tokensA = tokenizeText(textA);
  const tokensB = tokenizeText(textB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) ?? 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) ?? 0) + 1);

  const vocab = new Set([...freqA.keys(), ...freqB.keys()]);
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const term of vocab) {
    const cA = freqA.get(term) ?? 0;
    const cB = freqB.get(term) ?? 0;
    const df = (cA > 0 ? 1 : 0) + (cB > 0 ? 1 : 0);
    const idf = Math.log(3 / (df + 1)) + 1;
    const wA = (cA > 0 ? 1 + Math.log(cA) : 0) * idf;
    const wB = (cB > 0 ? 1 + Math.log(cB) : 0) * idf;
    dot += wA * wB;
    normA += wA * wA;
    normB += wB * wB;
  }

  if (normA === 0 || normB === 0) return 0;
  const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Number((Math.min(1, Math.max(0, cosine)) * 100).toFixed(1));
}

export interface HybridJobMatchResult {
  jobId: string | null;
  companyName: string;
  jobTitle: string;
  overallScore: number;
  skillScore: number;
  lexicalBm25Score: number;
  salaryFitScore: number;
  locationFitScore: number;
  seniorityFitScore: number;
  matchedSkills: string[];
  missingMustHave: string[];
  missingNiceToHave: string[];
  explanations: string[];
  tailoringSuggestions: string[];
  recommendationBand: RecommendationBand;
}

export function evaluateHybridJobMatch(
  profile: MatchingProfileRow,
  job: z.infer<typeof JobSpecInputSchema>
): HybridJobMatchResult {
  const candSkills = new Set<string>([
    ...parseArray(profile.must_have_skills_json).map(normalizeSkill),
    ...parseArray(profile.nice_to_have_skills_json).map(normalizeSkill),
  ]);

  const descTokenSet = new Set(tokenizeText(job.description));
  const required = job.requiredSkills.length > 0
    ? job.requiredSkills
    : [...candSkills].filter((s) => descTokenSet.has(s));

  const reqCanonical = required.map((s) => ({ raw: s, norm: normalizeSkill(s) }));
  const niceCanonical = job.niceToHaveSkills.map((s) => ({ raw: s, norm: normalizeSkill(s) }));

  const matchedSkills: string[] = [];
  const missingMustHave: string[] = [];
  const missingNiceToHave: string[] = [];

  for (const r of reqCanonical) {
    if (candSkills.has(r.norm)) {
      matchedSkills.push(r.raw);
    } else {
      missingMustHave.push(r.raw);
    }
  }
  for (const n of niceCanonical) {
    if (candSkills.has(n.norm)) {
      if (!matchedSkills.includes(n.raw)) matchedSkills.push(n.raw);
    } else {
      missingNiceToHave.push(n.raw);
    }
  }

  const mustCoverage =
    reqCanonical.length > 0
      ? ((reqCanonical.length - missingMustHave.length) / reqCanonical.length) * 100
      : 70;
  const niceCoverage =
    niceCanonical.length > 0
      ? ((niceCanonical.length - missingNiceToHave.length) / niceCanonical.length) * 100
      : 80;
  const skillScore = Number((mustCoverage * 0.78 + niceCoverage * 0.22).toFixed(1));

  const candidateCorpus = [
    profile.resume_summary_text,
    ...parseArray(profile.target_titles_json),
    ...candSkills,
  ].join(' ');
  const jobCorpus = `${job.jobTitle} ${job.companyName} ${job.description} ${required.join(' ')}`;
  const lexicalBm25Score = computeTfIdfCosineScore(candidateCorpus, jobCorpus);

  let salaryFitScore = 72;
  if (job.salaryMax !== null || job.salaryMin !== null) {
    const sMax = job.salaryMax ?? job.salaryMin ?? profile.min_base_salary;
    const sMin = job.salaryMin ?? sMax * 0.85;
    if (sMin >= profile.min_base_salary) {
      salaryFitScore = 100;
    } else if (sMax >= profile.min_base_salary) {
      const ratio = (sMax - profile.min_base_salary) / Math.max(1, sMax - sMin);
      salaryFitScore = Number((74 + Math.min(1, ratio) * 26).toFixed(1));
    } else {
      const gapPct = (profile.min_base_salary - sMax) / Math.max(1, profile.min_base_salary);
      salaryFitScore = Number(Math.max(15, 70 - gapPct * 110).toFixed(1));
    }
  }

  const prefModes = new Set(parseArray(profile.preferred_work_modes_json));
  const prefLocs = parseArray(profile.target_locations_json).map((l) => l.toLowerCase());
  const jobLocLower = job.location.toLowerCase();
  const locMatch = prefLocs.some((loc) => jobLocLower.includes(loc));
  let locationFitScore = 60;
  if (prefModes.has(job.workMode)) {
    locationFitScore = job.workMode === 'remote' || locMatch || prefLocs.length === 0 ? 100 : 85;
  } else if (job.workMode === 'hybrid' && locMatch) {
    locationFitScore = 72;
  }

  const levelDiff = Math.abs(
    LEVEL_INDEX[profile.target_level] - LEVEL_INDEX[job.experienceLevel]
  );
  const seniorityFitScore =
    levelDiff === 0 ? 100 : levelDiff === 1 ? 82 : Math.max(25, 100 - levelDiff * 24);

  const wSum =
    profile.weight_skills +
    profile.weight_text +
    profile.weight_salary +
    profile.weight_location +
    profile.weight_level || 1;

  const overallScore = Number(
    Math.min(
      100,
      (skillScore * profile.weight_skills +
        lexicalBm25Score * profile.weight_text +
        salaryFitScore * profile.weight_salary +
        locationFitScore * profile.weight_location +
        seniorityFitScore * profile.weight_level) /
        wSum
    ).toFixed(1)
  );

  let recommendationBand: RecommendationBand = 'low_fit';
  if (overallScore >= 78 && missingMustHave.length <= 1) recommendationBand = 'strong_apply';
  else if (overallScore >= 62 && missingMustHave.length <= 3) recommendationBand = 'tailor_and_apply';
  else if (overallScore >= 46) recommendationBand = 'stretch_role';

  const explanations: string[] = [
    `Matched ${matchedSkills.length} of ${reqCanonical.length + niceCanonical.length} indexed role skills (${skillScore}% skill fit).`,
    `Lexical resume-to-JD alignment scored ${lexicalBm25Score}%.`,
    `Compensation fit ${salaryFitScore}% against floor ${profile.min_base_salary.toLocaleString()} ${profile.currency}.`,
  ];

  const tailoringSuggestions: string[] = [];
  if (missingMustHave.length > 0) {
    tailoringSuggestions.push(
      `Surface concrete projects demonstrating: ${missingMustHave.slice(0, 4).join(', ')}.`
    );
  }
  if (lexicalBm25Score < 55) {
    tailoringSuggestions.push(
      'Mirror domain terminology from the job description in your top-third summary bullets.'
    );
  }
  if (tailoringSuggestions.length === 0) {
    tailoringSuggestions.push('Strong alignment — submit directly and pair with warm referral outreach.');
  }

  return {
    jobId: job.jobId ?? null,
    companyName: job.companyName,
    jobTitle: job.jobTitle,
    overallScore,
    skillScore,
    lexicalBm25Score,
    salaryFitScore,
    locationFitScore,
    seniorityFitScore,
    matchedSkills,
    missingMustHave,
    missingNiceToHave,
    explanations,
    tailoringSuggestions,
    recommendationBand,
  };
}

export function recalibrateWeightsFromFeedback(
  profile: MatchingProfileRow,
  feedback: readonly MatchingFeedbackRow[],
  evaluationsById: ReadonlyMap<string, MatchingEvaluationRow>
): {
  recommendedWeights: {
    skills: number;
    text: number;
    salary: number;
    location: number;
    level: number;
  };
  insights: string[];
} {
  let posSalarySum = 0;
  let posSkillSum = 0;
  let posCount = 0;
  let negCount = 0;

  for (const fb of feedback) {
    if (!fb.evaluation_id) continue;
    const ev = evaluationsById.get(fb.evaluation_id);
    if (!ev) continue;
    if (fb.signal_type === 'applied' || fb.signal_type === 'interview_invited') {
      posSalarySum += ev.salary_fit_score;
      posSkillSum += ev.skill_score;
      posCount += 1;
    } else if (fb.signal_type === 'dismissed') {
      negCount += 1;
    }
  }

  let wSkills = profile.weight_skills;
  let wText = profile.weight_text;
  let wSalary = profile.weight_salary;
  const wLocation = profile.weight_location;
  const wLevel = profile.weight_level;
  const insights: string[] = [];

  if (posCount >= 2) {
    const avgPosSalary = posSalarySum / posCount;
    const avgPosSkill = posSkillSum / posCount;
    if (avgPosSalary > 85) {
      wSalary = Math.min(0.32, wSalary + 0.04);
      insights.push('Your applied roles strongly cluster in high-salary bands (+4% salary weight).');
    }
    if (avgPosSkill > 82) {
      wSkills = Math.min(0.52, wSkills + 0.03);
      insights.push('High skill-overlap roles convert best in your pipeline (+3% skill weight).');
    }
  }
  if (negCount >= 3) {
    wText = Math.max(0.15, wText - 0.02);
    insights.push('Reduced generic text similarity noise based on dismissed role feedback.');
  }
  if (insights.length === 0) {
    insights.push('Collecting more apply/dismiss signals to refine personalized ranking weights.');
  }

  const sum = wSkills + wText + wSalary + wLocation + wLevel || 1;
  return {
    recommendedWeights: {
      skills: Number((wSkills / sum).toFixed(3)),
      text: Number((wText / sum).toFixed(3)),
      salary: Number((wSalary / sum).toFixed(3)),
      location: Number((wLocation / sum).toFixed(3)),
      level: Number((wLevel / sum).toFixed(3)),
    },
    insights,
  };
}

export interface ProfileAbComparisonItem {
  profileId: string;
  profileLabel: string;
  overallScore: number;
  skillScore: number;
  lexicalBm25Score: number;
  recommendationBand: RecommendationBand;
  matchedSkills: string[];
  missingMustHave: string[];
  winnerDelta: number;
}

export interface MatchingQualityTelemetry {
  totalEvaluations: number;
  totalFeedbackSignals: number;
  applyConversionRatePct: number;
  avgScoreOfAppliedRoles: number;
  avgScoreOfDismissedRoles: number;
  scoreSeparationLift: number;
  precisionAt5Pct: number;
}

export function compareProfilesForTargetJob(
  profiles: readonly MatchingProfileRow[],
  job: z.infer<typeof JobSpecInputSchema>
): {
  winningProfileId: string | null;
  comparisons: ProfileAbComparisonItem[];
} {
  if (profiles.length === 0) {
    return { winningProfileId: null, comparisons: [] };
  }

  const scored = profiles.map((p) => ({
    profile: p,
    evalResult: evaluateHybridJobMatch(p, job),
  }));
  scored.sort((a, b) => b.evalResult.overallScore - a.evalResult.overallScore);
  const topScore = scored[0]?.evalResult.overallScore ?? 0;

  return {
    winningProfileId: scored[0]?.profile.id ?? null,
    comparisons: scored.map((item) => ({
      profileId: item.profile.id,
      profileLabel: item.profile.profile_label,
      overallScore: item.evalResult.overallScore,
      skillScore: item.evalResult.skillScore,
      lexicalBm25Score: item.evalResult.lexicalBm25Score,
      recommendationBand: item.evalResult.recommendationBand,
      matchedSkills: item.evalResult.matchedSkills,
      missingMustHave: item.evalResult.missingMustHave,
      winnerDelta: Number((item.evalResult.overallScore - topScore).toFixed(1)),
    })),
  };
}

export function computeMatchingQualityTelemetry(
  evaluations: readonly MatchingEvaluationRow[],
  feedback: readonly MatchingFeedbackRow[]
): MatchingQualityTelemetry {
  const evalById = new Map<string, MatchingEvaluationRow>();
  for (const e of evaluations) evalById.set(e.id, e);

  const positiveSignals = feedback.filter(
    (f) => f.signal_type === 'applied' || f.signal_type === 'interview_invited' || f.signal_type === 'saved'
  );
  const dismissedSignals = feedback.filter((f) => f.signal_type === 'dismissed');

  const posScores = positiveSignals
    .map((f) => (f.evaluation_id ? evalById.get(f.evaluation_id)?.overall_score : undefined))
    .filter((s): s is number => typeof s === 'number');
  const negScores = dismissedSignals
    .map((f) => (f.evaluation_id ? evalById.get(f.evaluation_id)?.overall_score : undefined))
    .filter((s): s is number => typeof s === 'number');

  const avgPos =
    posScores.length > 0
      ? Number((posScores.reduce((s, x) => s + x, 0) / posScores.length).toFixed(1))
      : 0;
  const avgNeg =
    negScores.length > 0
      ? Number((negScores.reduce((s, x) => s + x, 0) / negScores.length).toFixed(1))
      : 0;

  const top5 = [...evaluations].sort((a, b) => b.overall_score - a.overall_score).slice(0, 5);
  const posEvalIds = new Set(positiveSignals.map((f) => f.evaluation_id).filter(Boolean));
  const hitsInTop5 = top5.filter(
    (e) => posEvalIds.has(e.id) || e.recommendation_band === 'strong_apply'
  ).length;

  return {
    totalEvaluations: evaluations.length,
    totalFeedbackSignals: feedback.length,
    applyConversionRatePct:
      evaluations.length > 0
        ? Number(((positiveSignals.length / evaluations.length) * 100).toFixed(1))
        : 0,
    avgScoreOfAppliedRoles: avgPos,
    avgScoreOfDismissedRoles: avgNeg,
    scoreSeparationLift: Number((avgPos - avgNeg).toFixed(1)),
    precisionAt5Pct: top5.length > 0 ? Math.round((hitsInTop5 / top5.length) * 100) : 0,
  };
}
