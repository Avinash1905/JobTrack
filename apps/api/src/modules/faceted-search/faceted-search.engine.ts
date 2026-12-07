import type {
  FacetBucketCount,
  FacetFilterInput,
  JobSearchCandidateRow,
  ParsedFieldDirective,
  ParsedSearchQuery,
  RankedSearchHit,
  SearchFacetDistribution,
  SearchRelaxationSuggestion,
  SearchSynonymRuleRow,
} from './faceted-search.types.js';

const BUILTIN_SYNONYM_MAP: Record<string, readonly string[]> = {
  typescript: ['ts', 'type script', 'ts-node'],
  javascript: ['js', 'ecmascript', 'es2023'],
  kubernetes: ['k8s', 'eks', 'gke', 'aks', 'kube'],
  postgresql: ['postgres', 'psql', 'pg'],
  react: ['reactjs', 'react.js'],
  nodejs: ['node', 'node.js'],
  backend: ['server', 'api', 'distributed systems', 'microservices'],
  frontend: ['ui', 'client', 'web'],
  ml: ['machine learning', 'ai', 'deep learning'],
  staff: ['l6', 'principal', 'architect'],
};

const STAFFING_AGENCY_INDICATORS = [
  'staffing',
  'recruiting',
  'talent solutions',
  'robert half',
  'teksystems',
  'randstad',
  'cybercoders',
  'apex systems',
  'insight global',
];

const VISA_POSITIVE_PATTERNS = [
  'visa sponsorship',
  'h1b',
  'sponsor work authorization',
  'sponsorship available',
  'will sponsor',
];

export function safeParseStringArray(rawJson: string | null | undefined): string[] {
  if (!rawJson) return [];
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0);
  } catch {
    return [];
  }
}

export function buildSynonymLookup(
  dbSynonyms: readonly SearchSynonymRuleRow[]
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();

  const addPair = (a: string, b: string) => {
    const la = a.toLowerCase().trim();
    const lb = b.toLowerCase().trim();
    if (!la || !lb) return;
    const setA = map.get(la) ?? new Set<string>([la]);
    setA.add(lb);
    map.set(la, setA);
  };

  for (const [canonical, syns] of Object.entries(BUILTIN_SYNONYM_MAP)) {
    for (const syn of syns) {
      addPair(canonical, syn);
      addPair(syn, canonical);
    }
  }

  for (const row of dbSynonyms) {
    addPair(row.canonical_term, row.synonym_term);
    if (row.is_bidirectional === 1) {
      addPair(row.synonym_term, row.canonical_term);
    }
  }

  return map;
}

