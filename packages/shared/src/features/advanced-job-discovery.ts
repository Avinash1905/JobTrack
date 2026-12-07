import { z } from 'zod';

export const DiscoveryWorkModeSchema = z.enum(['remote', 'hybrid', 'onsite']);
export type DiscoveryWorkMode = z.infer<typeof DiscoveryWorkModeSchema>;

export const DiscoveryExperienceLevelSchema = z.enum([
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
]);
export type DiscoveryExperienceLevel = z.infer<typeof DiscoveryExperienceLevelSchema>;

export const DiscoveryFeedSourceSchema = z.enum([
  'greenhouse',
  'lever',
  'ashby',
  'workday',
  'rss',
  'custom_json',
  'curated_board',
]);
export type DiscoveryFeedSource = z.infer<typeof DiscoveryFeedSourceSchema>;

export const RecommendationTierSchema = z.enum([
  'top_pick',
  'strong_fit',
  'stretch',
  'monitor',
  'skip',
]);
export type RecommendationTier = z.infer<typeof RecommendationTierSchema>;

export const TriageDecisionSchema = z.enum([
  'shortlisted',
  'deep_dive',
  'applied',
  'snoozed',
  'dismissed',
]);
export type TriageDecision = z.infer<typeof TriageDecisionSchema>;

export const DismissReasonSchema = z.enum([
  'low_comp',
  'location_mismatch',
  'stack_mismatch',
  'overqualified',
  'underqualified',
  'company_culture',
  'duplicate',
  'expired',
  'other',
]);
export type DismissReason = z.infer<typeof DismissReasonSchema>;

export const AlertCadenceSchema = z.enum(['realtime', 'daily', 'weekly', 'muted']);
export type AlertCadence = z.infer<typeof AlertCadenceSchema>;

export const BooleanOperatorSchema = z.enum(['AND', 'OR', 'NOT', 'TERM', 'PHRASE', 'FIELD']);
export type BooleanOperator = z.infer<typeof BooleanOperatorSchema>;

export interface BooleanAstNode {
  op: BooleanOperator;
  value?: string;
  field?: string;
  children?: BooleanAstNode[];
}

export interface ColaLocationBenchmark {
  hubKey: string;
  cityLabel: string;
  country: string;
  currency: string;
  colaIndex: number;
  effectiveTaxRate: number;
  remotePremiumMultiplier: number;
  tier: 'tier_1_global' | 'tier_2_tech' | 'emerging_hub' | 'remote_baseline';
}

