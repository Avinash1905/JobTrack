import { generateSortableId, NotFoundError, nowIso, slugify } from '@jobtrack/shared';
import type { DatabaseConnection, WhereCondition } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import { JobRepository } from '../jobs/job.repository.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  CompanyRepository,
  CompanyReviewRepository,
  OutreachLogRepository,
  RecruiterCandidateReviewRepository,
  RecruiterContactRepository,
} from './company.repository.js';
import type {
  CompanyRecord,
  CompanyReviewRecord,
  OutreachLogRecord,
  RecruiterCandidateReviewRecord,
  RecruiterContactRecord,
} from './company.types.js';

export interface CompanyRatingSummary {
  company: CompanyRecord;
  reviewCount: number;
  avgCulture: number;
  avgCompensation: number;
  avgWorkLife: number;
  avgGrowth: number;
  overallAverage: number;
}

export class CompanyCrmService {
  private readonly companies: CompanyRepository;
  private readonly reviews: CompanyReviewRepository;
  private readonly recruiters: RecruiterContactRepository;
  private readonly outreach: OutreachLogRepository;
  private readonly candidateReviews: RecruiterCandidateReviewRepository;
  private readonly jobs: JobRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.companies = new CompanyRepository(deps.db);
    this.reviews = new CompanyReviewRepository(deps.db);
    this.recruiters = new RecruiterContactRepository(deps.db);
    this.outreach = new OutreachLogRepository(deps.db);
    this.candidateReviews = new RecruiterCandidateReviewRepository(deps.db);
    this.jobs = new JobRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  createCompany(
    principal: AuthPrincipal,
    input: {
      name: string;
      industry: string;
      sizeBand: CompanyRecord['sizeBand'];
      headquarters?: string;
      websiteUrl?: string;
      careersUrl?: string;
      techStack: string[];
      cultureNotes: string;
      isWatchlisted: boolean;
      priorityTier: CompanyRecord['priorityTier'];
    }
  ): CompanyRecord {
    this.rbac.assertPermission(principal, 'company:write');
    const now = nowIso();
    const id = generateSortableId('cmp');
    const slug = `${slugify(input.name)}-${id.slice(-5).toLowerCase()}`;

    const record: CompanyRecord = {
      id,
      userId: principal.userId,
      name: input.name,
      slug,
      industry: input.industry,
      sizeBand: input.sizeBand,
      headquarters: input.headquarters ?? null,
      websiteUrl: input.websiteUrl ?? null,
      careersUrl: input.careersUrl ?? null,
      techStack: input.techStack,
      cultureNotes: input.cultureNotes,
      isWatchlisted: input.isWatchlisted,
      priorityTier: input.priorityTier,
      createdAt: now,
      updatedAt: now,
    };
    return this.companies.create(record);
  }

  listCompanies(filters: { industry?: string; watchlisted?: boolean; page?: number; pageSize?: number }) {
    const where: WhereCondition[] = [];
    if (filters.industry) where.push({ column: 'industry', op: 'like', value: `%${filters.industry}%` });
    if (filters.watchlisted !== undefined) {
      where.push({ column: 'is_watchlisted', op: 'eq', value: filters.watchlisted ? 1 : 0 });
    }
    return this.companies.list({ where, page: filters.page, pageSize: filters.pageSize });
  }

  addCompanyReview(
    principal: AuthPrincipal,
    companyId: string,
    input: {
      cultureRating: number;
      compensationRating: number;
      workLifeRating: number;
      growthRating: number;
      pros: string;
      cons: string;
      interviewDifficulty: CompanyReviewRecord['interviewDifficulty'];
    }
  ): CompanyRatingSummary {
    this.rbac.assertPermission(principal, 'company:write');
    this.companies.requireById(companyId);

    this.reviews.create({
      id: generateSortableId('evt'),
      companyId,
      userId: principal.userId,
      cultureRating: input.cultureRating,
      compensationRating: input.compensationRating,
      workLifeRating: input.workLifeRating,
      growthRating: input.growthRating,
      pros: input.pros,
      cons: input.cons,
      interviewDifficulty: input.interviewDifficulty,
      createdAt: nowIso(),
    });

    return this.getCompanySummary(companyId);
  }