export function parseStructuredSearchQuery(
  rawQuery: string,
  synonymLookup: Map<string, Set<string>>,
  applySynonyms: boolean
): ParsedSearchQuery {
  const positiveTerms: string[] = [];
  const exactPhrases: string[] = [];
  const excludedTerms: string[] = [];
  const orGroups: string[][] = [];
  const directives: ParsedFieldDirective[] = [];

  const tokens: string[] = [];
  let i = 0;
  const trimmed = rawQuery.trim();
  while (i < trimmed.length) {
    const ch = trimmed[i] ?? '';
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '"') {
      i += 1;
      let phrase = '';
      while (i < trimmed.length && trimmed[i] !== '"') {
        phrase += trimmed[i] ?? '';
        i += 1;
      }
      if (i < trimmed.length && trimmed[i] === '"') i += 1;
      const clean = phrase.trim().toLowerCase();
      if (clean.length > 0) {
        exactPhrases.push(clean);
        tokens.push(`"${clean}"`);
      }
      continue;
    }
    let word = '';
    while (i < trimmed.length && !/\s/.test(trimmed[i] ?? '')) {
      word += trimmed[i] ?? '';
      i += 1;
    }
    if (word.length > 0) tokens.push(word);
  }

  let pendingOr = false;
  let pendingNot = false;

  for (const rawTok of tokens) {
    const upper = rawTok.toUpperCase();
    if (upper === 'AND') {
      pendingOr = false;
      continue;
    }
    if (upper === 'OR') {
      pendingOr = true;
      continue;
    }
    if (upper === 'NOT') {
      pendingNot = true;
      continue;
    }

    const dirMatch = rawTok.match(
      /^(-)?(workMode|level|type|skills|skill|company|location|postedWithin|visa|agency|salary)(>=|<=|:)(.+)$/i
    );
    if (dirMatch) {
      const neg = Boolean(dirMatch[1]);
      const field = (dirMatch[2] ?? '').toLowerCase();
      const opRaw = dirMatch[3] ?? ':';
      const val = (dirMatch[4] ?? '').replace(/^["']|["']$/g, '').toLowerCase();
      const operator: ParsedFieldDirective['operator'] =
        opRaw === '>=' ? 'gte' : opRaw === '<=' ? 'lte' : neg ? 'ne' : 'eq';
      for (const item of val.split(',')) {
        const cleanItem = item.trim();
        if (cleanItem) {
          directives.push({
            field: field === 'skill' ? 'skills' : field,
            operator,
            value: cleanItem,
            negated: neg,
          });
        }
      }
      pendingOr = false;
      pendingNot = false;
      continue;
    }

    if (rawTok.startsWith('"') && rawTok.endsWith('"')) {
      const phrase = rawTok.slice(1, -1).toLowerCase();
      if (pendingNot) {
        excludedTerms.push(phrase);
      } else {
        positiveTerms.push(phrase);
      }
      pendingOr = false;
      pendingNot = false;
      continue;
    }

    const cleaned = rawTok.replace(/[()]/g, '').toLowerCase();
    if (!cleaned) continue;

    if (cleaned.startsWith('-') && cleaned.length > 1) {
      excludedTerms.push(cleaned.slice(1));
      pendingOr = false;
      pendingNot = false;
      continue;
    }

    if (pendingNot) {
      excludedTerms.push(cleaned);
      pendingNot = false;
      pendingOr = false;
      continue;
    }

    if (pendingOr && positiveTerms.length > 0) {
      const prev = positiveTerms[positiveTerms.length - 1];
      if (prev) {
        orGroups.push([prev, cleaned]);
      }
      positiveTerms.push(cleaned);
      pendingOr = false;
      continue;
    }

    positiveTerms.push(cleaned);
  }

  const expandedSet = new Set<string>();
  for (const term of positiveTerms) {
    expandedSet.add(term);
    if (applySynonyms) {
      const syns = synonymLookup.get(term);
      if (syns) {
        for (const syn of syns) expandedSet.add(syn);
      }
    }
  }

  return {
    rawQuery,
    positiveTerms: [...new Set(positiveTerms)],
    exactPhrases: [...new Set(exactPhrases)],
    excludedTerms: [...new Set(excludedTerms)],
    orGroups,
    directives,
    expandedTerms: [...expandedSet],
  };
}

export function mergeDirectivesIntoFacets(
  facets: FacetFilterInput,
  directives: readonly ParsedFieldDirective[]
): FacetFilterInput {
  const merged: FacetFilterInput = {
    ...facets,
    workModes: [...facets.workModes],
    employmentTypes: [...facets.employmentTypes],
    experienceLevels: [...facets.experienceLevels],
    locations: [...facets.locations],
    requiredSkills: [...facets.requiredSkills],
    excludedSkills: [...facets.excludedSkills],
    companies: [...facets.companies],
    excludedCompanies: [...facets.excludedCompanies],
    companyStages: [...facets.companyStages],
  };

  for (const dir of directives) {
    if (dir.field === 'workmode' && !dir.negated) {
      if (dir.value === 'remote' || dir.value === 'hybrid' || dir.value === 'onsite') {
        if (!merged.workModes.includes(dir.value)) merged.workModes.push(dir.value);
      }
    } else if (dir.field === 'level' && !dir.negated) {
      const validLevels = [
        'intern',
        'entry',
        'associate',
        'mid',
        'senior',
        'staff',
        'principal',
        'executive',
      ] as const;
      if ((validLevels as readonly string[]).includes(dir.value)) {
        const lvl = dir.value as FacetFilterInput['experienceLevels'][number];
        if (!merged.experienceLevels.includes(lvl)) merged.experienceLevels.push(lvl);
      }
    } else if (dir.field === 'skills') {
      if (dir.negated) {
        if (!merged.excludedSkills.includes(dir.value)) merged.excludedSkills.push(dir.value);
      } else if (!merged.requiredSkills.includes(dir.value)) {
        merged.requiredSkills.push(dir.value);
      }
    } else if (dir.field === 'company') {
      if (dir.negated) {
        if (!merged.excludedCompanies.includes(dir.value)) merged.excludedCompanies.push(dir.value);
      } else if (!merged.companies.includes(dir.value)) {
        merged.companies.push(dir.value);
      }
    } else if (dir.field === 'location' && !dir.negated) {
      if (!merged.locations.includes(dir.value)) merged.locations.push(dir.value);
    } else if (dir.field === 'salary') {
      const parsedNum = Number(dir.value);
      if (Number.isFinite(parsedNum) && parsedNum > 0) {
        if (dir.operator === 'gte') {
          merged.salaryMinAnnual = Math.max(merged.salaryMinAnnual ?? 0, parsedNum);
        } else if (dir.operator === 'lte') {
          merged.salaryMaxAnnual =
            merged.salaryMaxAnnual === null
              ? parsedNum
              : Math.min(merged.salaryMaxAnnual, parsedNum);
        }
      }
    } else if (dir.field === 'postedwithin') {
      const days = Number.parseInt(dir.value.replace(/d$/i, ''), 10);
      if (Number.isFinite(days) && days >= 1 && days <= 365) {
        merged.postedWithinDays =
          merged.postedWithinDays === null ? days : Math.min(merged.postedWithinDays, days);
      }
    } else if (dir.field === 'visa' && dir.value === 'true') {
      merged.visaSponsorshipOnly = true;
    } else if (dir.field === 'agency' && (dir.negated || dir.value === 'false')) {
      merged.excludeStaffingAgencies = true;
    }
  }

  return merged;
}

function isStaffingAgencyPosting(row: JobSearchCandidateRow): boolean {
  const hay = `${row.company_name} ${row.description}`.toLowerCase();
  return STAFFING_AGENCY_INDICATORS.some((ind) => hay.includes(ind));
}

function supportsVisaSponsorship(row: JobSearchCandidateRow): boolean {
  const hay = `${row.description} ${row.requirements_json}`.toLowerCase();
  if (hay.includes('no visa sponsorship') || hay.includes('unable to sponsor')) return false;
  return VISA_POSITIVE_PATTERNS.some((pat) => hay.includes(pat));
}

function daysSincePublished(row: JobSearchCandidateRow, nowMs: number): number {
  const refIso = row.published_at ?? row.created_at;
  const ts = Date.parse(refIso);
  if (!Number.isFinite(ts)) return 999;
  return Math.max(0, (nowMs - ts) / 86_400_000);
}

export function evaluateAndRankJobs(
  candidates: readonly JobSearchCandidateRow[],
  parsed: ParsedSearchQuery,
  facets: FacetFilterInput,
  synonymLookup: Map<string, Set<string>>,
  applySynonyms: boolean,
  sortField: 'relevance' | 'published_at' | 'salary_max' | 'match_score' | 'company_name',
  sortDirection: 'asc' | 'desc',
  nowMs = Date.now()
): RankedSearchHit[] {
  const hits: RankedSearchHit[] = [];

  for (const job of candidates) {
    if (facets.workModes.length > 0 && !facets.workModes.includes(job.work_mode)) {
      continue;
    }
    if (
      facets.employmentTypes.length > 0 &&
      !facets.employmentTypes.includes(job.employment_type)
    ) {
      continue;
    }
    if (
      facets.experienceLevels.length > 0 &&
      !facets.experienceLevels.includes(job.experience_level)
    ) {
      continue;
    }

    const jobSkills = safeParseStringArray(job.skills_json).map((s) => s.toLowerCase());
    const searchableText = [
      job.title,
      job.company_name,
      job.location,
      job.description,
      jobSkills.join(' '),
      job.requirements_json,
    ]
      .join(' ')
      .toLowerCase();

    if (facets.locations.length > 0) {
      const locLow = job.location.toLowerCase();
      const locOk = facets.locations.some((loc) => locLow.includes(loc.toLowerCase()));
      if (!locOk) continue;
    }

    if (facets.companies.length > 0) {
      const cmpLow = job.company_name.toLowerCase();
      const cmpOk = facets.companies.some((c) => cmpLow.includes(c.toLowerCase()));
      if (!cmpOk) continue;
    }

    if (facets.excludedCompanies.length > 0) {
      const cmpLow = job.company_name.toLowerCase();
      const blocked = facets.excludedCompanies.some((c) => cmpLow.includes(c.toLowerCase()));
      if (blocked) continue;
    }

    if (facets.excludedSkills.length > 0) {
      const hasForbiddenSkill = facets.excludedSkills.some(
        (sk) => jobSkills.includes(sk.toLowerCase()) || searchableText.includes(sk.toLowerCase())
      );
      if (hasForbiddenSkill) continue;
    }

    if (facets.salaryMinAnnual !== null) {
      const ceiling = job.normalized_annual_max ?? job.normalized_annual_min ?? 0;
      if (ceiling < facets.salaryMinAnnual) continue;
    }

    if (facets.salaryMaxAnnual !== null) {
      const floor = job.normalized_annual_min ?? job.normalized_annual_max ?? 0;
      if (floor > facets.salaryMaxAnnual) continue;
    }

    const ageDays = daysSincePublished(job, nowMs);
    if (facets.postedWithinDays !== null && ageDays > facets.postedWithinDays) {
      continue;
    }

    if (facets.excludeStaffingAgencies && isStaffingAgencyPosting(job)) {
      continue;
    }

    if (facets.visaSponsorshipOnly && !supportsVisaSponsorship(job)) {
      continue;
    }

    let excludedTermHit = false;
    for (const neg of parsed.excludedTerms) {
      if (searchableText.includes(neg)) {
        excludedTermHit = true;
        break;
      }
    }
    if (excludedTermHit) continue;

    let exactPhraseMissed = false;
    for (const phrase of parsed.exactPhrases) {
      if (!searchableText.includes(phrase)) {
        exactPhraseMissed = true;
        break;
      }
    }
    if (exactPhraseMissed) continue;

    const matchedTerms: string[] = [];
    const matchedFacets: string[] = [];
    const explanation: string[] = [];

    let textScore = 0;
    const titleLow = job.title.toLowerCase();
    const companyLow = job.company_name.toLowerCase();

    if (parsed.positiveTerms.length > 0) {
      const orTermsSet = new Set(parsed.orGroups.flat());
      let requiredMissed = false;
      let matchedCount = 0;

      for (const term of parsed.positiveTerms) {
        const candidatesToTry = applySynonyms
          ? [...(synonymLookup.get(term) ?? new Set([term]))]
          : [term];
        let termMatched = false;
        let hitForm = term;

        for (const variant of candidatesToTry) {
          if (titleLow.includes(variant)) {
            termMatched = true;
            hitForm = variant;
            textScore += variant === term ? 24 : 18;
            break;
          }
          if (jobSkills.some((s) => s.includes(variant))) {
            termMatched = true;
            hitForm = variant;
            textScore += variant === term ? 16 : 12;
            break;
          }
          if (companyLow.includes(variant) || searchableText.includes(variant)) {
            termMatched = true;
            hitForm = variant;
            textScore += variant === term ? 11 : 8;
            break;
          }
        }

        if (termMatched) {
          matchedTerms.push(hitForm);
          matchedCount += 1;
        } else if (!orTermsSet.has(term)) {
          requiredMissed = true;
        }
      }

      for (const group of parsed.orGroups) {
        const groupMatched = group.some((gTerm) => {
          const variants = applySynonyms
            ? [...(synonymLookup.get(gTerm) ?? new Set([gTerm]))]
            : [gTerm];
          return variants.some((v) => searchableText.includes(v));
        });
        if (!groupMatched) {
          requiredMissed = true;
        }
      }

      if (requiredMissed || matchedCount === 0) continue;
      explanation.push(`Matched ${matchedCount}/${parsed.positiveTerms.length} query clauses`);
    } else {
      textScore = 30;
    }

    let skillScore = 0;
    if (facets.requiredSkills.length > 0) {
      let skillHits = 0;
      for (const reqSkill of facets.requiredSkills) {
        const lowSk = reqSkill.toLowerCase();
        if (jobSkills.includes(lowSk) || searchableText.includes(lowSk)) {
          skillHits += 1;
        }
      }
      if (skillHits === 0) continue;
      const ratio = skillHits / facets.requiredSkills.length;
      skillScore = Math.round(ratio * 30);
      matchedFacets.push(`skills:${skillHits}/${facets.requiredSkills.length}`);
      explanation.push(`Matched ${skillHits} of ${facets.requiredSkills.length} required skills`);
    }

    if (facets.workModes.length > 0) matchedFacets.push(`workMode:${job.work_mode}`);
    if (facets.experienceLevels.length > 0) matchedFacets.push(`level:${job.experience_level}`);
    if (facets.salaryMinAnnual !== null) matchedFacets.push('salary_floor');

    const freshnessBonus = ageDays <= 2 ? 15 : ageDays <= 7 ? 11 : ageDays <= 14 ? 7 : ageDays <= 30 ? 3 : 0;
    const salaryBonus =
      job.normalized_annual_max && job.normalized_annual_max >= 160_000
        ? 10
        : job.normalized_annual_max && job.normalized_annual_max >= 110_000
          ? 6
          : 2;

    const rawRelevance = Math.min(100, Math.round(textScore * 0.55 + skillScore + freshnessBonus + salaryBonus));

    if (facets.minMatchScore !== null && rawRelevance < facets.minMatchScore) {
      continue;
    }

    hits.push({
      jobId: job.id,
      title: job.title,
      companyName: job.company_name,
      location: job.location,
      workMode: job.work_mode,
      employmentType: job.employment_type,
      experienceLevel: job.experience_level,
      salaryMinAnnual: job.normalized_annual_min,
      salaryMaxAnnual: job.normalized_annual_max,
      salaryCurrency: job.salary_currency,
      skills: jobSkills,
      publishedAt: job.published_at,
      relevanceScore: rawRelevance,
      matchedTerms: [...new Set(matchedTerms)],
      matchedFacets,
      explanation,
    });
  }

  const dir = sortDirection === 'asc' ? 1 : -1;
  hits.sort((a, b) => {
    if (sortField === 'salary_max') {
      return ((a.salaryMaxAnnual ?? 0) - (b.salaryMaxAnnual ?? 0)) * dir;
    }
    if (sortField === 'company_name') {
      return a.companyName.localeCompare(b.companyName) * dir;
    }
    if (sortField === 'published_at') {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return (ta - tb) * dir;
    }
    return (a.relevanceScore - b.relevanceScore) * dir;
  });

  return hits;
}

function toSortedBuckets(counts: Map<string, number>, total: number, limit = 12): FacetBucketCount[] {
  const safeTotal = Math.max(1, total);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([value, count]) => ({
      value,
      label: value.replace(/_/g, ' '),
      count,
      percentage: Math.round((count / safeTotal) * 1000) / 10,
    }));
}

