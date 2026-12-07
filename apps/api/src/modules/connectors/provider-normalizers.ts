import { createHash } from 'node:crypto';
import {
  extractSkillsFromText,
  parseSalaryRangeString,
  slugifyIdentifier,
} from '@jobtrack/shared';
import { stripAllHtmlTags } from '../../security/xss-sanitizer.js';
import type { AtsProvider, NormalizedFeedJob } from './connector.types.js';

function inferWorkMode(text: string): 'remote' | 'hybrid' | 'onsite' {
  const lower = text.toLowerCase();
  if (/\bhybrid\b/.test(lower)) return 'hybrid';
  if (/\b(remote|distributed|work from home|anywhere)\b/.test(lower)) return 'remote';
  return 'onsite';
}

function inferEmploymentType(text: string): NormalizedFeedJob['employmentType'] {
  const lower = text.toLowerCase();
  if (/\bintern(ship)?\b/.test(lower)) return 'internship';
  if (/\bcontract(or)?\b/.test(lower)) return 'contract';
  if (/\bpart[\s-]*time\b/.test(lower)) return 'part_time';
  if (/\bfreelance\b/.test(lower)) return 'freelance';
  return 'full_time';
}

function inferExperienceLevel(title: string, description: string): NormalizedFeedJob['experienceLevel'] {
  const combined = `${title} ${description}`.toLowerCase();
  if (/\bintern\b/.test(title.toLowerCase())) return 'intern';
  if (/\b(principal|distinguished|fellow)\b/.test(combined)) return 'principal';
  if (/\bstaff\b/.test(combined)) return 'staff';
  if (/\b(vp|director|head of|executive|chief)\b/.test(title.toLowerCase())) return 'executive';
  if (/\b(senior|sr\.?|lead|iii)\b/.test(title.toLowerCase())) return 'senior';
  if (/\b(junior|jr\.?|entry|new grad|associate|university grad)\b/.test(title.toLowerCase())) {
    return 'entry';
  }
  return 'mid';
}

function makeFingerprint(provider: AtsProvider, company: string, externalId: string): string {
  return createHash('sha256')
    .update(`${provider}::${company.toLowerCase()}::${externalId}`)
    .digest('hex')
    .slice(0, 32);
}

function buildNormalizedJob(params: {
  provider: AtsProvider;
  companyName: string;
  externalId: string;
  title: string;
  department?: string | null;
  location?: string | null;
  descriptionRaw: string;
  applyUrl?: string | null;
  publishedAt?: string | null;
  workplaceHint?: string | null;
  salaryHint?: string | null;
}): NormalizedFeedJob {
  const cleanDescription = stripAllHtmlTags(params.descriptionRaw) || params.title;
  const location = (params.location || 'Remote').trim();
  const skills = extractSkillsFromText(`${params.title}\n${cleanDescription}`);
  const parsedSalary =
    parseSalaryRangeString(params.salaryHint || '') ??
    parseSalaryRangeString(cleanDescription);

  return {
    externalId: params.externalId,
    fingerprint: makeFingerprint(params.provider, params.companyName, params.externalId),
    companyName: params.companyName,
    title: params.title.trim(),
    slug: slugifyIdentifier(`${params.companyName}-${params.title}-${params.externalId}`, 96),
    department: params.department?.trim() || null,
    location,
    workMode: inferWorkMode(`${params.workplaceHint || ''} ${location} ${params.title}`),
    employmentType: inferEmploymentType(`${params.title} ${params.workplaceHint || ''}`),
    experienceLevel: inferExperienceLevel(params.title, cleanDescription),
    salaryMin: parsedSalary?.min ?? null,
    salaryMax: parsedSalary?.max ?? null,
    salaryCurrency: parsedSalary?.currency ?? 'USD',
    description: cleanDescription.slice(0, 12_000),
    skills,
    applyUrl: params.applyUrl ?? null,
    publishedAt: params.publishedAt || new Date().toISOString(),
  };
}

export function normalizeGreenhouseFeed(companyName: string, payload: unknown): NormalizedFeedJob[] {
  const rawJobs = Array.isArray((payload as { jobs?: unknown[] })?.jobs)
    ? (payload as { jobs: Array<Record<string, unknown>> }).jobs
    : Array.isArray(payload)
      ? (payload as Array<Record<string, unknown>>)
      : [];

  return rawJobs
    .filter((item) => typeof item?.title === 'string' && item?.id !== undefined)
    .map((item) => {
      const departments = Array.isArray(item.departments)
        ? (item.departments as Array<{ name?: string }>)
        : [];
      const locObj = item.location as { name?: string } | string | undefined;
      const locationStr = typeof locObj === 'string' ? locObj : locObj?.name ?? 'Remote';

      return buildNormalizedJob({
        provider: 'greenhouse',
        companyName,
        externalId: String(item.id),
        title: String(item.title),
        department: departments[0]?.name ?? null,
        location: locationStr,
        descriptionRaw: String(item.content ?? item.description ?? item.title),
        applyUrl: typeof item.absolute_url === 'string' ? item.absolute_url : null,
        publishedAt: typeof item.updated_at === 'string' ? item.updated_at : null,
      });
    });
}