export const COLA_LOCATION_BENCHMARKS: readonly ColaLocationBenchmark[] = [
  {
    hubKey: 'sf_bay',
    cityLabel: 'San Francisco Bay Area, CA',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.48,
    effectiveTaxRate: 0.34,
    remotePremiumMultiplier: 1.0,
    tier: 'tier_1_global',
  },
  {
    hubKey: 'nyc',
    cityLabel: 'New York City, NY',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.44,
    effectiveTaxRate: 0.35,
    remotePremiumMultiplier: 1.0,
    tier: 'tier_1_global',
  },
  {
    hubKey: 'seattle',
    cityLabel: 'Seattle, WA',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.28,
    effectiveTaxRate: 0.25,
    remotePremiumMultiplier: 1.0,
    tier: 'tier_1_global',
  },
  {
    hubKey: 'austin',
    cityLabel: 'Austin, TX',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.06,
    effectiveTaxRate: 0.23,
    remotePremiumMultiplier: 0.96,
    tier: 'tier_2_tech',
  },
  {
    hubKey: 'boston',
    cityLabel: 'Boston, MA',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.31,
    effectiveTaxRate: 0.29,
    remotePremiumMultiplier: 0.98,
    tier: 'tier_1_global',
  },
  {
    hubKey: 'denver',
    cityLabel: 'Denver, CO',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.11,
    effectiveTaxRate: 0.27,
    remotePremiumMultiplier: 0.95,
    tier: 'tier_2_tech',
  },
  {
    hubKey: 'london',
    cityLabel: 'London, UK',
    country: 'GB',
    currency: 'USD',
    colaIndex: 1.29,
    effectiveTaxRate: 0.36,
    remotePremiumMultiplier: 0.92,
    tier: 'tier_1_global',
  },
  {
    hubKey: 'berlin',
    cityLabel: 'Berlin, DE',
    country: 'DE',
    currency: 'USD',
    colaIndex: 0.98,
    effectiveTaxRate: 0.38,
    remotePremiumMultiplier: 0.88,
    tier: 'tier_2_tech',
  },
  {
    hubKey: 'toronto',
    cityLabel: 'Toronto, CA',
    country: 'CA',
    currency: 'USD',
    colaIndex: 1.12,
    effectiveTaxRate: 0.31,
    remotePremiumMultiplier: 0.91,
    tier: 'tier_2_tech',
  },
  {
    hubKey: 'singapore',
    cityLabel: 'Singapore, SG',
    country: 'SG',
    currency: 'USD',
    colaIndex: 1.34,
    effectiveTaxRate: 0.17,
    remotePremiumMultiplier: 0.95,
    tier: 'tier_1_global',
  },
  {
    hubKey: 'bengaluru',
    cityLabel: 'Bengaluru, IN',
    country: 'IN',
    currency: 'USD',
    colaIndex: 0.44,
    effectiveTaxRate: 0.26,
    remotePremiumMultiplier: 0.78,
    tier: 'emerging_hub',
  },
  {
    hubKey: 'remote_us',
    cityLabel: 'Remote (US National)',
    country: 'US',
    currency: 'USD',
    colaIndex: 1.0,
    effectiveTaxRate: 0.25,
    remotePremiumMultiplier: 0.94,
    tier: 'remote_baseline',
  },
];

export interface RoleSalaryBand {
  roleFamily: string;
  level: DiscoveryExperienceLevel;
  p25Usd: number;
  p50Usd: number;
  p75Usd: number;
  p90Usd: number;
  coreSkills: readonly string[];
}

export const ROLE_SALARY_BANDS: readonly RoleSalaryBand[] = [
  {
    roleFamily: 'backend_engineering',
    level: 'entry',
    p25Usd: 105000,
    p50Usd: 122000,
    p75Usd: 140000,
    p90Usd: 158000,
    coreSkills: ['typescript', 'python', 'sql', 'rest', 'docker'],
  },
  {
    roleFamily: 'backend_engineering',
    level: 'mid',
    p25Usd: 138000,
    p50Usd: 158000,
    p75Usd: 182000,
    p90Usd: 205000,
    coreSkills: ['typescript', 'go', 'postgresql', 'kafka', 'kubernetes', 'aws'],
  },
  {
    roleFamily: 'backend_engineering',
    level: 'senior',
    p25Usd: 175000,
    p50Usd: 198000,
    p75Usd: 228000,
    p90Usd: 262000,
    coreSkills: ['distributed systems', 'go', 'rust', 'postgresql', 'kubernetes', 'terraform'],
  },
  {
    roleFamily: 'backend_engineering',
    level: 'staff',
    p25Usd: 220000,
    p50Usd: 252000,
    p75Usd: 288000,
    p90Usd: 335000,
    coreSkills: ['system architecture', 'distributed systems', 'kafka', 'observability', 'aws'],
  },
  {
    roleFamily: 'frontend_engineering',
    level: 'mid',
    p25Usd: 130000,
    p50Usd: 150000,
    p75Usd: 174000,
    p90Usd: 195000,
    coreSkills: ['react', 'typescript', 'css', 'accessibility', 'testing'],
  },
  {
    roleFamily: 'frontend_engineering',
    level: 'senior',
    p25Usd: 165000,
    p50Usd: 188000,
    p75Usd: 215000,
    p90Usd: 245000,
    coreSkills: ['react', 'typescript', 'performance', 'design systems', 'vite', 'graphql'],
  },
  {
    roleFamily: 'fullstack_engineering',
    level: 'senior',
    p25Usd: 170000,
    p50Usd: 194000,
    p75Usd: 222000,
    p90Usd: 255000,
    coreSkills: ['typescript', 'react', 'node.js', 'postgresql', 'aws', 'docker'],
  },
  {
    roleFamily: 'ml_ai_engineering',
    level: 'senior',
    p25Usd: 195000,
    p50Usd: 228000,
    p75Usd: 265000,
    p90Usd: 310000,
    coreSkills: ['python', 'pytorch', 'llm', 'rag', 'cuda', 'mlops'],
  },
  {
    roleFamily: 'data_engineering',
    level: 'senior',
    p25Usd: 168000,
    p50Usd: 190000,
    p75Usd: 216000,
    p90Usd: 242000,
    coreSkills: ['sql', 'python', 'spark', 'dbt', 'airflow', 'snowflake'],
  },
  {
    roleFamily: 'platform_sre',
    level: 'senior',
    p25Usd: 176000,
    p50Usd: 202000,
    p75Usd: 230000,
    p90Usd: 260000,
    coreSkills: ['kubernetes', 'terraform', 'aws', 'prometheus', 'linux', 'go'],
  },
];