export function computeFacetDistribution(
  hits: readonly RankedSearchHit[],
  nowMs = Date.now()
): SearchFacetDistribution {
  const workModeCounts = new Map<string, number>();
  const employmentCounts = new Map<string, number>();
  const levelCounts = new Map<string, number>();
  const salaryBandCounts = new Map<string, number>();
  const skillCounts = new Map<string, number>();
  const companyCounts = new Map<string, number>();
  const freshnessCounts = new Map<string, number>();

  for (const hit of hits) {
    workModeCounts.set(hit.workMode, (workModeCounts.get(hit.workMode) ?? 0) + 1);
    employmentCounts.set(hit.employmentType, (employmentCounts.get(hit.employmentType) ?? 0) + 1);
    levelCounts.set(hit.experienceLevel, (levelCounts.get(hit.experienceLevel) ?? 0) + 1);
    companyCounts.set(hit.companyName, (companyCounts.get(hit.companyName) ?? 0) + 1);

    const maxSal = hit.salaryMaxAnnual ?? hit.salaryMinAnnual ?? 0;
    const band =
      maxSal <= 0
        ? 'undisclosed'
        : maxSal < 100_000
          ? 'under_100k'
          : maxSal < 150_000
            ? '100k_150k'
            : maxSal < 220_000
              ? '150k_220k'
              : '220k_plus';
    salaryBandCounts.set(band, (salaryBandCounts.get(band) ?? 0) + 1);

    for (const sk of hit.skills) {
      skillCounts.set(sk, (skillCounts.get(sk) ?? 0) + 1);
    }

    const ageDays = hit.publishedAt ? Math.max(0, (nowMs - Date.parse(hit.publishedAt)) / 86_400_000) : 99;
    const freshKey = ageDays <= 1 ? '24h' : ageDays <= 7 ? '7d' : ageDays <= 30 ? '30d' : '30d_plus';
    freshnessCounts.set(freshKey, (freshnessCounts.get(freshKey) ?? 0) + 1);
  }

  return {
    workMode: toSortedBuckets(workModeCounts, hits.length, 5),
    employmentType: toSortedBuckets(employmentCounts, hits.length, 6),
    experienceLevel: toSortedBuckets(levelCounts, hits.length, 8),
    salaryBand: toSortedBuckets(salaryBandCounts, hits.length, 5),
    topSkills: toSortedBuckets(skillCounts, hits.length, 12),
    topCompanies: toSortedBuckets(companyCounts, hits.length, 10),
    freshness: toSortedBuckets(freshnessCounts, hits.length, 4),
  };
}

