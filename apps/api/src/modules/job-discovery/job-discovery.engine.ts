import type {
  BooleanAstNode,
  DiscoverySearchBody,
  EvaluatedJobMatch,
  ExperienceLevel,
  JobRecordRow,
  RecommendationTier,
  TriageDecisionType,
  WorkMode,
} from './job-discovery.types.js';

interface TokenItem {
  kind: 'LPAREN' | 'RPAREN' | 'AND' | 'OR' | 'NOT' | 'PHRASE' | 'FIELD' | 'TERM';
  value?: string;
  field?: string;
}

interface HubProfile {
  key: string;
  label: string;
  colaIndex: number;
  keywords: readonly string[];
}

const HUB_PROFILES: readonly HubProfile[] = [
  {
    key: 'sf_bay',
    label: 'San Francisco Bay Area',
    colaIndex: 1.48,
    keywords: ['san francisco', 'sf', 'bay area', 'palo alto', 'mountain view', 'san jose'],
  },
  {
    key: 'nyc',
    label: 'New York Metro',
    colaIndex: 1.44,
    keywords: ['new york', 'nyc', 'manhattan', 'brooklyn'],
  },
  {
    key: 'seattle',
    label: 'Seattle Metro',
    colaIndex: 1.28,
    keywords: ['seattle', 'bellevue', 'redmond'],
  },
  {
    key: 'boston',
    label: 'Boston Metro',
    colaIndex: 1.31,
    keywords: ['boston', 'cambridge'],
  },
  {
    key: 'austin',
    label: 'Austin',
    colaIndex: 1.06,
    keywords: ['austin'],
  },
  {
    key: 'denver',
    label: 'Denver / Boulder',
    colaIndex: 1.11,
    keywords: ['denver', 'boulder'],
  },
  {
    key: 'london',
    label: 'London',
    colaIndex: 1.29,
    keywords: ['london'],
  },
  {
    key: 'toronto',
    label: 'Toronto',
    colaIndex: 1.12,
    keywords: ['toronto'],
  },
  {
    key: 'berlin',
    label: 'Berlin',
    colaIndex: 0.98,
    keywords: ['berlin'],
  },
  {
    key: 'bengaluru',
    label: 'Bengaluru',
    colaIndex: 0.44,
    keywords: ['bengaluru', 'bangalore', 'hyderabad'],
  },
  {
    key: 'remote_baseline',
    label: 'Remote Baseline',
    colaIndex: 1.0,
    keywords: ['remote', 'anywhere'],
  },
];

const SENIORITY_RANK: Record<ExperienceLevel, number> = {
  intern: 0,
  entry: 1,
  associate: 2,
  mid: 3,
  senior: 4,
  staff: 5,
  principal: 6,
  executive: 7,
};

const SKILL_ALIASES: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  node: 'node.js',
  nodejs: 'node.js',
  postgres: 'postgresql',
  pg: 'postgresql',
  k8s: 'kubernetes',
  py: 'python',
  reactjs: 'react',
  tf: 'terraform',
  gcp: 'google cloud',
};

export function safeParseStringArray(rawJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

export function normalizeSkillName(skill: string): string {
  const cleaned = skill.trim().toLowerCase();
  return SKILL_ALIASES[cleaned] ?? cleaned;
}

export function tokenizeBooleanQuery(rawQuery: string): TokenItem[] {
  const tokens: TokenItem[] = [];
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
      tokens.push({ kind: 'LPAREN' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'RPAREN' });
      i += 1;
      continue;
    }
    if (ch === '"') {
      let end = i + 1;
      while (end < input.length && input[end] !== '"') {
        end += 1;
      }
      const phrase = input.slice(i + 1, end).trim().toLowerCase();
      if (phrase.length > 0) {
        tokens.push({ kind: 'PHRASE', value: phrase });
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
      tokens.push({ kind: 'AND' });
    } else if (upper === 'OR') {
      tokens.push({ kind: 'OR' });
    } else if (upper === 'NOT' || word === '-') {
      tokens.push({ kind: 'NOT' });
    } else if (word.startsWith('-') && word.length > 1) {
      tokens.push({ kind: 'NOT' });
      tokens.push({ kind: 'TERM', value: word.slice(1).toLowerCase() });
    } else if (word.includes(':') && !word.startsWith(':')) {
      const idx = word.indexOf(':');
      const field = word.slice(0, idx).toLowerCase();
      const val = word.slice(idx + 1).replace(/^"|"$/g, '').toLowerCase();
      if (field && val) {
        tokens.push({ kind: 'FIELD', field, value: val });
      } else {
        tokens.push({ kind: 'TERM', value: word.toLowerCase() });
      }
    } else {
      tokens.push({ kind: 'TERM', value: word.toLowerCase() });
    }

    i = end;
  }

  return tokens;
}

