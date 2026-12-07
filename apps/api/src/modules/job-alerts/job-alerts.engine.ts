import type {
  AlertFeedbackSignal,
  DryRunEvaluationReport,
  JobAlertRuleRow,
  JobAlertWatchlistRow,
  JobCandidateRecord,
  ScoredAlertMatch,
} from './job-alerts.types.js';

type AstNode =
  | { type: 'term'; value: string; exact: boolean }
  | { type: 'not'; child: AstNode }
  | { type: 'and'; left: AstNode; right: AstNode }
  | { type: 'or'; left: AstNode; right: AstNode };

const SYNONYM_CLUSTERS: ReadonlyArray<readonly string[]> = [
  ['backend', 'server', 'distributed', 'api', 'microservices'],
  ['frontend', 'ui', 'react', 'typescript', 'web'],
  ['fullstack', 'full-stack', 'full stack'],
  ['sre', 'devops', 'platform', 'kubernetes', 'infrastructure'],
  ['ml', 'machine learning', 'ai', 'llm'],
  ['staff', 'principal', 'architect', 'l6'],
];

function parseStringList(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

export function tokenizeQuery(query: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < query.length) {
    const ch = query[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      out.push(ch);
      i += 1;
      continue;
    }
    if (ch === '"') {
      let end = i + 1;
      while (end < query.length && query[end] !== '"') end += 1;
      out.push(query.slice(i, end + 1));
      i = end + 1;
      continue;
    }
    let end = i;
    while (end < query.length && !/[\s()]/.test(query[end]!)) end += 1;
    out.push(query.slice(i, end));
    i = end;
  }
  return out;
}

export function compileBooleanAst(query: string): AstNode {
  const tokens = tokenizeQuery(query.trim());
  if (tokens.length === 0) return { type: 'term', value: '', exact: false };
  let idx = 0;

  const peek = () => tokens[idx];
  const next = () => {
    const t = tokens[idx];
    idx += 1;
    return t;
  };

  function parseOr(): AstNode {
    let left = parseAnd();
    while (peek()?.toUpperCase() === 'OR') {
      next();
      left = { type: 'or', left, right: parseAnd() };
    }
    return left;
  }

  function parseAnd(): AstNode {
    let left = parseNot();
    while (peek() !== undefined) {
      const tok = peek()!;
      if (tok === ')' || tok.toUpperCase() === 'OR') break;
      if (tok.toUpperCase() === 'AND') next();
      left = { type: 'and', left, right: parseNot() };
    }
    return left;
  }

  function parseNot(): AstNode {
    if (peek()?.toUpperCase() === 'NOT') {
      next();
      return { type: 'not', child: parseNot() };
    }
    return parseAtom();
  }

  function parseAtom(): AstNode {
    if (peek() === '(') {
      next();
      const inner = parseOr();
      if (peek() === ')') next();
      return inner;
    }
    const raw = next() ?? '';
    const exact = raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2;
    const val = (exact ? raw.slice(1, -1) : raw).toLowerCase();
    return { type: 'term', value: val, exact };
  }

  return parseOr();
}

export function evaluateAstAgainstText(ast: AstNode, text: string): { matched: boolean; terms: string[] } {
  const lower = text.toLowerCase();
  const matchedTerms = new Set<string>();

  function evalNode(node: AstNode): boolean {
    if (node.type === 'term') {
      if (!node.value) return true;
      const ok = node.exact
        ? lower.includes(node.value)
        : lower.includes(node.value) ||
          SYNONYM_CLUSTERS.some((cl) => cl.includes(node.value) && cl.some((syn) => lower.includes(syn)));
      if (ok) matchedTerms.add(node.value);
      return ok;
    }
    if (node.type === 'not') return !evalNode(node.child);
    if (node.type === 'and') return evalNode(node.left) && evalNode(node.right);
    return evalNode(node.left) || evalNode(node.right);
  }

  return { matched: evalNode(ast), terms: [...matchedTerms] };
}

