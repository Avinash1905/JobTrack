import { z } from 'zod';

export const SENIORITY_LEVELS = [
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
] as const;

export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number];

export const RECOMMENDATION_BANDS = [
  'strong_apply',
  'tailor_and_apply',
  'stretch_role',
  'low_fit',
] as const;

export type RecommendationBand = (typeof RECOMMENDATION_BANDS)[number];

export interface MatchingWeightVector {
  skills: number;
  text: number;
  salary: number;
  location: number;
  level: number;
}

export const MATCHING_WEIGHT_PRESETS: Record<string, MatchingWeightVector> = {
  balanced: { skills: 0.40, text: 0.25, salary: 0.15, location: 0.10, level: 0.10 },
  skills_first: { skills: 0.52, text: 0.23, salary: 0.10, location: 0.08, level: 0.07 },
  comp_optimized: { skills: 0.32, text: 0.18, salary: 0.30, location: 0.10, level: 0.10 },
  remote_priority: { skills: 0.35, text: 0.20, salary: 0.15, location: 0.22, level: 0.08 },
};

export const SKILL_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['typescript', 'ts'],
  ['javascript', 'js', 'ecmascript'],
  ['postgresql', 'postgres', 'psql'],
  ['kubernetes', 'k8s'],
  ['node.js', 'nodejs', 'node'],
  ['react', 'reactjs', 'react.js'],
  ['amazon web services', 'aws'],
  ['google cloud', 'gcp'],
  ['machine learning', 'ml'],
  ['continuous integration', 'ci/cd', 'cicd'],
];

export const SENIORITY_RANK_MAP: Record<SeniorityLevel, number> = {
  intern: 0,
  entry: 1,
  associate: 2,
  mid: 3,
  senior: 4,
  staff: 5,
  principal: 6,
  executive: 7,
};

export const MatchEvaluationSchema = z.object({
  id: z.string(),
  companyName: z.string(),
  jobTitle: z.string(),
  overallScore: z.number().min(0).max(100),
  skillScore: z.number().min(0).max(100),
  lexicalBm25Score: z.number().min(0).max(100),
  salaryFitScore: z.number().min(0).max(100),
  locationFitScore: z.number().min(0).max(100),
  seniorityFitScore: z.number().min(0).max(100),
  matchedSkills: z.array(z.string()),
  missingMustHave: z.array(z.string()),
  recommendationBand: z.enum(RECOMMENDATION_BANDS),
});

export type MatchEvaluationDto = z.infer<typeof MatchEvaluationSchema>;

export function canonicalizeSkillToken(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  for (const group of SKILL_SYNONYM_GROUPS) {
    if (group.includes(cleaned)) {
      return group[0] ?? cleaned;
    }
  }
  return cleaned;
}

export function normalizeWeightVector(weights: MatchingWeightVector): MatchingWeightVector {
  const sum = weights.skills + weights.text + weights.salary + weights.location + weights.level;
  if (sum <= 0) {
    return MATCHING_WEIGHT_PRESETS.balanced!;
  }
  return {
    skills: Number((weights.skills / sum).toFixed(4)),
    text: Number((weights.text / sum).toFixed(4)),
    salary: Number((weights.salary / sum).toFixed(4)),
    location: Number((weights.location / sum).toFixed(4)),
    level: Number((weights.level / sum).toFixed(4)),
  };
}

export function classifyRecommendationBand(
  overallScore: number,
  missingMustHaveCount: number
): RecommendationBand {
  if (overallScore >= 78 && missingMustHaveCount <= 1) return 'strong_apply';
  if (overallScore >= 62 && missingMustHaveCount <= 3) return 'tailor_and_apply';
  if (overallScore >= 46) return 'stretch_role';
  return 'low_fit';
}