export function compileBooleanAst(rawQuery: string): BooleanAstNode {
  const tokens = tokenizeBooleanQuery(rawQuery);
  if (tokens.length === 0) {
    return { op: 'AND', children: [] };
  }

  let cursor = 0;

  function peek(): TokenItem | undefined {
    return tokens[cursor];
  }

  function consume(): TokenItem | undefined {
    const item = tokens[cursor];
    cursor += 1;
    return item;
  }

  function parseOr(): BooleanAstNode {
    const first = parseAnd();
    const branches: BooleanAstNode[] = [first];
    while (peek()?.kind === 'OR') {
      consume();
      branches.push(parseAnd());
    }
    return branches.length === 1 ? first : { op: 'OR', children: branches };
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
    return factors.length === 1 ? first : { op: 'AND', children: factors };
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
    if (!tok) return { op: 'TERM', value: '' };
    if (tok.kind === 'LPAREN') {
      consume();
      const inner = parseOr();
      if (peek()?.kind === 'RPAREN') {
        consume();
      }
      return inner;
    }
    consume();
    if (tok.kind === 'PHRASE') return { op: 'PHRASE', value: tok.value ?? '' };
    if (tok.kind === 'FIELD') return { op: 'FIELD', field: tok.field ?? 'any', value: tok.value ?? '' };
    return { op: 'TERM', value: tok.value ?? '' };
  }

  return parseOr();
}

export function evaluateBooleanAstAgainstJob(
  ast: BooleanAstNode,
  job: JobRecordRow,
  skills: readonly string[]
): boolean {
  const titleLower = job.title.toLowerCase();
  const companyLower = job.company_name.toLowerCase();
  const locationLower = job.location.toLowerCase();
  const skillsJoined = skills.map((s) => s.toLowerCase()).join(' ');
  const fullCorpus = `${titleLower} ${companyLower} ${locationLower} ${job.work_mode} ${job.experience_level} ${skillsJoined} ${job.description.toLowerCase()}`;

  function evalNode(node: BooleanAstNode): boolean {
    switch (node.op) {
      case 'AND': {
        const children = node.children ?? [];
        if (children.length === 0) return true;
        return children.every((child) => evalNode(child));
      }
      case 'OR': {
        const children = node.children ?? [];
        if (children.length === 0) return true;
        return children.some((child) => evalNode(child));
      }
      case 'NOT': {
        const first = node.children?.[0];
        return first ? !evalNode(first) : true;
      }
      case 'PHRASE': {
        const v = (node.value ?? '').trim();
        return v.length === 0 ? true : fullCorpus.includes(v);
      }
      case 'FIELD': {
        const field = (node.field ?? '').toLowerCase();
        const val = (node.value ?? '').toLowerCase();
        if (!val) return true;
        if (field === 'title' || field === 'role') return titleLower.includes(val);
        if (field === 'company' || field === 'org') return companyLower.includes(val);
        if (field === 'location' || field === 'loc') return locationLower.includes(val);
        if (field === 'mode' || field === 'work_mode') return job.work_mode === val;
        if (field === 'level' || field === 'seniority') return job.experience_level === val;
        if (field === 'skill') return skillsJoined.includes(val);
        return fullCorpus.includes(val);
      }
      case 'TERM': {
        const v = (node.value ?? '').trim();
        return v.length === 0 ? true : fullCorpus.includes(v);
      }
    }
  }

  return evalNode(ast);
}

export function resolveHubProfile(locationText: string, workMode: WorkMode): HubProfile {
  const lower = locationText.toLowerCase();
  if (workMode === 'remote' && !lower.includes('san francisco') && !lower.includes('new york')) {
    const remote = HUB_PROFILES.find((h) => h.key === 'remote_baseline');
    if (remote) return remote;
  }

  for (const hub of HUB_PROFILES) {
    if (hub.keywords.some((kw) => lower.includes(kw))) {
      return hub;
    }
  }

  return (
    HUB_PROFILES[HUB_PROFILES.length - 1] ?? {
      key: 'remote_baseline',
      label: 'Remote Baseline',
      colaIndex: 1.0,
      keywords: ['remote'],
    }
  );
}

export function computeFreshnessScore(publishedAt: string | null, referenceIso: string): number {
  if (!publishedAt) return 55;
  const pubMs = Date.parse(publishedAt);
  const refMs = Date.parse(referenceIso);
  if (!Number.isFinite(pubMs) || !Number.isFinite(refMs)) return 55;
  const ageDays = Math.max(0, (refMs - pubMs) / 86_400_000);
  if (ageDays <= 2) return 100;
  if (ageDays <= 7) return 90;
  if (ageDays <= 14) return 78;
  if (ageDays <= 30) return 60;
  if (ageDays <= 60) return 38;
  return 20;
}

