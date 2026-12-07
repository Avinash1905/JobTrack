import { z } from 'zod';

export const FACET_CATEGORIES = [
  'compensation',
  'work_style',
  'role_scope',
  'company',
  'skills',
  'timing',
] as const;
export type FacetCategory = (typeof FACET_CATEGORIES)[number];

export const FACET_VALUE_TYPES = [
  'enum',
  'multi_enum',
  'range',
  'boolean',
  'tag_list',
] as const;
export type FacetValueType = (typeof FACET_VALUE_TYPES)[number];

export const FACET_OPERATORS = [
  'eq',
  'in',
  'gte',
  'lte',
  'between',
  'contains_any',
  'contains_all',
] as const;
export type FacetOperator = (typeof FACET_OPERATORS)[number];

export const SEARCH_SORT_FIELDS = [
  'relevance',
  'published_at',
  'salary_max',
  'match_score',
  'company_name',
] as const;
export type SearchSortField = (typeof SEARCH_SORT_FIELDS)[number];

export const ALERT_CADENCES = ['instant', 'daily', 'weekly', 'off'] as const;
export type AlertCadence = (typeof ALERT_CADENCES)[number];

export const WorkModeFilterSchema = z.enum(['remote', 'hybrid', 'onsite']);
export const EmploymentTypeFilterSchema = z.enum([
  'full_time',
  'part_time',
  'internship',
  'contract',
  'freelance',
  'apprenticeship',
]);
export const ExperienceLevelFilterSchema = z.enum([
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
]);

export const FacetPayloadSchema = z.object({
  workModes: z.array(WorkModeFilterSchema).max(3).default([]),
  employmentTypes: z.array(EmploymentTypeFilterSchema).max(6).default([]),
  experienceLevels: z.array(ExperienceLevelFilterSchema).max(8).default([]),
  locations: z.array(z.string().min(1).max(80)).max(25).default([]),
  requiredSkills: z.array(z.string().min(1).max(64)).max(30).default([]),
  excludedSkills: z.array(z.string().min(1).max(64)).max(20).default([]),
  companies: z.array(z.string().min(1).max(120)).max(25).default([]),
  excludedCompanies: z.array(z.string().min(1).max(120)).max(25).default([]),
  salaryMinAnnual: z.number().min(0).max(2_000_000).nullable().default(null),
  salaryMaxAnnual: z.number().min(0).max(5_000_000).nullable().default(null),
  salaryCurrency: z.string().length(3).default('USD'),
  postedWithinDays: z.number().int().min(1).max(365).nullable().default(null),
  visaSponsorshipOnly: z.boolean().default(false),
  excludeStaffingAgencies: z.boolean().default(false),
  minMatchScore: z.number().min(0).max(100).nullable().default(null),
  remoteRegions: z.array(z.string().min(2).max(40)).max(15).default([]),
  companyStages: z
    .array(z.enum(['seed', 'series_a', 'series_b', 'growth', 'public', 'enterprise']))
    .max(6)
    .default([]),
});
export type FacetPayload = z.infer<typeof FacetPayloadSchema>;

export const CreateSearchPresetSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(''),
  rawQuery: z.string().trim().max(500).default(''),
  facets: FacetPayloadSchema.default({}),
  sortField: z.enum(SEARCH_SORT_FIELDS).default('relevance'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
  isPinned: z.boolean().default(false),
  isShared: z.boolean().default(false),
  alertEnabled: z.boolean().default(false),
  alertCadence: z.enum(ALERT_CADENCES).default('daily'),
  alertThresholdScore: z.number().min(0).max(100).default(70),
});
export type CreateSearchPresetInput = z.infer<typeof CreateSearchPresetSchema>;

export const UpdateSearchPresetSchema = CreateSearchPresetSchema.partial();
export type UpdateSearchPresetInput = z.infer<typeof UpdateSearchPresetSchema>;