export function computeSeniorityAlignmentScore(
  candidateLevel: SeniorityLevel,
  jobLevel: SeniorityLevel
): number {
  const diff = Math.abs(SENIORITY_RANK_MAP[candidateLevel] - SENIORITY_RANK_MAP[jobLevel]);
  if (diff === 0) return 100;
  if (diff === 1) return 82;
  if (diff === 2) return 56;
  return Math.max(20, 100 - diff * 22);
}

export function computeSalaryAlignmentScore(
  candidateMinSalary: number,
  jobSalaryMin: number | null,
  jobSalaryMax: number | null
): number {
  if (jobSalaryMax === null && jobSalaryMin === null) return 70;
  const effectiveMax = jobSalaryMax ?? jobSalaryMin ?? candidateMinSalary;
  const effectiveMin = jobSalaryMin ?? effectiveMax * 0.82;

  if (effectiveMin >= candidateMinSalary) return 100;
  if (effectiveMax >= candidateMinSalary) {
    const ratio = (effectiveMax - candidateMinSalary) / Math.max(1, effectiveMax - effectiveMin);
    return Number((72 + Math.min(1, ratio) * 28).toFixed(1));
  }
  const shortfallPct = (candidateMinSalary - effectiveMax) / Math.max(1, candidateMinSalary);
  return Number(Math.max(10, 70 - shortfallPct * 120).toFixed(1));
}

export const METRO_COLA_MULTIPLIERS: Record<string, number> = {
  'San Francisco, CA': 1.32,
  'New York, NY': 1.29,
  'Seattle, WA': 1.18,
  'Boston, MA': 1.16,
  'Austin, TX': 1.00,
  'Denver, CO': 1.02,
  'Chicago, IL': 1.03,
  'Remote (US)': 1.00,
  'London, UK': 1.15,
  'Toronto, Canada': 0.94,
};

export const DOMAIN_KEYWORD_CLUSTERS: Record<string, readonly string[]> = {
  distributed_systems: ['consensus', 'raft', 'kafka', 'sharding', 'idempotency', 'grpc', 'replication', 'latency'],
  ai_engineering: ['embeddings', 'rag', 'bm25', 'evaluation', 'pytorch', 'transformers', 'inference', 'prompt'],
  frontend_platform: ['react', 'typescript', 'accessibility', 'design systems', 'core web vitals', 'bundling', 'graphql'],
  cloud_infrastructure: ['kubernetes', 'terraform', 'aws', 'observability', 'prometheus', 'docker', 'ci/cd', 'ebpf'],
};

export function computeColaAdjustedSalary(
  nominalSalaryUsd: number,
  location: string
): number {
  const factor = METRO_COLA_MULTIPLIERS[location] ?? 1.0;
  return Math.round(nominalSalaryUsd / factor);
}

export function computeRankingNdcgAtK(
  orderedRelevances: readonly number[],
  k = 5
): number {
  const slice = orderedRelevances.slice(0, k);
  if (slice.length === 0) return 0;
  const dcg = slice.reduce((sum, rel, idx) => sum + (Math.pow(2, rel) - 1) / Math.log2(idx + 2), 0);
  const ideal = [...slice].sort((a, b) => b - a);
  const idcg = ideal.reduce((sum, rel, idx) => sum + (Math.pow(2, rel) - 1) / Math.log2(idx + 2), 0);
  if (idcg === 0) return 0;
  return Number((dcg / idcg).toFixed(4));
}

export function detectDominantDomainCluster(text: string): {
  domain: string;
  matchedTerms: string[];
  coveragePct: number;
} {
  const lower = text.toLowerCase();
  let bestDomain = 'general_engineering';
  let bestMatches: string[] = [];
  let bestPct = 0;

  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORD_CLUSTERS)) {
    const matches = keywords.filter((kw) => lower.includes(kw));
    const pct = Math.round((matches.length / keywords.length) * 100);
    if (matches.length > bestMatches.length) {
      bestDomain = domain;
      bestMatches = matches;
      bestPct = pct;
    }
  }

  return {
    domain: bestDomain,
    matchedTerms: bestMatches,
    coveragePct: bestPct,
  };
}