export function computeSeniorityScore(
  jobLevel: ExperienceLevel,
  targetLevel?: ExperienceLevel
): number {
  if (!targetLevel) return 80;
  const diff = Math.abs(SENIORITY_RANK[jobLevel] - SENIORITY_RANK[targetLevel]);
  if (diff === 0) return 100;
  if (diff === 1) return 76;
  if (diff === 2) return 48;
  return 22;
}

export function computeLocationScore(
  jobLocation: string,
  jobWorkMode: WorkMode,
  preferredLocations: readonly string[],
  preferredWorkModes: readonly WorkMode[]
): number {
  let modeScore = 80;
  if (preferredWorkModes.length > 0) {
    modeScore = preferredWorkModes.includes(jobWorkMode) ? 100 : jobWorkMode === 'hybrid' ? 58 : 30;
  }

  let locScore = 82;
  if (preferredLocations.length > 0) {
    const lowerLoc = jobLocation.toLowerCase();
    const exactMatch = preferredLocations.some((pref) => lowerLoc.includes(pref.toLowerCase()));
    if (exactMatch) {
      locScore = 100;
    } else if (jobWorkMode === 'remote') {
      locScore = 88;
    } else {
      locScore = 36;
    }
  }

  return Math.round(modeScore * 0.55 + locScore * 0.45);
}

export function computeCompensationScore(
  annualMin: number | null,
  annualMax: number | null,
  colaIndex: number,
  targetMinAnnualUsd?: number
): number {
  const effectiveMax = annualMax ?? annualMin;
  if (effectiveMax === null) return 60;
  const colaAdjustedMax = effectiveMax / (colaIndex > 0 ? colaIndex : 1);

  if (!targetMinAnnualUsd || targetMinAnnualUsd <= 0) {
    if (colaAdjustedMax >= 180000) return 96;
    if (colaAdjustedMax >= 140000) return 85;
    if (colaAdjustedMax >= 100000) return 72;
    return 56;
  }

  const ratio = colaAdjustedMax / targetMinAnnualUsd;
  if (ratio >= 1.25) return 100;
  if (ratio >= 1.05) return 90;
  if (ratio >= 0.95) return 78;
  if (ratio >= 0.8) return 55;
  return 28;
}

export function computeSkillScore(
  jobSkills: readonly string[],
  candidateSkills: readonly string[],
  jobTextCorpus: string
): {
  skillScore: number;
  matchedSkills: string[];
  missingSkills: string[];
} {
  const normalizedJobSkills = Array.from(
    new Set(jobSkills.map((s) => normalizeSkillName(s)).filter((s) => s.length > 0))
  );
  const normalizedCandidateSet = new Set(
    candidateSkills.map((s) => normalizeSkillName(s)).filter((s) => s.length > 0)
  );

  if (normalizedJobSkills.length === 0) {
    if (normalizedCandidateSet.size === 0) {
      return { skillScore: 72, matchedSkills: [], missingSkills: [] };
    }
    const corpusLower = jobTextCorpus.toLowerCase();
    const corpusHits: string[] = [];
    for (const cSkill of normalizedCandidateSet) {
      if (corpusLower.includes(cSkill)) {
        corpusHits.push(cSkill);
      }
    }
    const coverage = Math.min(1, corpusHits.length / Math.max(3, Math.min(8, normalizedCandidateSet.size)));
    return {
      skillScore: Math.round(45 + coverage * 50),
      matchedSkills: corpusHits,
      missingSkills: [],
    };
  }

  if (normalizedCandidateSet.size === 0) {
    return {
      skillScore: 68,
      matchedSkills: [],
      missingSkills: normalizedJobSkills,
    };
  }

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const jSkill of normalizedJobSkills) {
    if (normalizedCandidateSet.has(jSkill)) {
      matchedSkills.push(jSkill);
    } else {
      missingSkills.push(jSkill);
    }
  }

  const ratio = matchedSkills.length / normalizedJobSkills.length;
  const skillScore = Math.round(25 + ratio * 75);
  return { skillScore, matchedSkills, missingSkills };
}

export function classifyTier(overallScore: number): RecommendationTier {
  if (overallScore >= 85) return 'top_pick';
  if (overallScore >= 70) return 'strong_fit';
  if (overallScore >= 52) return 'stretch';
  if (overallScore >= 35) return 'monitor';
  return 'skip';
}