export const SENIORITY_ORDER: Record<DiscoveryExperienceLevel, number> = {
  intern: 0,
  entry: 1,
  associate: 2,
  mid: 3,
  senior: 4,
  staff: 5,
  principal: 6,
  executive: 7,
};

export interface DiscoveryWeights {
  skill: number;
  compensation: number;
  location: number;
  seniority: number;
  freshness: number;
}

export const DEFAULT_DISCOVERY_WEIGHTS: DiscoveryWeights = {
  skill: 0.4,
  compensation: 0.22,
  location: 0.16,
  seniority: 0.12,
  freshness: 0.1,
};

export const CreateSavedDiscoveryQuerySchema = z.object({
  name: z.string().trim().min(2).max(120),
  rawQuery: z.string().trim().min(1).max(600),
  targetLocations: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  workModes: z.array(DiscoveryWorkModeSchema).max(3).default([]),
  experienceLevels: z.array(DiscoveryExperienceLevelSchema).max(8).default([]),
  minAnnualUsd: z.number().min(0).max(2_000_000).nullable().optional(),
  maxAnnualUsd: z.number().min(0).max(3_000_000).nullable().optional(),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  excludedCompanies: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  alertCadence: AlertCadenceSchema.default('daily'),
  isPinned: z.boolean().default(false),
});
export type CreateSavedDiscoveryQueryInput = z.infer<typeof CreateSavedDiscoveryQuerySchema>;

export const CreateFeedSourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sourceType: DiscoveryFeedSourceSchema,
  feedUrl: z.string().trim().url().max(500),
  booleanQuery: z.string().trim().max(500).default(''),
  syncIntervalMinutes: z.number().int().min(15).max(10080).default(180),
});
export type CreateFeedSourceInput = z.infer<typeof CreateFeedSourceSchema>;

export const UpsertTriageSchema = z.object({
  jobId: z.string().trim().min(4).max(80),
  decision: TriageDecisionSchema,
  dismissReason: DismissReasonSchema.nullable().optional(),
  priorityRank: z.number().int().min(1).max(5).default(3),
  snoozeUntil: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  notes: z.string().trim().max(2000).default(''),
});
export type UpsertTriageInput = z.infer<typeof UpsertTriageSchema>;

export interface TokenizedQueryItem {
  kind: 'LPAREN' | 'RPAREN' | 'AND' | 'OR' | 'NOT' | 'PHRASE' | 'FIELD' | 'TERM';
  raw: string;
  field?: string;
  value?: string;
}