export function suggestFilterRelaxations(
  candidates: readonly JobSearchCandidateRow[],
  parsed: ParsedSearchQuery,
  facets: FacetFilterInput,
  synonymLookup: Map<string, Set<string>>,
  applySynonyms: boolean
): SearchRelaxationSuggestion[] {
  const suggestions: SearchRelaxationSuggestion[] = [];

  if (facets.salaryMinAnnual !== null && facets.salaryMinAnnual > 80_000) {
    const relaxedSalary = Math.round(facets.salaryMinAnnual * 0.8);
    const hits = evaluateAndRankJobs(
      candidates,
      parsed,
      { ...facets, salaryMinAnnual: relaxedSalary },
      synonymLookup,
      applySynonyms,
      'relevance',
      'desc'
    );
    if (hits.length > 0) {
      suggestions.push({
        facetKey: 'salaryMinAnnual',
        actionLabel: `Lower minimum salary to $${relaxedSalary.toLocaleString()}`,
        projectedHitCount: hits.length,
        reason: 'Salary floor was filtering out matching roles near your target band.',
      });
    }
  }

  if (facets.postedWithinDays !== null && facets.postedWithinDays < 30) {
    const hits = evaluateAndRankJobs(
      candidates,
      parsed,
      { ...facets, postedWithinDays: 30 },
      synonymLookup,
      applySynonyms,
      'relevance',
      'desc'
    );
    if (hits.length > 0) {
      suggestions.push({
        facetKey: 'postedWithinDays',
        actionLabel: 'Expand freshness window to 30 days',
        projectedHitCount: hits.length,
        reason: 'Widening posting age captures active evergreen requisitions.',
      });
    }
  }

  if (facets.requiredSkills.length > 1) {
    const trimmed = facets.requiredSkills.slice(0, 1);
    const hits = evaluateAndRankJobs(
      candidates,
      parsed,
      { ...facets, requiredSkills: trimmed },
      synonymLookup,
      applySynonyms,
      'relevance',
      'desc'
    );
    if (hits.length > 0) {
      suggestions.push({
        facetKey: 'requiredSkills',
        actionLabel: `Keep primary skill "${trimmed[0] ?? ''}" only`,
        projectedHitCount: hits.length,
        reason: 'Narrowing required skills reduces over-constrained Boolean intersections.',
      });
    }
  }

  if (facets.workModes.length === 1) {
    const hits = evaluateAndRankJobs(
      candidates,
      parsed,
      { ...facets, workModes: [] },
      synonymLookup,
      applySynonyms,
      'relevance',
      'desc'
    );
    if (hits.length > 0) {
      suggestions.push({
        facetKey: 'workModes',
        actionLabel: 'Include hybrid and onsite arrangements',
        projectedHitCount: hits.length,
        reason: 'Relaxing work arrangement exposes additional matching teams.',
      });
    }
  }

  return suggestions.sort((a, b) => b.projectedHitCount - a.projectedHitCount);
}