export class JobDiscoveryEngine {
  evaluateJob(
    job: JobRecordRow,
    params: DiscoverySearchBody,
    triageDecision: TriageDecisionType | null,
    referenceIso: string
  ): EvaluatedJobMatch {
    const jobSkills = safeParseStringArray(job.skills_json);
    const hub = resolveHubProfile(job.location, job.work_mode);
    const corpus = `${job.title} ${job.company_name} ${job.description} ${jobSkills.join(' ')}`;

    const skillEval = computeSkillScore(jobSkills, params.candidateSkills, corpus);
    const compScore = computeCompensationScore(
      job.normalized_annual_min,
      job.normalized_annual_max,
      hub.colaIndex,
      params.targetMinAnnualUsd
    );
    const locScore = computeLocationScore(
      job.location,
      job.work_mode,
      params.preferredLocations,
      params.preferredWorkModes
    );
    const senScore = computeSeniorityScore(job.experience_level, params.targetExperienceLevel);
    const freshScore = computeFreshnessScore(job.published_at, referenceIso);

    const overall = Math.round(
      (skillEval.skillScore * 0.4 +
        compScore * 0.22 +
        locScore * 0.16 +
        senScore * 0.12 +
        freshScore * 0.1) *
        10
    ) / 10;

    const recommendationTier = classifyTier(overall);
    const colaAdjustedMin =
      job.normalized_annual_min !== null ? Math.round(job.normalized_annual_min / hub.colaIndex) : null;
    const colaAdjustedMax =
      job.normalized_annual_max !== null ? Math.round(job.normalized_annual_max / hub.colaIndex) : null;

    const reasons: string[] = [];
    if (skillEval.matchedSkills.length > 0) {
      reasons.push(`${skillEval.matchedSkills.length} skill match(es)`);
    }
    if (skillEval.missingSkills.length > 0) {
      reasons.push(`gaps: ${skillEval.missingSkills.slice(0, 3).join(', ')}`);
    }
    if (colaAdjustedMax !== null) {
      reasons.push(`COLA-adj max $${colaAdjustedMax.toLocaleString('en-US')} (${hub.label})`);
    }
    reasons.push(`${job.work_mode} / ${job.experience_level}`);

    return {
      job: {
        id: job.id,
        companyName: job.company_name,
        title: job.title,
        department: job.department,
        location: job.location,
        workMode: job.work_mode,
        employmentType: job.employment_type,
        experienceLevel: job.experience_level,
        normalizedAnnualMin: job.normalized_annual_min,
        normalizedAnnualMax: job.normalized_annual_max,
        salaryCurrency: job.salary_currency,
        skills: jobSkills,
        applyUrl: job.apply_url,
        source: job.source,
        publishedAt: job.published_at,
      },
      scores: {
        overall,
        skill: skillEval.skillScore,
        compensation: compScore,
        location: locScore,
        seniority: senScore,
        freshness: freshScore,
      },
      matchedSkills: skillEval.matchedSkills,
      missingSkills: skillEval.missingSkills,
      colaHubLabel: hub.label,
      colaAdjustedMin,
      colaAdjustedMax,
      recommendationTier,
      triageDecision,
      explanationSummary: reasons.join(' · '),
    };
  }

  rankAndFilterJobs(
    jobs: readonly JobRecordRow[],
    params: DiscoverySearchBody,
    triageByJobId: ReadonlyMap<string, TriageDecisionType>,
    referenceIso: string
  ): EvaluatedJobMatch[] {
    const ast = compileBooleanAst(params.booleanQuery);
    const excludedSet = new Set(params.excludedCompanies.map((c) => c.trim().toLowerCase()));
    const refMs = Date.parse(referenceIso);
    const evaluated: EvaluatedJobMatch[] = [];

    for (const job of jobs) {
      if (job.status !== 'open') continue;
      if (excludedSet.has(job.company_name.trim().toLowerCase())) continue;

      const triage = triageByJobId.get(job.id) ?? null;
      if (!params.includeDismissed && triage === 'dismissed') continue;

      if (params.maxAgeDays && job.published_at) {
        const pubMs = Date.parse(job.published_at);
        if (Number.isFinite(pubMs) && (refMs - pubMs) / 86_400_000 > params.maxAgeDays) {
          continue;
        }
      }

      const skills = safeParseStringArray(job.skills_json);
      if (params.booleanQuery.trim().length > 0 && !evaluateBooleanAstAgainstJob(ast, job, skills)) {
        continue;
      }

      evaluated.push(this.evaluateJob(job, params, triage, referenceIso));
    }

    evaluated.sort((a, b) => {
      if (b.scores.overall !== a.scores.overall) {
        return b.scores.overall - a.scores.overall;
      }
      return (b.job.publishedAt ?? '').localeCompare(a.job.publishedAt ?? '');
    });

    return evaluated;
  }
}