export function normalizeLeverFeed(companyName: string, payload: unknown): NormalizedFeedJob[] {
  const items = Array.isArray(payload)
    ? (payload as Array<Record<string, unknown>>)
    : Array.isArray((payload as { postings?: unknown[] })?.postings)
      ? (payload as { postings: Array<Record<string, unknown>> }).postings
      : [];

  return items
    .filter((item) => typeof item?.text === 'string' && item?.id !== undefined)
    .map((item) => {
      const categories = (item.categories ?? {}) as Record<string, unknown>;
      const description =
        (typeof item.descriptionPlain === 'string' && item.descriptionPlain) ||
        (typeof item.description === 'string' && item.description) ||
        String(item.text);

      return buildNormalizedJob({
        provider: 'lever',
        companyName,
        externalId: String(item.id),
        title: String(item.text),
        department:
          typeof categories.department === 'string'
            ? categories.department
            : typeof categories.team === 'string'
              ? categories.team
              : null,
        location: typeof categories.location === 'string' ? categories.location : 'Remote',
        workplaceHint:
          typeof item.workplaceType === 'string'
            ? item.workplaceType
            : typeof categories.commitment === 'string'
              ? categories.commitment
              : null,
        descriptionRaw: description,
        applyUrl: typeof item.hostedUrl === 'string' ? item.hostedUrl : null,
        publishedAt:
          typeof item.createdAt === 'number'
            ? new Date(item.createdAt).toISOString()
            : typeof item.createdAt === 'string'
              ? item.createdAt
              : null,
      });
    });
}

export function normalizeAshbyFeed(companyName: string, payload: unknown): NormalizedFeedJob[] {
  const items = Array.isArray((payload as { jobs?: unknown[] })?.jobs)
    ? (payload as { jobs: Array<Record<string, unknown>> }).jobs
    : Array.isArray(payload)
      ? (payload as Array<Record<string, unknown>>)
      : [];

  return items
    .filter((item) => typeof item?.title === 'string' && item?.id !== undefined)
    .map((item) =>
      buildNormalizedJob({
        provider: 'ashby',
        companyName,
        externalId: String(item.id),
        title: String(item.title),
        department:
          typeof item.departmentName === 'string'
            ? item.departmentName
            : typeof item.team === 'string'
              ? item.team
              : null,
        location: typeof item.locationName === 'string' ? item.locationName : 'Remote',
        workplaceHint:
          item.isRemote === true
            ? 'remote'
            : typeof item.employmentType === 'string'
              ? item.employmentType
              : null,
        descriptionRaw: String(item.descriptionPlain ?? item.descriptionHtml ?? item.title),
        applyUrl: typeof item.jobUrl === 'string' ? item.jobUrl : null,
        publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt : null,
        salaryHint:
          typeof item.compensationTierSummary === 'string'
            ? item.compensationTierSummary
            : null,
      }),
    );
}

export function normalizeFeedByProvider(
  provider: AtsProvider,
  companyName: string,
  payload: unknown,
): NormalizedFeedJob[] {
  if (provider === 'greenhouse') return normalizeGreenhouseFeed(companyName, payload);
  if (provider === 'lever') return normalizeLeverFeed(companyName, payload);
  if (provider === 'ashby') return normalizeAshbyFeed(companyName, payload);

  const items = Array.isArray((payload as { jobs?: unknown[] })?.jobs)
    ? (payload as { jobs: Array<Record<string, unknown>> }).jobs
    : Array.isArray(payload)
      ? (payload as Array<Record<string, unknown>>)
      : [];

  return items
    .filter((item) => typeof item?.title === 'string')
    .map((item, idx) =>
      buildNormalizedJob({
        provider,
        companyName,
        externalId: String(item.id ?? item.externalId ?? `${companyName}-${idx}`),
        title: String(item.title),
        department: typeof item.department === 'string' ? item.department : null,
        location: typeof item.location === 'string' ? item.location : 'Remote',
        descriptionRaw: String(item.description ?? item.title),
        applyUrl: typeof item.applyUrl === 'string' ? item.applyUrl : null,
        publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt : null,
        salaryHint: typeof item.salary === 'string' ? item.salary : null,
      }),
    );
}
