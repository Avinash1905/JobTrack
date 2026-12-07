import { z } from 'zod';

export const ALERT_FREQUENCIES = ['instant', 'hourly', 'daily', 'weekly', 'paused'] as const;
export type AlertFrequency = (typeof ALERT_FREQUENCIES)[number];

export const FEEDBACK_SIGNALS = [
  'thumbs_up',
  'thumbs_down',
  'applied',
  'wrong_level',
  'wrong_stack',
  'salary_too_low',
  'duplicate',
] as const;
export type AlertFeedbackSignal = (typeof FEEDBACK_SIGNALS)[number];

export type BooleanAstNode =
  | { type: 'term'; value: string; exact: boolean }
  | { type: 'not'; child: BooleanAstNode }
  | { type: 'and'; left: BooleanAstNode; right: BooleanAstNode }
  | { type: 'or'; left: BooleanAstNode; right: BooleanAstNode };

export const ROLE_SYNONYM_GROUPS: ReadonlyArray<readonly string[]> = [
  ['backend', 'server-side', 'distributed systems', 'api engineer', 'platform'],
  ['frontend', 'ui engineer', 'react', 'typescript', 'web engineer'],
  ['fullstack', 'full-stack', 'full stack', 'product engineer'],
  ['sre', 'site reliability', 'devops', 'infrastructure', 'kubernetes'],
  ['ml', 'machine learning', 'ai engineer', 'llm', 'applied scientist'],
  ['staff', 'principal', 'l6', 'l7', 'architect'],
];

export function tokenizeBooleanQuery(input: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push(ch);
      i += 1;
      continue;
    }
    if (ch === '"') {
      let end = i + 1;
      while (end < input.length && input[end] !== '"') end += 1;
      tokens.push(input.slice(i, end + 1));
      i = end + 1;
      continue;
    }
    let end = i;
    while (end < input.length && !/[\s()]/.test(input[end]!)) end += 1;
    tokens.push(input.slice(i, end));
    i = end;
  }
  return tokens;
}

export function parseBooleanQueryAst(query: string): BooleanAstNode {
  const tokens = tokenizeBooleanQuery(query.trim());
  if (tokens.length === 0) {
    return { type: 'term', value: '', exact: false };
  }
  let pos = 0;

  const peek = (): string | undefined => tokens[pos];
  const consume = (): string | undefined => {
    const tok = tokens[pos];
    pos += 1;
    return tok;
  };

  function parseOr(): BooleanAstNode {
    let node = parseAnd();
    while (peek()?.toUpperCase() === 'OR') {
      consume();
      const right = parseAnd();
      node = { type: 'or', left: node, right };
    }
    return node;
  }

  function parseAnd(): BooleanAstNode {
    let node = parseNot();
    while (peek() !== undefined) {
      const next = peek()!;
      if (next === ')' || next.toUpperCase() === 'OR') break;
      if (next.toUpperCase() === 'AND') consume();
      const right = parseNot();
      node = { type: 'and', left: node, right };
    }
    return node;
  }

  function parseNot(): BooleanAstNode {
    if (peek()?.toUpperCase() === 'NOT') {
      consume();
      return { type: 'not', child: parseNot() };
    }
    return parsePrimary();
  }

  function parsePrimary(): BooleanAstNode {
    const tok = peek();
    if (tok === '(') {
      consume();
      const inner = parseOr();
      if (peek() === ')') consume();
      return inner;
    }
    const raw = consume() ?? '';
    const exact = raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2;
    const cleaned = exact ? raw.slice(1, -1).toLowerCase() : raw.toLowerCase();
    return { type: 'term', value: cleaned, exact };
  }

  return parseOr();
}

export function evaluateBooleanAst(ast: BooleanAstNode, haystack: string): { matched: boolean; matchedTerms: string[] } {
  const lower = haystack.toLowerCase();
  const terms = new Set<string>();

  function evalNode(node: BooleanAstNode): boolean {
    switch (node.type) {
      case 'term': {
        if (!node.value) return true;
        const ok = node.exact
          ? lower.includes(node.value)
          : lower.includes(node.value) ||
            ROLE_SYNONYM_GROUPS.some(
              (grp) => grp.includes(node.value) && grp.some((syn) => lower.includes(syn))
            );
        if (ok) terms.add(node.value);
        return ok;
      }
      case 'not':
        return !evalNode(node.child);
      case 'and':
        return evalNode(node.left) && evalNode(node.right);
      case 'or':
        return evalNode(node.left) || evalNode(node.right);
    }
  }

  return { matched: evalNode(ast), matchedTerms: [...terms] };
}

export function computeShingleJaccard(textA: string, textB: string): number {
  const toSet = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
  const a = toSet(textA);
  const b = toSet(textB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const w of a) {
    if (b.has(w)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? Number((intersection / union).toFixed(3)) : 0;
}

export const createAlertRuleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  booleanQuery: z.string().trim().min(1).max(400),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  excludedKeywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  workModes: z.array(z.enum(['remote', 'hybrid', 'onsite'])).min(1).default(['remote', 'hybrid', 'onsite']),
  experienceLevels: z
    .array(z.enum(['intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive']))
    .min(1)
    .default(['mid', 'senior']),
  minSalaryAnnual: z.number().min(0).default(0),
  salaryCurrency: z.string().trim().min(3).max(8).default('USD'),
  locations: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  minMatchScore: z.number().int().min(0).max(100).default(65),
  frequency: z.enum(ALERT_FREQUENCIES).default('daily'),
  channels: z.array(z.enum(['in_app', 'email', 'slack', 'webhook'])).min(1).default(['in_app', 'email']),
  maxResultsPerBatch: z.number().int().min(1).max(100).default(15),
  dedupeWindowHours: z.number().int().min(1).max(720).default(72),
});