export const ExecuteFacetedSearchSchema = z.object({
  presetId: z.string().min(4).max(64).optional(),
  rawQuery: z.string().max(500).default(''),
  facets: FacetPayloadSchema.default({}),
  sortField: z.enum(SEARCH_SORT_FIELDS).default('relevance'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  includeFacetCounts: z.boolean().default(true),
  applySynonyms: z.boolean().default(true),
  surface: z.enum(['workbench', 'quick_bar', 'alert_cron', 'api_client']).default('workbench'),
});
export type ExecuteFacetedSearchInput = z.infer<typeof ExecuteFacetedSearchSchema>;

export interface FacetCatalogItem {
  key: string;
  label: string;
  category: FacetCategory;
  valueType: FacetValueType;
  defaultOperator: FacetOperator;
  weightFactor: number;
  options: readonly { value: string; label: string; group?: string }[];
  rangeBounds?: { min: number; max: number; step: number; unit: string };
  description: string;
}

export const FACET_TAXONOMY_CATALOG: readonly FacetCatalogItem[] = [
  {
    key: 'workModes',
    label: 'Work Arrangement',
    category: 'work_style',
    valueType: 'multi_enum',
    defaultOperator: 'in',
    weightFactor: 1.25,
    options: [
      { value: 'remote', label: 'Remote', group: 'distributed' },
      { value: 'hybrid', label: 'Hybrid', group: 'flexible' },
      { value: 'onsite', label: 'On-site', group: 'colocated' },
    ],
    description: 'Controls physical workplace attendance expectations.',
  },
  {
    key: 'employmentTypes',
    label: 'Employment Type',
    category: 'role_scope',
    valueType: 'multi_enum',
    defaultOperator: 'in',
    weightFactor: 1.0,
    options: [
      { value: 'full_time', label: 'Full-Time' },
      { value: 'part_time', label: 'Part-Time' },
      { value: 'contract', label: 'Contract' },
      { value: 'internship', label: 'Internship' },
      { value: 'freelance', label: 'Freelance' },
      { value: 'apprenticeship', label: 'Apprenticeship' },
    ],
    description: 'Contractual structure and commitment classification.',
  },
  {
    key: 'experienceLevels',
    label: 'Seniority Band',
    category: 'role_scope',
    valueType: 'multi_enum',
    defaultOperator: 'in',
    weightFactor: 1.35,
    options: [
      { value: 'intern', label: 'Intern', group: 'early' },
      { value: 'entry', label: 'Entry / New Grad', group: 'early' },
      { value: 'associate', label: 'Associate', group: 'early' },
      { value: 'mid', label: 'Mid-Level', group: 'core' },
      { value: 'senior', label: 'Senior', group: 'core' },
      { value: 'staff', label: 'Staff', group: 'leadership' },
      { value: 'principal', label: 'Principal', group: 'leadership' },
      { value: 'executive', label: 'Executive / VP', group: 'leadership' },
    ],
    description: 'Expected career band and technical scope.',
  },
  {
    key: 'salaryMinAnnual',
    label: 'Minimum Annual Compensation',
    category: 'compensation',
    valueType: 'range',
    defaultOperator: 'gte',
    weightFactor: 1.4,
    options: [],
    rangeBounds: { min: 40000, max: 500000, step: 10000, unit: 'USD/yr' },
    description: 'Normalized base annual salary floor in USD equivalent.',
  },
  {
    key: 'salaryMaxAnnual',
    label: 'Maximum Annual Compensation',
    category: 'compensation',
    valueType: 'range',
    defaultOperator: 'lte',
    weightFactor: 0.9,
    options: [],
    rangeBounds: { min: 60000, max: 800000, step: 10000, unit: 'USD/yr' },
    description: 'Upper ceiling for normalized annual base compensation.',
  },
  {
    key: 'postedWithinDays',
    label: 'Freshness Window',
    category: 'timing',
    valueType: 'enum',
    defaultOperator: 'lte',
    weightFactor: 1.15,
    options: [
      { value: '1', label: 'Last 24 hours' },
      { value: '3', label: 'Last 3 days' },
      { value: '7', label: 'Last 7 days' },
      { value: '14', label: 'Last 14 days' },
      { value: '30', label: 'Last 30 days' },
    ],
    description: 'Restrict results to recently published requisitions.',
  },
  {
    key: 'requiredSkills',
    label: 'Required Technical Skills',
    category: 'skills',
    valueType: 'tag_list',
    defaultOperator: 'contains_any',
    weightFactor: 1.6,
    options: [
      { value: 'typescript', label: 'TypeScript', group: 'languages' },
      { value: 'python', label: 'Python', group: 'languages' },
      { value: 'go', label: 'Go', group: 'languages' },
      { value: 'rust', label: 'Rust', group: 'languages' },
      { value: 'react', label: 'React', group: 'frontend' },
      { value: 'nodejs', label: 'Node.js', group: 'backend' },
      { value: 'postgresql', label: 'PostgreSQL', group: 'data' },
      { value: 'kubernetes', label: 'Kubernetes', group: 'infra' },
      { value: 'terraform', label: 'Terraform', group: 'infra' },
      { value: 'pytorch', label: 'PyTorch', group: 'ml' },
    ],
    description: 'Canonical skills expected in job requirements.',
  },
  {
    key: 'visaSponsorshipOnly',
    label: 'Visa Sponsorship Available',
    category: 'company',
    valueType: 'boolean',
    defaultOperator: 'eq',
    weightFactor: 1.2,
    options: [
      { value: 'true', label: 'Sponsors work visas' },
      { value: 'false', label: 'Any sponsorship policy' },
    ],
    description: 'Filter roles explicitly supporting work authorization transfer or sponsorship.',
  },
  {
    key: 'excludeStaffingAgencies',
    label: 'Exclude Staffing Agencies',
    category: 'company',
    valueType: 'boolean',
    defaultOperator: 'eq',
    weightFactor: 1.05,
    options: [
      { value: 'true', label: 'Direct employers only' },
      { value: 'false', label: 'Include agencies' },
    ],
    description: 'Suppress third-party recruiting firms and blind postings.',
  },
  {
    key: 'companyStages',
    label: 'Company Maturity Stage',
    category: 'company',
    valueType: 'multi_enum',
    defaultOperator: 'in',
    weightFactor: 0.95,
    options: [
      { value: 'seed', label: 'Seed' },
      { value: 'series_a', label: 'Series A' },
      { value: 'series_b', label: 'Series B' },
      { value: 'growth', label: 'Growth (C+)' },
      { value: 'public', label: 'Public' },
      { value: 'enterprise', label: 'Enterprise' },
    ],
    description: 'Stage of funding or corporate lifecycle.',
  },
];

export interface SearchSynonymDictionaryEntry {
  canonical: string;
  synonyms: readonly string[];
  domainGroup: 'role_title' | 'skill' | 'location' | 'seniority' | 'industry';
  boostWeight: number;
}

export const DEFAULT_SEARCH_SYNONYMS: readonly SearchSynonymDictionaryEntry[] = [
  {
    canonical: 'typescript',
    synonyms: ['ts', 'type script', 'ts-node'],
    domainGroup: 'skill',
    boostWeight: 1.2,
  },
  {
    canonical: 'kubernetes',
    synonyms: ['k8s', 'eks', 'gke', 'aks', 'kube'],
    domainGroup: 'skill',
    boostWeight: 1.25,
  },
  {
    canonical: 'postgresql',
    synonyms: ['postgres', 'psql', 'pg'],
    domainGroup: 'skill',
    boostWeight: 1.15,
  },
  {
    canonical: 'backend engineer',
    synonyms: ['server engineer', 'platform engineer', 'api engineer', 'systems developer'],
    domainGroup: 'role_title',
    boostWeight: 1.3,
  },
  {
    canonical: 'frontend engineer',
    synonyms: ['ui engineer', 'web developer', 'react developer', 'client engineer'],
    domainGroup: 'role_title',
    boostWeight: 1.25,
  },
  {
    canonical: 'machine learning engineer',
    synonyms: ['ml engineer', 'ai engineer', 'applied scientist', 'deep learning engineer'],
    domainGroup: 'role_title',
    boostWeight: 1.3,
  },
  {
    canonical: 'san francisco',
    synonyms: ['sf', 'bay area', 'silicon valley'],
    domainGroup: 'location',
    boostWeight: 1.1,
  },
  {
    canonical: 'new york',
    synonyms: ['nyc', 'manhattan', 'brooklyn'],
    domainGroup: 'location',
    boostWeight: 1.1,
  },
  {
    canonical: 'staff',
    synonyms: ['l6', 'principal', 'lead engineer', 'architect'],
    domainGroup: 'seniority',
    boostWeight: 1.2,
  },
];

export interface SearchQuerySuggestion {
  label: string;
  query: string;
  facets: Partial<FacetPayload>;
  rationale: string;
}

export const CURATED_SEARCH_PRESET_TEMPLATES: readonly SearchQuerySuggestion[] = [
  {
    label: 'Remote Senior Backend (High Comp)',
    query: '(backend OR platform OR distributed) AND (TypeScript OR Go)',
    facets: {
      workModes: ['remote'],
      experienceLevels: ['senior', 'staff'],
      salaryMinAnnual: 175000,
      excludeStaffingAgencies: true,
      postedWithinDays: 14,
    },
    rationale: 'Targets direct-hire senior distributed systems roles with verified top-quartile pay.',
  },
  {
    label: 'Applied AI / ML Infrastructure',
    query: '("machine learning" OR "llm" OR inference) AND (Python OR PyTorch OR Kubernetes)',
    facets: {
      workModes: ['remote', 'hybrid'],
      experienceLevels: ['mid', 'senior', 'staff'],
      salaryMinAnnual: 165000,
      requiredSkills: ['python', 'kubernetes'],
    },
    rationale: 'Captures production AI engineering roles combining model serving and infra.',
  },
  {
    label: 'Early-Career Full Stack (Visa Friendly)',
    query: '(fullstack OR frontend OR software) AND (React OR TypeScript)',
    facets: {
      experienceLevels: ['entry', 'associate', 'mid'],
      employmentTypes: ['full_time'],
      visaSponsorshipOnly: true,
      postedWithinDays: 30,
    },
    rationale: 'Focuses on full-time roles explicitly open to visa sponsorship for early-career talent.',
  },
  {
    label: 'Growth-Stage Founding Engineer',
    query: '("founding engineer" OR "0 to 1" OR product engineer) -agency',
    facets: {
      companyStages: ['seed', 'series_a', 'series_b'],
      employmentTypes: ['full_time'],
      excludeStaffingAgencies: true,
    },
    rationale: 'Highlights high-ownership startup roles without staffing intermediaries.',
  },
];

export function countActiveFacets(facets: Partial<FacetPayload>): number {
  let count = 0;
  if (facets.workModes && facets.workModes.length > 0) count += 1;
  if (facets.employmentTypes && facets.employmentTypes.length > 0) count += 1;
  if (facets.experienceLevels && facets.experienceLevels.length > 0) count += 1;
  if (facets.locations && facets.locations.length > 0) count += 1;
  if (facets.requiredSkills && facets.requiredSkills.length > 0) count += 1;
  if (facets.excludedSkills && facets.excludedSkills.length > 0) count += 1;
  if (facets.companies && facets.companies.length > 0) count += 1;
  if (facets.excludedCompanies && facets.excludedCompanies.length > 0) count += 1;
  if (facets.salaryMinAnnual !== null && facets.salaryMinAnnual !== undefined) count += 1;
  if (facets.salaryMaxAnnual !== null && facets.salaryMaxAnnual !== undefined) count += 1;
  if (facets.postedWithinDays !== null && facets.postedWithinDays !== undefined) count += 1;
  if (facets.visaSponsorshipOnly) count += 1;
  if (facets.excludeStaffingAgencies) count += 1;
  if (facets.minMatchScore !== null && facets.minMatchScore !== undefined) count += 1;
  if (facets.remoteRegions && facets.remoteRegions.length > 0) count += 1;
  if (facets.companyStages && facets.companyStages.length > 0) count += 1;
  return count;
}

export function buildCanonicalSearchSignature(rawQuery: string, facets: Partial<FacetPayload>): string {
  const cleanQuery = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  const norm = {
    q: cleanQuery,
    wm: [...(facets.workModes ?? [])].sort(),
    et: [...(facets.employmentTypes ?? [])].sort(),
    el: [...(facets.experienceLevels ?? [])].sort(),
    loc: [...(facets.locations ?? [])].map((s) => s.toLowerCase()).sort(),
    sk: [...(facets.requiredSkills ?? [])].map((s) => s.toLowerCase()).sort(),
    esk: [...(facets.excludedSkills ?? [])].map((s) => s.toLowerCase()).sort(),
    cmp: [...(facets.companies ?? [])].map((s) => s.toLowerCase()).sort(),
    ecmp: [...(facets.excludedCompanies ?? [])].map((s) => s.toLowerCase()).sort(),
    smin: facets.salaryMinAnnual ?? null,
    smax: facets.salaryMaxAnnual ?? null,
    days: facets.postedWithinDays ?? null,
    visa: Boolean(facets.visaSponsorshipOnly),
    noag: Boolean(facets.excludeStaffingAgencies),
    minm: facets.minMatchScore ?? null,
  };
  return JSON.stringify(norm);
}

export function serializeFacetQueryString(rawQuery: string, facets: Partial<FacetPayload>): string {
  const tokens: string[] = [];
  if (rawQuery.trim()) {
    tokens.push(rawQuery.trim());
  }
  if (facets.workModes && facets.workModes.length > 0) {
    tokens.push(`workMode:${facets.workModes.join(',')}`);
  }
  if (facets.experienceLevels && facets.experienceLevels.length > 0) {
    tokens.push(`level:${facets.experienceLevels.join(',')}`);
  }
  if (facets.employmentTypes && facets.employmentTypes.length > 0) {
    tokens.push(`type:${facets.employmentTypes.join(',')}`);
  }
  if (facets.requiredSkills && facets.requiredSkills.length > 0) {
    tokens.push(`skills:${facets.requiredSkills.join(',')}`);
  }
  if (facets.excludedSkills && facets.excludedSkills.length > 0) {
    tokens.push(...facets.excludedSkills.map((s) => `-skill:${s}`));
  }
  if (facets.salaryMinAnnual !== null && facets.salaryMinAnnual !== undefined) {
    tokens.push(`salary>=${Math.round(facets.salaryMinAnnual)}`);
  }
  if (facets.salaryMaxAnnual !== null && facets.salaryMaxAnnual !== undefined) {
    tokens.push(`salary<=${Math.round(facets.salaryMaxAnnual)}`);
  }
  if (facets.postedWithinDays !== null && facets.postedWithinDays !== undefined) {
    tokens.push(`postedWithin:${facets.postedWithinDays}d`);
  }
  if (facets.visaSponsorshipOnly) {
    tokens.push('visa:true');
  }
  if (facets.excludeStaffingAgencies) {
    tokens.push('-agency:true');
  }
  return tokens.join(' ');
}

export function estimateQueryRestrictiveness(facets: Partial<FacetPayload>, rawQuery: string): {
  score: number;
  band: 'broad' | 'balanced' | 'focused' | 'over_constrained';
  warnings: string[];
} {
  let points = 0;
  const warnings: string[] = [];
  if (rawQuery.trim().length > 0) points += 15;
  if (facets.workModes && facets.workModes.length === 1) points += 15;
  if (facets.experienceLevels && facets.experienceLevels.length > 0) {
    points += facets.experienceLevels.length <= 2 ? 18 : 8;
  }
  if (facets.requiredSkills && facets.requiredSkills.length > 0) {
    points += Math.min(35, facets.requiredSkills.length * 8);
    if (facets.requiredSkills.length >= 5) {
      warnings.push('Requiring 5+ skills simultaneously often triggers zero-result searches.');
    }
  }
  if (facets.salaryMinAnnual !== null && facets.salaryMinAnnual !== undefined) {
    if (facets.salaryMinAnnual >= 220000) points += 25;
    else if (facets.salaryMinAnnual >= 150000) points += 15;
    else points += 8;
  }
  if (
    facets.salaryMinAnnual !== null &&
    facets.salaryMinAnnual !== undefined &&
    facets.salaryMaxAnnual !== null &&
    facets.salaryMaxAnnual !== undefined &&
    facets.salaryMinAnnual > facets.salaryMaxAnnual
  ) {
    warnings.push('Minimum salary exceeds maximum salary; no jobs can match.');
    points = 100;
  }
  if (facets.postedWithinDays !== null && facets.postedWithinDays !== undefined && facets.postedWithinDays <= 3) {
    points += 18;
  }
  if (facets.visaSponsorshipOnly) points += 16;
  if (facets.locations && facets.locations.length === 1 && facets.workModes?.includes('onsite')) {
    points += 15;
  }

  const clamped = Math.min(100, Math.max(0, points));
  const band =
    clamped >= 80
      ? 'over_constrained'
      : clamped >= 50
        ? 'focused'
        : clamped >= 25
          ? 'balanced'
          : 'broad';

  return { score: clamped, band, warnings };
}