export function jaccardTitleSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2)
    );
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const w of setA) {
    if (setB.has(w)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

export function scoreCandidatesAgainstRule(params: {
  rule: JobAlertRuleRow;
  candidates: readonly JobCandidateRecord[];
  watchlists: readonly JobAlertWatchlistRow[];
  nowIsoStr: string;
}): DryRunEvaluationReport {
  const { rule, candidates, watchlists, nowIsoStr } = params;
  const ast = compileBooleanAst(rule.boolean_query);
  const requiredSkills = parseStringList(rule.required_skills_json).map((s) => s.toLowerCase());
  const excludedKeywords = parseStringList(rule.excluded_keywords_json).map((s) => s.toLowerCase());
  const allowedModes = new Set(parseStringList(rule.work_modes_json).map((m) => m.toLowerCase()));
  const allowedLevels = new Set(parseStringList(rule.experience_levels_json).map((l) => l.toLowerCase()));
  const targetLocations = parseStringList(rule.locations_json).map((l) => l.toLowerCase());

  const scored: ScoredAlertMatch[] = [];
  const seenSignatures: Array<{ company: string; title: string }> = [];
  let duplicatesSuppressed = 0;

  for (const job of candidates) {
    const combinedText = `${job.title} ${job.companyName} ${job.location} ${job.description} ${job.skills.join(' ')}`;
    const lowerText = combinedText.toLowerCase();

    let suppressedReason: string | null = null;
    for (const neg of excludedKeywords) {
      if (neg && lowerText.includes(neg)) {
        suppressedReason = `Excluded keyword "${neg}"`;
        break;
      }
    }

    for (const wl of watchlists) {
      if (wl.list_type === 'company_block' && job.companyName.toLowerCase().includes(wl.target_value.toLowerCase())) {
        suppressedReason = `Blocked company "${wl.target_value}"`;
        break;
      }
      if (wl.list_type === 'keyword_block' && lowerText.includes(wl.target_value.toLowerCase())) {
        suppressedReason = `Blocked keyword "${wl.target_value}"`;
        break;
      }
    }

    const astResult = evaluateAstAgainstText(ast, combinedText);
    if (!astResult.matched && !suppressedReason) {
      suppressedReason = 'Boolean query AST did not match';
    }

    const jobSkillsLower = new Set(job.skills.map((s) => s.toLowerCase()));
    let skillHits = 0;
    for (const reqSkill of requiredSkills) {
      if (jobSkillsLower.has(reqSkill) || lowerText.includes(reqSkill)) {
        skillHits += 1;
      }
    }
    const skillOverlapScore =
      requiredSkills.length > 0 ? Math.round((skillHits / requiredSkills.length) * 35) : 25;

    let salaryFitScore = 15;
    if (rule.min_salary_annual > 0) {
      if (job.normalizedAnnualMax === null) salaryFitScore = 8;
      else if (job.normalizedAnnualMax >= rule.min_salary_annual) salaryFitScore = 20;
      else if (job.normalizedAnnualMax >= rule.min_salary_annual * 0.85) salaryFitScore = 10;
      else salaryFitScore = 0;
    }

    const modeOk = allowedModes.size === 0 || allowedModes.has(job.workMode.toLowerCase());
    const levelOk = allowedLevels.size === 0 || allowedLevels.has(job.experienceLevel.toLowerCase());
    const locOk =
      targetLocations.length === 0 ||
      targetLocations.some((loc) => job.location.toLowerCase().includes(loc));
    const workModeFitScore = (modeOk ? 10 : 0) + (levelOk ? 8 : 0) + (locOk ? 7 : 0);

    let watchlistDelta = 0;
    for (const wl of watchlists) {
      if (wl.list_type === 'company_boost' && job.companyName.toLowerCase().includes(wl.target_value.toLowerCase())) {
        watchlistDelta += Math.abs(wl.score_delta);
      }
      if (wl.list_type === 'keyword_boost' && lowerText.includes(wl.target_value.toLowerCase())) {
        watchlistDelta += Math.abs(wl.score_delta);
      }
    }

    let recencyBonus = 5;
    if (job.publishedAt) {
      const ageHours = (Date.parse(nowIsoStr) - Date.parse(job.publishedAt)) / 3_600_000;
      if (!Number.isNaN(ageHours)) {
        recencyBonus = ageHours <= 24 ? 15 : ageHours <= 72 ? 10 : 4;
      }
    }

    const baseAstScore = astResult.matched ? 20 : 0;
    const rawScore = baseAstScore + skillOverlapScore + salaryFitScore + workModeFitScore + watchlistDelta + recencyBonus;
    const matchScore = suppressedReason ? 0 : Math.max(0, Math.min(100, Math.round(rawScore)));

    if (!suppressedReason && matchScore >= rule.min_match_score) {
      const isDup = seenSignatures.some(
        (sig) =>
          sig.company.toLowerCase() === job.companyName.toLowerCase() &&
          jaccardTitleSimilarity(sig.title, job.title) >= 0.8
      );
      if (isDup) {
        duplicatesSuppressed += 1;
        continue;
      }
      seenSignatures.push({ company: job.companyName, title: job.title });
      scored.push({
        job,
        matchScore,
        matchedTerms: astResult.terms,
        breakdown: {
          booleanMatch: astResult.matched,
          skillOverlapScore,
          salaryFitScore,
          workModeFitScore,
          watchlistDelta,
          recencyBonus,
        },
        suppressedReason: null,
      });
    }
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);
  const limited = scored.slice(0, rule.max_results_per_batch);

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    candidatesScanned: candidates.length,
    qualifiedCount: limited.length,
    duplicatesSuppressed,
    matches: limited,
  };
}

export function recalibratePrecisionFromFeedback(
  currentPrecision: number,
  signal: AlertFeedbackSignal
): number {
  const positive = signal === 'thumbs_up' || signal === 'applied';
  const delta = positive ? 0.04 : -0.06;
  return Number(Math.max(0.1, Math.min(0.99, currentPrecision + delta)).toFixed(3));
}

export function serializeAlertMatchesToRss(ruleName: string, matches: readonly ScoredAlertMatch[]): string {
  const items = matches
    .map(
      (m) => `  <item>
    <title>${escapeXml(`${m.job.title} at ${m.job.companyName} (${m.matchScore}% match)`)}</title>
    <guid>${escapeXml(m.job.fingerprint)}</guid>
    <description>${escapeXml(`${m.job.location} | ${m.job.workMode} | Terms: ${m.matchedTerms.join(', ')}`)}</description>
  </item>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${escapeXml(`JobTrack Alert: ${ruleName}`)}</title>
  <description>Ranked job alert matches</description>
${items}
</channel>
</rss>`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export interface RuleTelemetrySummary {
  ruleId: string;
  ruleName: string;
  totalMatches: number;
  engagedCount: number;
  dismissedCount: number;
  clickThroughRatePct: number;
  falsePositiveRatePct: number;
  avgMatchScore: number;
  topMatchedTerms: Array<{ term: string; count: number }>;
}

export function computeRuleTelemetrySummary(params: {
  rule: JobAlertRuleRow;
  matches: ReadonlyArray<{
    status: string;
    match_score: number;
    matched_terms_json: string;
  }>;
}): RuleTelemetrySummary {
  const { rule, matches } = params;
  const total = matches.length;
  let engaged = 0;
  let dismissed = 0;
  let scoreSum = 0;
  const termCounts = new Map<string, number>();

  for (const m of matches) {
    if (m.status === 'clicked' || m.status === 'saved' || m.status === 'applied') engaged += 1;
    if (m.status === 'dismissed') dismissed += 1;
    scoreSum += m.match_score;
    for (const term of parseStringList(m.matched_terms_json)) {
      termCounts.set(term, (termCounts.get(term) ?? 0) + 1);
    }
  }

  const topMatchedTerms = [...termCounts.entries()]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    totalMatches: total,
    engagedCount: engaged,
    dismissedCount: dismissed,
    clickThroughRatePct: total > 0 ? Number(((engaged / total) * 100).toFixed(1)) : 0,
    falsePositiveRatePct: total > 0 ? Number(((dismissed / total) * 100).toFixed(1)) : 0,
    avgMatchScore: total > 0 ? Number((scoreSum / total).toFixed(1)) : 0,
    topMatchedTerms,
  };
}

export function buildAlertDigestMarkdown(
  ruleName: string,
  matches: readonly ScoredAlertMatch[],
  generatedAtIso: string
): string {
  const lines: string[] = [
    `# Job Alert Digest: ${ruleName}`,
    `_Compiled at ${generatedAtIso} · ${matches.length} ranked matches_`,
    '',
  ];
  const highFit = matches.filter((m) => m.matchScore >= 80);
  const mediumFit = matches.filter((m) => m.matchScore < 80);

  if (highFit.length > 0) {
    lines.push('## High-Conviction Matches (80%+)');
    for (const m of highFit) {
      lines.push(
        `- **[${m.matchScore}%] ${m.job.title}** @ ${m.job.companyName} (${m.job.location} · ${m.job.workMode}) — Matched: ${m.matchedTerms.join(', ') || 'criteria'}`
      );
    }
    lines.push('');
  }
  if (mediumFit.length > 0) {
    lines.push('## Additional Matches');
    for (const m of mediumFit) {
      lines.push(`- [${m.matchScore}%] ${m.job.title} @ ${m.job.companyName} (${m.job.location})`);
    }
    lines.push('');
  }
  if (matches.length === 0) {
    lines.push('No postings cleared the configured score threshold for this window.');
  }
  return lines.join('\n');
}

export interface QueryRefinementSuggestion {
  kind: 'raise_min_score' | 'add_excluded_keyword' | 'tighten_salary_floor';
  summary: string;
  suggestedPatch: Record<string, unknown>;
}

export function suggestQueryRefinements(
  rule: JobAlertRuleRow,
  feedbackRows: ReadonlyArray<{ signal: string }>
): QueryRefinementSuggestion[] {
  const counts = new Map<string, number>();
  for (const fb of feedbackRows) {
    counts.set(fb.signal, (counts.get(fb.signal) ?? 0) + 1);
  }
  const suggestions: QueryRefinementSuggestion[] = [];
  if ((counts.get('wrong_level') ?? 0) >= 2) {
    suggestions.push({
      kind: 'add_excluded_keyword',
      summary: 'Multiple matches flagged as wrong seniority level. Exclude "intern" and "junior" from matching.',
      suggestedPatch: { excludeKeywords: ['intern', 'junior', 'entry-level'] },
    });
  }
  if ((counts.get('wrong_stack') ?? 0) >= 2) {
    suggestions.push({
      kind: 'raise_min_score',
      summary: `Raise minMatchScore from ${rule.min_match_score} to ${Math.min(90, rule.min_match_score + 8)} to filter weak skill overlap.`,
      suggestedPatch: { minMatchScore: Math.min(90, rule.min_match_score + 8) },
    });
  }
  if ((counts.get('salary_too_low') ?? 0) >= 2) {
    suggestions.push({
      kind: 'tighten_salary_floor',
      summary: `Increase minimum annual salary floor by 15% (${Math.round(Math.max(100000, rule.min_salary_annual) * 1.15)}).`,
      suggestedPatch: { minSalaryAnnual: Math.round(Math.max(100000, rule.min_salary_annual) * 1.15) },
    });
  }
  return suggestions;
}
