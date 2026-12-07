import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  CompanyRecord,
  CompanyReviewRecord,
  OutreachLogRecord,
  RecruiterCandidateReviewRecord,
  RecruiterContactRecord,
} from './company.types.js';

interface CompanyRow extends Record<string, SqlParam> {
  id: string;
  user_id: string | null;
  name: string;
  slug: string;
  industry: string;
  size_band: string;
  headquarters: string | null;
  website_url: string | null;
  careers_url: string | null;
  tech_stack_json: string;
  culture_notes: string;
  is_watchlisted: number;
  priority_tier: string;
  created_at: string;
  updated_at: string;
}

export class CompanyRepository extends BaseRepository<CompanyRecord, CompanyRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'companies',
      entityName: 'Company',
      columns: [
        'id',
        'user_id',
        'name',
        'slug',
        'industry',
        'size_band',
        'headquarters',
        'website_url',
        'careers_url',
        'tech_stack_json',
        'culture_notes',
        'is_watchlisted',
        'priority_tier',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        name: r.name,
        slug: r.slug,
        industry: r.industry,
        sizeBand: r.size_band as CompanyRecord['sizeBand'],
        headquarters: r.headquarters,
        websiteUrl: r.website_url,
        careersUrl: r.careers_url,
        techStack: JSON.parse(r.tech_stack_json) as string[],
        cultureNotes: r.culture_notes,
        isWatchlisted: Boolean(r.is_watchlisted),
        priorityTier: r.priority_tier as CompanyRecord['priorityTier'],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: CompanyRecord): CompanyRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      name: rec.name,
      slug: rec.slug,
      industry: rec.industry,
      size_band: rec.sizeBand,
      headquarters: rec.headquarters,
      website_url: rec.websiteUrl,
      careers_url: rec.careersUrl,
      tech_stack_json: JSON.stringify(rec.techStack),
      culture_notes: rec.cultureNotes,
      is_watchlisted: rec.isWatchlisted ? 1 : 0,
      priority_tier: rec.priorityTier,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  findBySlug(slug: string): CompanyRecord | null {
    const row = this.db.get<CompanyRow>(
      `SELECT ${this.selectColumnsSql} FROM companies WHERE slug = ? LIMIT 1;`,
      [slug]
    );
    return row ? this.mapRow(row) : null;
  }
}

interface CompanyReviewRow extends Record<string, SqlParam> {
  id: string;
  company_id: string;
  user_id: string;
  culture_rating: number;
  compensation_rating: number;
  work_life_rating: number;
  growth_rating: number;
  pros: string;
  cons: string;
  interview_difficulty: string;
  created_at: string;
}

export class CompanyReviewRepository extends BaseRepository<CompanyReviewRecord, CompanyReviewRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'company_reviews',
      entityName: 'CompanyReview',
      columns: [
        'id',
        'company_id',
        'user_id',
        'culture_rating',
        'compensation_rating',
        'work_life_rating',
        'growth_rating',
        'pros',
        'cons',
        'interview_difficulty',
        'created_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        companyId: r.company_id,
        userId: r.user_id,
        cultureRating: r.culture_rating,
        compensationRating: r.compensation_rating,
        workLifeRating: r.work_life_rating,
        growthRating: r.growth_rating,
        pros: r.pros,
        cons: r.cons,
        interviewDifficulty: r.interview_difficulty as CompanyReviewRecord['interviewDifficulty'],
        createdAt: r.created_at,
      }),
    });
  }

  create(rec: CompanyReviewRecord): CompanyReviewRecord {
    this.insertRow({
      id: rec.id,
      company_id: rec.companyId,
      user_id: rec.userId,
      culture_rating: rec.cultureRating,
      compensation_rating: rec.compensationRating,
      work_life_rating: rec.workLifeRating,
      growth_rating: rec.growthRating,
      pros: rec.pros,
      cons: rec.cons,
      interview_difficulty: rec.interviewDifficulty,
      created_at: rec.createdAt,
    });
    return rec;
  }

  listByCompany(companyId: string): CompanyReviewRecord[] {
    const rows = this.db.all<CompanyReviewRow>(
      `SELECT ${this.selectColumnsSql} FROM company_reviews WHERE company_id = ? ORDER BY created_at DESC;`,
      [companyId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface RecruiterRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  company_id: string | null;
  company_name: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  title: string | null;
  relationship_strength: string;
  next_follow_up_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export class RecruiterContactRepository extends BaseRepository<RecruiterContactRecord, RecruiterRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'recruiter_contacts',
      entityName: 'RecruiterContact',
      columns: [
        'id',
        'user_id',
        'company_id',
        'company_name',
        'full_name',
        'email',
        'phone',
        'linkedin_url',
        'title',
        'relationship_strength',
        'next_follow_up_at',
        'notes',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        companyId: r.company_id,
        companyName: r.company_name,
        fullName: r.full_name,
        email: r.email,
        phone: r.phone,
        linkedinUrl: r.linkedin_url,
        title: r.title,
        relationshipStrength: r.relationship_strength as RecruiterContactRecord['relationshipStrength'],
        nextFollowUpAt: r.next_follow_up_at,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: RecruiterContactRecord): RecruiterContactRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      company_id: rec.companyId,
      company_name: rec.companyName,
      full_name: rec.fullName,
      email: rec.email,
      phone: rec.phone,
      linkedin_url: rec.linkedinUrl,
      title: rec.title,
      relationship_strength: rec.relationshipStrength,
      next_follow_up_at: rec.nextFollowUpAt,
      notes: rec.notes,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }
}

interface OutreachRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  recruiter_id: string;
  channel: string;
  subject: string;
  message_body: string;
  response_received: number;
  sent_at: string;
  replied_at: string | null;
}