export function tokenizeBooleanSearchQuery(rawQuery: string): TokenizedQueryItem[] {
  const tokens: TokenizedQueryItem[] = [];
  const input = rawQuery.trim();
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (ch === undefined) break;

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'LPAREN', raw: '(' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ kind: 'RPAREN', raw: ')' });
      i += 1;
      continue;
    }

    if (ch === '"') {
      let end = i + 1;
      while (end < input.length && input[end] !== '"') {
        end += 1;
      }
      const phrase = input.slice(i + 1, end).trim();
      if (phrase.length > 0) {
        tokens.push({ kind: 'PHRASE', raw: `"${phrase}"`, value: phrase.toLowerCase() });
      }
      i = end < input.length ? end + 1 : end;
      continue;
    }

    let end = i;
    while (end < input.length) {
      const c = input[end];
      if (c === undefined || /\s|\(|\)/.test(c)) break;
      end += 1;
    }

    const word = input.slice(i, end);
    const upper = word.toUpperCase();

    if (upper === 'AND') {
      tokens.push({ kind: 'AND', raw: word });
    } else if (upper === 'OR') {
      tokens.push({ kind: 'OR', raw: word });
    } else if (upper === 'NOT' || word === '-') {
      tokens.push({ kind: 'NOT', raw: word });
    } else if (word.startsWith('-') && word.length > 1) {
      tokens.push({ kind: 'NOT', raw: '-' });
      tokens.push({ kind: 'TERM', raw: word.slice(1), value: word.slice(1).toLowerCase() });
    } else if (word.includes(':') && !word.startsWith(':')) {
      const colonIdx = word.indexOf(':');
      const field = word.slice(0, colonIdx).toLowerCase();
      const val = word.slice(colonIdx + 1).replace(/^"|"$/g, '').toLowerCase();
      if (field && val) {
        tokens.push({ kind: 'FIELD', raw: word, field, value: val });
      } else {
        tokens.push({ kind: 'TERM', raw: word, value: word.toLowerCase() });
      }
    } else {
      tokens.push({ kind: 'TERM', raw: word, value: word.toLowerCase() });
    }

    i = end;
  }

  return tokens;
}

export function parseBooleanSearchAst(rawQuery: string): BooleanAstNode {
  const tokens = tokenizeBooleanSearchQuery(rawQuery);
  if (tokens.length === 0) {
    return { op: 'AND', children: [] };
  }

  let cursor = 0;

  function peek(): TokenizedQueryItem | undefined {
    return tokens[cursor];
  }

  function consume(): TokenizedQueryItem | undefined {
    const item = tokens[cursor];
    cursor += 1;
    return item;
  }

  function parseOr(): BooleanAstNode {
    const left = parseAnd();
    const branches: BooleanAstNode[] = [left];
    while (peek()?.kind === 'OR') {
      consume();
      branches.push(parseAnd());
    }
    if (branches.length === 1) return left;
    return { op: 'OR', children: branches };
  }

  function parseAnd(): BooleanAstNode {
    const first = parseUnary();
    const factors: BooleanAstNode[] = [first];
    while (true) {
      const next = peek();
      if (!next || next.kind === 'RPAREN' || next.kind === 'OR') break;
      if (next.kind === 'AND') {
        consume();
      }
      factors.push(parseUnary());
    }
    if (factors.length === 1) return first;
    return { op: 'AND', children: factors };
  }

  function parseUnary(): BooleanAstNode {
    if (peek()?.kind === 'NOT') {
      consume();
      return { op: 'NOT', children: [parseUnary()] };
    }
    return parsePrimary();
  }

  function parsePrimary(): BooleanAstNode {
    const tok = peek();
    if (!tok) {
      return { op: 'TERM', value: '' };
    }
    if (tok.kind === 'LPAREN') {
      consume();
      const inner = parseOr();
      if (peek()?.kind === 'RPAREN') {
        consume();
      }
      return inner;
    }
    consume();
    if (tok.kind === 'PHRASE') {
      return { op: 'PHRASE', value: tok.value ?? '' };
    }
    if (tok.kind === 'FIELD') {
      return { op: 'FIELD', field: tok.field ?? 'any', value: tok.value ?? '' };
    }
    return { op: 'TERM', value: tok.value ?? '' };
  }

  return parseOr();
}