export const createWatchlistSchema = z.object({
  listType: z.enum(['company_boost', 'company_block', 'keyword_boost', 'keyword_block']),
  targetValue: z.string().trim().min(1).max(100),
  scoreDelta: z.number().int().min(-100).max(100).default(15),
  reason: z.string().max(240).default(''),
});

export const recordMatchFeedbackSchema = z.object({
  signal: z.enum(FEEDBACK_SIGNALS),
  notes: z.string().max(400).default(''),
});

export interface AlertNoiseBudgetPreset {
  key: 'high_signal' | 'balanced' | 'broad_discovery';
  label: string;
  minMatchScore: number;
  maxResultsPerBatch: number;
  dedupeWindowHours: number;
  recommendedFrequency: AlertFrequency;
  expectedWeeklyMatches: string;
}

export const ALERT_NOISE_BUDGET_PRESETS: readonly AlertNoiseBudgetPreset[] = [
  {
    key: 'high_signal',
    label: 'High-Signal Sniper (Low Noise)',
    minMatchScore: 80,
    maxResultsPerBatch: 8,
    dedupeWindowHours: 168,
    recommendedFrequency: 'instant',
    expectedWeeklyMatches: '4–10 postings/wk',
  },
  {
    key: 'balanced',
    label: 'Balanced Career Radar',
    minMatchScore: 65,
    maxResultsPerBatch: 15,
    dedupeWindowHours: 72,
    recommendedFrequency: 'daily',
    expectedWeeklyMatches: '15–30 postings/wk',
  },
  {
    key: 'broad_discovery',
    label: 'Broad Market Discovery',
    minMatchScore: 50,
    maxResultsPerBatch: 35,
    dedupeWindowHours: 48,
    recommendedFrequency: 'weekly',
    expectedWeeklyMatches: '35–70 postings/wk',
  },
];

export interface AstExplanation {
  prettyExpression: string;
  termCount: number;
  operatorCount: number;
  negationCount: number;
  maxDepth: number;
  specificityScore: number;
}

export function explainBooleanAst(ast: BooleanAstNode): AstExplanation {
  let termCount = 0;
  let operatorCount = 0;
  let negationCount = 0;

  function walk(node: BooleanAstNode, depth: number): { text: string; depth: number } {
    if (node.type === 'term') {
      termCount += 1;
      const text = node.exact ? `"${node.value}"` : node.value || '<empty>';
      return { text, depth };
    }
    if (node.type === 'not') {
      operatorCount += 1;
      negationCount += 1;
      const child = walk(node.child, depth + 1);
      return { text: `NOT ${child.text}`, depth: child.depth };
    }
    operatorCount += 1;
    const left = walk(node.left, depth + 1);
    const right = walk(node.right, depth + 1);
    const op = node.type.toUpperCase();
    return {
      text: `(${left.text} ${op} ${right.text})`,
      depth: Math.max(left.depth, right.depth),
    };
  }

  const walked = walk(ast, 1);
  const specificityScore = Math.min(100, termCount * 14 + negationCount * 12 + operatorCount * 6);
  return {
    prettyExpression: walked.text,
    termCount,
    operatorCount,
    negationCount,
    maxDepth: walked.depth,
    specificityScore,
  };
}

export function estimateDailyAlertVolume(params: {
  specificityScore: number;
  minMatchScore: number;
  frequency: AlertFrequency;
  requiredSkillCount: number;
  excludedKeywordCount: number;
}): {
  estimatedDailyMatches: number;
  estimatedWeeklyMatches: number;
  fatigueRisk: 'low' | 'moderate' | 'high';
} {
  if (params.frequency === 'paused') {
    return { estimatedDailyMatches: 0, estimatedWeeklyMatches: 0, fatigueRisk: 'low' };
  }
  const baseMarketFlow = 28;
  const selectivity =
    params.specificityScore * 0.14 +
    params.minMatchScore * 0.16 +
    params.requiredSkillCount * 1.4 +
    params.excludedKeywordCount * 1.1;
  const daily = Math.max(0.5, Number(Math.max(1, baseMarketFlow - selectivity * 0.75).toFixed(1)));
  const weekly = Math.round(daily * 7);
  const fatigueRisk = weekly > 45 ? 'high' : weekly > 22 ? 'moderate' : 'low';
  return { estimatedDailyMatches: daily, estimatedWeeklyMatches: weekly, fatigueRisk };
}

const FX_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  INR: 0.012,
  SGD: 0.74,
};

export function normalizeSalaryToAnnualUsd(amount: number, currency: string): number {
  const rate = FX_TO_USD[currency.toUpperCase()] ?? 1;
  return Math.round(amount * rate);
}