export class OutreachLogRepository extends BaseRepository<OutreachLogRecord, OutreachRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'outreach_logs',
      entityName: 'OutreachLog',
      defaultSortColumn: 'sent_at',
      columns: [
        'id',
        'user_id',
        'recruiter_id',
        'channel',
        'subject',
        'message_body',
        'response_received',
        'sent_at',
        'replied_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        recruiterId: r.recruiter_id,
        channel: r.channel as OutreachLogRecord['channel'],
        subject: r.subject,
        messageBody: r.message_body,
        responseReceived: Boolean(r.response_received),
        sentAt: r.sent_at,
        repliedAt: r.replied_at,
      }),
    });
  }

  create(rec: OutreachLogRecord): OutreachLogRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      recruiter_id: rec.recruiterId,
      channel: rec.channel,
      subject: rec.subject,
      message_body: rec.messageBody,
      response_received: rec.responseReceived ? 1 : 0,
      sent_at: rec.sentAt,
      replied_at: rec.repliedAt,
    });
    return rec;
  }

  listByRecruiter(recruiterId: string): OutreachLogRecord[] {
    const rows = this.db.all<OutreachRow>(
      `SELECT ${this.selectColumnsSql} FROM outreach_logs WHERE recruiter_id = ? ORDER BY sent_at DESC;`,
      [recruiterId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface CandidateReviewRow extends Record<string, SqlParam> {
  id: string;
  job_id: string;
  candidate_user_id: string;
  reviewer_user_id: string;
  stage: string;
  rating: number | null;
  feedback: string;
  created_at: string;
  updated_at: string;
}

export class RecruiterCandidateReviewRepository extends BaseRepository<
  RecruiterCandidateReviewRecord,
  CandidateReviewRow
> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'recruiter_candidate_reviews',
      entityName: 'RecruiterCandidateReview',
      columns: [
        'id',
        'job_id',
        'candidate_user_id',
        'reviewer_user_id',
        'stage',
        'rating',
        'feedback',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        jobId: r.job_id,
        candidateUserId: r.candidate_user_id,
        reviewerUserId: r.reviewer_user_id,
        stage: r.stage as RecruiterCandidateReviewRecord['stage'],
        rating: r.rating,
        feedback: r.feedback,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  upsert(rec: RecruiterCandidateReviewRecord): RecruiterCandidateReviewRecord {
    this.db.run(
      `INSERT INTO recruiter_candidate_reviews (id, job_id, candidate_user_id, reviewer_user_id, stage, rating, feedback, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(job_id, candidate_user_id) DO UPDATE SET
         reviewer_user_id = excluded.reviewer_user_id,
         stage = excluded.stage,
         rating = excluded.rating,
         feedback = excluded.feedback,
         updated_at = excluded.updated_at;`,
      [
        rec.id,
        rec.jobId,
        rec.candidateUserId,
        rec.reviewerUserId,
        rec.stage,
        rec.rating,
        rec.feedback,
        rec.createdAt,
        rec.updatedAt,
      ]
    );
    const row = this.db.get<CandidateReviewRow>(
      `SELECT ${this.selectColumnsSql} FROM recruiter_candidate_reviews WHERE job_id = ? AND candidate_user_id = ? LIMIT 1;`,
      [rec.jobId, rec.candidateUserId]
    );
    return this.mapRow(row!);
  }

  listByJob(jobId: string): RecruiterCandidateReviewRecord[] {
    const rows = this.db.all<CandidateReviewRow>(
      `SELECT ${this.selectColumnsSql} FROM recruiter_candidate_reviews WHERE job_id = ? ORDER BY updated_at DESC;`,
      [jobId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