export function resolveColaBenchmark(locationText: string, workMode: DiscoveryWorkMode): ColaLocationBenchmark {
  const lower = locationText.toLowerCase();
  if (workMode === 'remote' && !lower.includes('sf') && !lower.includes('new york')) {
    const remoteUs = COLA_LOCATION_BENCHMARKS.find((b) => b.hubKey === 'remote_us');
    if (remoteUs) return remoteUs;
  }
  const keywordMap: ReadonlyArray<{ keywords: readonly string[]; hubKey: string }> = [
    { keywords: ['san francisco', 'sf', 'bay area', 'palo alto', 'mountain view', 'menlo park'], hubKey: 'sf_bay' },
    { keywords: ['new york', 'nyc', 'manhattan', 'brooklyn'], hubKey: 'nyc' },
    { keywords: ['seattle', 'bellevue', 'redmond'], hubKey: 'seattle' },
    { keywords: ['austin'], hubKey: 'austin' },
    { keywords: ['boston', 'cambridge'], hubKey: 'boston' },
    { keywords: ['denver', 'boulder'], hubKey: 'denver' },
    { keywords: ['london'], hubKey: 'london' },
    { keywords: ['berlin', 'munich'], hubKey: 'berlin' },
    { keywords: ['toronto', 'vancouver'], hubKey: 'toronto' },
    { keywords: ['singapore'], hubKey: 'singapore' },
    { keywords: ['bengaluru', 'bangalore', 'hyderabad', 'pune'], hubKey: 'bengaluru' },
  ];

  for (const entry of keywordMap) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      const found = COLA_LOCATION_BENCHMARKS.find((b) => b.hubKey === entry.hubKey);
      if (found) return found;
    }
  }

  return (
    COLA_LOCATION_BENCHMARKS[COLA_LOCATION_BENCHMARKS.length - 1] ?? {
      hubKey: 'remote_us',
      cityLabel: 'Remote (US National)',
      country: 'US',
      currency: 'USD',
      colaIndex: 1.0,
      effectiveTaxRate: 0.25,
      remotePremiumMultiplier: 0.94,
      tier: 'remote_baseline',
    }
  );
}

export function computeColaPurchasingPower(
  annualMinUsd: number | null,
  annualMaxUsd: number | null,
  locationText: string,
  workMode: DiscoveryWorkMode
): {
  benchmark: ColaLocationBenchmark;
  colaAdjustedMin: number | null;
  colaAdjustedMax: number | null;
  netAfterTaxMidpoint: number | null;
} {
  const benchmark = resolveColaBenchmark(locationText, workMode);
  const divisor = benchmark.colaIndex > 0 ? benchmark.colaIndex : 1.0;
  const colaAdjustedMin = annualMinUsd !== null ? Math.round(annualMinUsd / divisor) : null;
  const colaAdjustedMax = annualMaxUsd !== null ? Math.round(annualMaxUsd / divisor) : null;
  const nominalMid =
    annualMinUsd !== null && annualMaxUsd !== null
      ? (annualMinUsd + annualMaxUsd) / 2
      : (annualMaxUsd ?? annualMinUsd);
  const netAfterTaxMidpoint =
    nominalMid !== null ? Math.round(nominalMid * (1 - benchmark.effectiveTaxRate)) : null;

  return {
    benchmark,
    colaAdjustedMin,
    colaAdjustedMax,
    netAfterTaxMidpoint,
  };
}

export function classifyRecommendationTier(overallScore: number): RecommendationTier {
  if (overallScore >= 85) return 'top_pick';
  if (overallScore >= 70) return 'strong_fit';
  if (overallScore >= 52) return 'stretch';
  if (overallScore >= 35) return 'monitor';
  return 'skip';
}
