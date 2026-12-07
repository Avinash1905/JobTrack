import {
  buildPaginationMeta,
  evaluateBooleanQuery,
  extractQueryTerms,
  generateSortableId,
  NotFoundError,
  nowIso,
  parseBooleanQuery,
  slugify,
  type PaginationMeta,
} from '@jobtrack/shared';
import { sha256Hex } from '@jobtrack/shared/crypto';
import type { DatabaseConnection, WhereCondition } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import { JobBookmarkRepository, JobRepository, SavedSearchRepository } from './job.repository.js';
import {
  normalizeAnnualSalary,
  type CreateJobInput,
  type JobRecord,
  type JobSearchQuery,
  type SavedSearchRecord,
  type UpdateJobInput,
} from './job.types.js';

export interface JobFacets {
  workModes: Record<string, number>;
  employmentTypes: Record<string, number>;
  experienceLevels: Record<string, number>;
  topSkills: Array<{ skill: string; count: number }>;
  salaryStats: { min: number; max: number; median: number };
}

export interface ScoredJobResult {
  job: JobRecord;
  relevanceScore: number;
}

export class JobSearchService {
  private readonly jobs: JobRepository;
  private readonly searches: SavedSearchRepository;
  private readonly bookmarks: JobBookmarkRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.jobs = new JobRepository(deps.db);
    this.searches = new SavedSearchRepository(deps.db);
    this.bookmarks = new JobBookmarkRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  createJob(principal: AuthPrincipal, input: CreateJobInput): JobRecord {
    this.rbac.assertPermission(principal, 'job:write');
    const fingerprint = this.computeFingerprint(
      input.companyName,
      input.title,
      input.location,
      input.externalId ?? null
    );
    const existing = this.jobs.findByFingerprint(fingerprint);
    if (existing) {
      return existing;
    }

    const now = nowIso();
    const id = generateSortableId('job');
    const job: JobRecord = {
      id,
      externalId: input.externalId ?? null,
      fingerprint,
      postedByUserId: principal.userId,
      organizationId: principal.organizationId ?? null,
      companyName: input.companyName,
      title: input.title,
      slug: `${slugify(`${input.companyName}-${input.title}`)}-${id.slice(-5).toLowerCase()}`,
      department: input.department ?? null,
      location: input.location,
      workMode: input.workMode,
      employmentType: input.employmentType,
      experienceLevel: input.experienceLevel,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      salaryCurrency: input.salaryCurrency,
      salaryPeriod: input.salaryPeriod,
      normalizedAnnualMin: normalizeAnnualSalary(input.salaryMin, input.salaryPeriod),
      normalizedAnnualMax: normalizeAnnualSalary(input.salaryMax, input.salaryPeriod),
      description: input.description,
      requirements: input.requirements,
      skills: input.skills,
      benefits: input.benefits,
      applyUrl: input.applyUrl ?? null,
      source: input.source,
      status: input.status,
      applicationDeadline: input.applicationDeadline ?? null,
      viewCount: 0,
      publishedAt: input.status === 'open' ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.create(job);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'create',
      entityType: 'job',
      entityId: job.id,
      organizationId: principal.organizationId,
      after: { title: job.title, companyName: job.companyName, status: job.status },
    });
    return job;
  }

  getJob(jobId: string, countView = false): JobRecord {
    const job = this.jobs.requireById(jobId);
    if (countView) {
      this.jobs.incrementViews(jobId);
      return this.jobs.requireById(jobId);
    }
    return job;
  }

  updateJob(principal: AuthPrincipal, jobId: string, patch: UpdateJobInput): JobRecord {
    this.rbac.assertPermission(principal, 'job:write');
    const current = this.jobs.requireById(jobId);
    this.rbac.assertResourceAccess(principal, {
      ownerUserId: current.postedByUserId,
      organizationId: current.organizationId,
    });

    const period = patch.salaryPeriod ?? current.salaryPeriod;
    const nextMin = patch.salaryMin !== undefined ? patch.salaryMin : current.salaryMin;
    const nextMax = patch.salaryMax !== undefined ? patch.salaryMax : current.salaryMax;
    const now = nowIso();

    this.jobs.updateById(jobId, {
      ...(patch.companyName !== undefined ? { company_name: patch.companyName } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.department !== undefined ? { department: patch.department } : {}),
      ...(patch.location !== undefined ? { location: patch.location } : {}),
      ...(patch.workMode !== undefined ? { work_mode: patch.workMode } : {}),
      ...(patch.employmentType !== undefined ? { employment_type: patch.employmentType } : {}),
      ...(patch.experienceLevel !== undefined ? { experience_level: patch.experienceLevel } : {}),
      ...(patch.salaryMin !== undefined ? { salary_min: patch.salaryMin } : {}),
      ...(patch.salaryMax !== undefined ? { salary_max: patch.salaryMax } : {}),
      ...(patch.salaryCurrency !== undefined ? { salary_currency: patch.salaryCurrency } : {}),
      ...(patch.salaryPeriod !== undefined ? { salary_period: patch.salaryPeriod } : {}),
      normalized_annual_min: normalizeAnnualSalary(nextMin, period),
      normalized_annual_max: normalizeAnnualSalary(nextMax, period),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.requirements !== undefined
        ? { requirements_json: JSON.stringify(patch.requirements) }
        : {}),
      ...(patch.skills !== undefined ? { skills_json: JSON.stringify(patch.skills) } : {}),
      ...(patch.benefits !== undefined ? { benefits_json: JSON.stringify(patch.benefits) } : {}),
      ...(patch.applyUrl !== undefined ? { apply_url: patch.applyUrl } : {}),
      ...(patch.status !== undefined
        ? {
            status: patch.status,
            published_at: patch.status === 'open' && !current.publishedAt ? now : current.publishedAt,
          }
        : {}),
      ...(patch.applicationDeadline !== undefined
        ? { application_deadline: patch.applicationDeadline }
        : {}),
      updated_at: now,
    });

    const updated = this.jobs.requireById(jobId);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'update',
      entityType: 'job',
      entityId: jobId,
      before: { status: current.status, title: current.title },
      after: { status: updated.status, title: updated.title },
    });
    return updated;
  }

  deleteJob(principal: AuthPrincipal, jobId: string): void {
    this.rbac.assertPermission(principal, 'job:write');
    const current = this.jobs.requireById(jobId);
    this.rbac.assertResourceAccess(principal, {
      ownerUserId: current.postedByUserId,
      organizationId: current.organizationId,
    });
    this.jobs.deleteById(jobId);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'delete',
      entityType: 'job',
      entityId: jobId,
    });
  }

  searchJobs(query: JobSearchQuery): {
    items: ScoredJobResult[];
    pagination: PaginationMeta;
    facets: JobFacets;
  } {
    const where: WhereCondition[] = [];
    if (query.status) {
      where.push({ column: 'status', op: 'eq', value: query.status });
    } else {
      where.push({ column: 'status', op: 'eq', value: 'open' });
    }
    if (query.workMode) {
      where.push({ column: 'work_mode', op: 'eq', value: query.workMode });
    }
    if (query.employmentType) {
      where.push({ column: 'employment_type', op: 'eq', value: query.employmentType });
    }
    if (query.experienceLevel) {
      where.push({ column: 'experience_level', op: 'eq', value: query.experienceLevel });
    }
    if (query.company) {
      where.push({ column: 'company_name', op: 'like', value: `%${query.company}%` });
    }
    if (query.location) {
      where.push({ column: 'location', op: 'like', value: `%${query.location}%` });
    }
    if (query.minSalaryAnnual !== undefined) {
      where.push({ column: 'normalized_annual_max', op: 'gte', value: query.minSalaryAnnual });
    }

    // Fetch matching SQL slice (up to 1000 for boolean DSL + facet computation)
    const rawList = this.jobs.list({
      where,
      page: 1,
      pageSize: 1000,
      sortBy: query.sortBy,
      sortDir: query.sortDir,
    });

    const boolAst = query.q ? parseBooleanQuery(query.q) : null;
    const positiveTerms = extractQueryTerms(boolAst);
    const skillFilter = query.skill?.trim().toLowerCase();

    const filtered: ScoredJobResult[] = [];
    for (const job of rawList.items) {
      if (skillFilter) {
        const hasSkill = job.skills.some((s) => s.toLowerCase().includes(skillFilter));
        if (!hasSkill) continue;
      }

      const haystack = [
        job.title,
        job.companyName,
        job.location,
        job.workMode,
        job.department ?? '',
        job.skills.join(' '),
        job.description,
      ].join(' ');

      if (!evaluateBooleanQuery(boolAst, haystack)) {
        continue;
      }

      const relevanceScore = this.computeRelevanceScore(job, positiveTerms);
      filtered.push({ job, relevanceScore });
    }

    if (positiveTerms.length > 0 && query.sortBy === 'published_at') {
      filtered.sort((a, b) => b.relevanceScore - a.relevanceScore);
    }

    const facets = this.computeFacets(filtered.map((f) => f.job));
    const pagination = buildPaginationMeta(query.page, query.pageSize, filtered.length);
    const start = (pagination.page - 1) * pagination.pageSize;
    const pageItems = filtered.slice(start, start + pagination.pageSize);

    return { items: pageItems, pagination, facets };
  }

  getTrendingJobs(limit = 10): JobRecord[] {
    const open = this.jobs.list({
      where: [{ column: 'status', op: 'eq', value: 'open' }],
      page: 1,
      pageSize: 200,
      sortBy: 'published_at',
      sortDir: 'desc',
    });
    return [...open.items]
      .sort((a, b) => b.viewCount - a.viewCount)
      .slice(0, Math.min(50, Math.max(1, limit)));
  }

  createSavedSearch(
    userId: string,
    input: {
      name: string;
      queryText: string;
      filters: Record<string, unknown>;
      alertFrequency: SavedSearchRecord['alertFrequency'];
    }
  ): SavedSearchRecord {
    const now = nowIso();
    const record: SavedSearchRecord = {
      id: generateSortableId('sch'),
      userId,
      name: input.name,
      queryText: input.queryText,
      filters: input.filters,
      alertFrequency: input.alertFrequency,
      lastRunAt: null,
      lastMatchCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    return this.searches.create(record);
  }

  listSavedSearches(userId: string): SavedSearchRecord[] {
    return this.searches.listByUser(userId);
  }

  runSavedSearch(userId: string, searchId: string): {
    search: SavedSearchRecord;
    matches: ScoredJobResult[];
    totalMatches: number;
  } {
    const saved = this.searches.requireById(searchId);
    if (saved.userId !== userId) {
      throw new NotFoundError('SavedSearch', searchId);
    }

    const result = this.searchJobs({
      q: saved.queryText || undefined,
      workMode: saved.filters.workMode as JobSearchQuery['workMode'],
      employmentType: saved.filters.employmentType as JobSearchQuery['employmentType'],
      experienceLevel: saved.filters.experienceLevel as JobSearchQuery['experienceLevel'],
      minSalaryAnnual:
        typeof saved.filters.minSalaryAnnual === 'number'
          ? saved.filters.minSalaryAnnual
          : undefined,
      location:
        typeof saved.filters.location === 'string' ? saved.filters.location : undefined,
      page: 1,
      pageSize: 50,
      sortBy: 'published_at',
      sortDir: 'desc',
    });

    const now = nowIso();
    this.searches.updateById(saved.id, {
      last_run_at: now,
      last_match_count: result.pagination.totalItems,
      updated_at: now,
    });

    return {
      search: this.searches.requireById(saved.id),
      matches: result.items,
      totalMatches: result.pagination.totalItems,
    };
  }

  deleteSavedSearch(userId: string, searchId: string): void {
    const saved = this.searches.requireById(searchId);
    if (saved.userId !== userId) {
      throw new NotFoundError('SavedSearch', searchId);
    }
    this.searches.deleteById(searchId);
  }

  bookmarkJob(userId: string, jobId: string, folder = 'default', notes: string | null = null): void {
    this.jobs.requireById(jobId);
    this.bookmarks.upsert(userId, jobId, folder, notes);
  }

  removeBookmark(userId: string, jobId: string): boolean {
    return this.bookmarks.remove(userId, jobId);
  }

  listBookmarkedJobs(userId: string): Array<{
    job: JobRecord;
    folder: string;
    notes: string | null;
    bookmarkedAt: string;
  }> {
    const entries = this.bookmarks.listJobIds(userId);
    const out: Array<{ job: JobRecord; folder: string; notes: string | null; bookmarkedAt: string }> = [];
    for (const entry of entries) {
      const job = this.jobs.findById(entry.jobId);
      if (job) {
        out.push({
          job,
          folder: entry.folder,
          notes: entry.notes,
          bookmarkedAt: entry.createdAt,
        });
      }
    }
    return out;
  }

  private computeFingerprint(
    companyName: string,
    title: string,
    location: string,
    externalId: string | null
  ): string {
    const raw = externalId
      ? `ext:${companyName.toLowerCase()}:${externalId.toLowerCase()}`
      : `int:${companyName.trim().toLowerCase()}:${title.trim().toLowerCase()}:${location.trim().toLowerCase()}`;
    return sha256Hex(raw);
  }

  private computeRelevanceScore(job: JobRecord, terms: readonly string[]): number {
    if (terms.length === 0) return 100;
    let score = 0;
    const titleLower = job.title.toLowerCase();
    const skillsLower = job.skills.map((s) => s.toLowerCase());
    const descLower = job.description.toLowerCase();

    for (const term of terms) {
      if (titleLower.includes(term)) score += 40;
      if (skillsLower.some((s) => s.includes(term))) score += 30;
      if (job.companyName.toLowerCase().includes(term)) score += 20;
      if (descLower.includes(term)) score += 10;
    }
    return Math.min(100, Math.round(score / terms.length));
  }

  private computeFacets(jobs: readonly JobRecord[]): JobFacets {
    const workModes: Record<string, number> = {};
    const employmentTypes: Record<string, number> = {};
    const experienceLevels: Record<string, number> = {};
    const skillCounts = new Map<string, number>();
    const salaries: number[] = [];

    for (const job of jobs) {
      workModes[job.workMode] = (workModes[job.workMode] ?? 0) + 1;
      employmentTypes[job.employmentType] = (employmentTypes[job.employmentType] ?? 0) + 1;
      experienceLevels[job.experienceLevel] = (experienceLevels[job.experienceLevel] ?? 0) + 1;

      for (const skill of job.skills) {
        skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
      }

      if (job.normalizedAnnualMax !== null) {
        salaries.push(job.normalizedAnnualMax);
      } else if (job.normalizedAnnualMin !== null) {
        salaries.push(job.normalizedAnnualMin);
      }
    }

    salaries.sort((a, b) => a - b);
    const mid = Math.floor(salaries.length / 2);
    const median =
      salaries.length === 0
        ? 0
        : salaries.length % 2 === 1
          ? salaries[mid]!
          : Math.round((salaries[mid - 1]! + salaries[mid]!) / 2);

    const topSkills = [...skillCounts.entries()]
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    return {
      workModes,
      employmentTypes,
      experienceLevels,
      topSkills,
      salaryStats: {
        min: salaries[0] ?? 0,
        max: salaries[salaries.length - 1] ?? 0,
        median,
      },
    };
  }
}