  getCompanySummary(companyId: string): CompanyRatingSummary {
    const company = this.companies.requireById(companyId);
    const list = this.reviews.listByCompany(companyId);
    if (list.length === 0) {
      return {
        company,
        reviewCount: 0,
        avgCulture: 0,
        avgCompensation: 0,
        avgWorkLife: 0,
        avgGrowth: 0,
        overallAverage: 0,
      };
    }

    const avg = (fn: (r: CompanyReviewRecord) => number) =>
      Number((list.reduce((s, r) => s + fn(r), 0) / list.length).toFixed(2));

    const avgCulture = avg((r) => r.cultureRating);
    const avgCompensation = avg((r) => r.compensationRating);
    const avgWorkLife = avg((r) => r.workLifeRating);
    const avgGrowth = avg((r) => r.growthRating);
    const overallAverage = Number(
      ((avgCulture + avgCompensation + avgWorkLife + avgGrowth) / 4).toFixed(2)
    );

    return {
      company,
      reviewCount: list.length,
      avgCulture,
      avgCompensation,
      avgWorkLife,
      avgGrowth,
      overallAverage,
    };
  }

  addRecruiterContact(
    principal: AuthPrincipal,
    input: {
      companyId?: string;
      companyName: string;
      fullName: string;
      email?: string;
      phone?: string;
      linkedinUrl?: string;
      title?: string;
      relationshipStrength: RecruiterContactRecord['relationshipStrength'];
      nextFollowUpAt?: string;
      notes: string;
    }
  ): RecruiterContactRecord {
    this.rbac.assertPermission(principal, 'company:write');
    const now = nowIso();
    return this.recruiters.create({
      id: generateSortableId('rec'),
      userId: principal.userId,
      companyId: input.companyId ?? null,
      companyName: input.companyName,
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      linkedinUrl: input.linkedinUrl ?? null,
      title: input.title ?? null,
      relationshipStrength: input.relationshipStrength,
      nextFollowUpAt: input.nextFollowUpAt ?? null,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    });
  }

  listRecruiterContacts(principal: AuthPrincipal) {
    this.rbac.assertPermission(principal, 'company:read');
    return this.recruiters.list({
      where: [{ column: 'user_id', op: 'eq', value: principal.userId }],
      page: 1,
      pageSize: 100,
    }).items;
  }

  logOutreach(
    principal: AuthPrincipal,
    recruiterId: string,
    input: {
      channel: OutreachLogRecord['channel'];
      subject: string;
      messageBody: string;
    }
  ): OutreachLogRecord {
    this.rbac.assertPermission(principal, 'company:write');
    const recruiter = this.recruiters.requireById(recruiterId);
    if (recruiter.userId !== principal.userId) {
      throw new NotFoundError('RecruiterContact', recruiterId);
    }
    return this.outreach.create({
      id: generateSortableId('out'),
      userId: principal.userId,
      recruiterId,
      channel: input.channel,
      subject: input.subject,
      messageBody: input.messageBody,
      responseReceived: false,
      sentAt: nowIso(),
      repliedAt: null,
    });
  }

  markOutreachReplied(principal: AuthPrincipal, outreachId: string): OutreachLogRecord {
    const entry = this.outreach.requireById(outreachId);
    if (entry.userId !== principal.userId) {
      throw new NotFoundError('OutreachLog', outreachId);
    }
    this.outreach.updateById(outreachId, {
      response_received: 1,
      replied_at: nowIso(),
    });
    return this.outreach.requireById(outreachId);
  }

  reviewCandidateForJob(
    principal: AuthPrincipal,
    input: {
      jobId: string;
      candidateUserId: string;
      stage: RecruiterCandidateReviewRecord['stage'];
      rating?: number;
      feedback: string;
    }
  ): RecruiterCandidateReviewRecord {
    this.rbac.assertPermission(principal, 'application:review');
    const job = this.jobs.requireById(input.jobId);
    this.rbac.assertResourceAccess(principal, {
      ownerUserId: job.postedByUserId,
      organizationId: job.organizationId,
    });

    const now = nowIso();
    const record = this.candidateReviews.upsert({
      id: generateSortableId('evt'),
      jobId: input.jobId,
      candidateUserId: input.candidateUserId,
      reviewerUserId: principal.userId,
      stage: input.stage,
      rating: input.rating ?? null,
      feedback: input.feedback,
      createdAt: now,
      updatedAt: now,
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'stage_changed',
      entityType: 'recruiter_candidate_review',
      entityId: record.id,
      after: { jobId: input.jobId, candidateUserId: input.candidateUserId, stage: input.stage },
    });

    return record;
  }

  listJobCandidates(principal: AuthPrincipal, jobId: string): RecruiterCandidateReviewRecord[] {
    this.rbac.assertPermission(principal, 'application:review');
    const job = this.jobs.requireById(jobId);
    this.rbac.assertResourceAccess(principal, {
      ownerUserId: job.postedByUserId,
      organizationId: job.organizationId,
    });
    return this.candidateReviews.listByJob(jobId);
  }
}
