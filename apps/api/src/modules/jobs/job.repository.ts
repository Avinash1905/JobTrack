import type {
  CurrencyCode,
  EmploymentType,
  ExperienceLevel,
  WorkMode,
} from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type { JobRecord, JobStatus, SalaryPeriod, SavedSearchRecord } from './job.types.js';

interface JobRow extends Record<string, SqlParam> {
  id: string;
  external_id: string | null;
  fingerprint: string;
  posted_by_user_id: string | null;
  organization_id: string | null;
  company_name: string;
  title: string;
  slug: string;
  department: string | null;
  location: string;
  work_mode: string;
  employment_type: string;
  experience_level: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  salary_period: string;
  normalized_annual_min: number | null;
  normalized_annual_max: number | null;
  description: string;
  requirements_json: string;
  skills_json: string;
  benefits_json: string;
  apply_url: string | null;
  source: string;
  status: string;
  application_deadline: string | null;
  view_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export class JobRepository extends BaseRepository<JobRecord, JobRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'jobs',
      entityName: 'Job',
      defaultSortColumn: 'published_at',
      columns: [
        'id',
        'external_id',
        'fingerprint',
        'posted_by_user_id',
        'organization_id',
        'company_name',
        'title',
        'slug',
        'department',
        'location',
        'work_mode',
        'employment_type',
        'experience_level',
        'salary_min',
        'salary_max',
        'salary_currency',
        'salary_period',
        'normalized_annual_min',
        'normalized_annual_max',
        'description',
        'requirements_json',
        'skills_json',
        'benefits_json',
        'apply_url',
        'source',
        'status',
        'application_deadline',
        'view_count',
        'published_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        externalId: row.external_id,
        fingerprint: row.fingerprint,
        postedByUserId: row.posted_by_user_id,
        organizationId: row.organization_id,
        companyName: row.company_name,
        title: row.title,
        slug: row.slug,
        department: row.department,
        location: row.location,
        workMode: row.work_mode as WorkMode,
        employmentType: row.employment_type as EmploymentType,
        experienceLevel: row.experience_level as ExperienceLevel,
        salaryMin: row.salary_min,
        salaryMax: row.salary_max,
        salaryCurrency: row.salary_currency as CurrencyCode,
        salaryPeriod: row.salary_period as SalaryPeriod,
        normalizedAnnualMin: row.normalized_annual_min,
        normalizedAnnualMax: row.normalized_annual_max,
        description: row.description,
        requirements: JSON.parse(row.requirements_json) as string[],
        skills: JSON.parse(row.skills_json) as string[],
        benefits: JSON.parse(row.benefits_json) as string[],
        applyUrl: row.apply_url,
        source: row.source,
        status: row.status as JobStatus,
        applicationDeadline: row.application_deadline,
        viewCount: row.view_count,
        publishedAt: row.published_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  findByFingerprint(fingerprint: string): JobRecord | null {
    const row = this.db.get<JobRow>(
      `SELECT ${this.selectColumnsSql} FROM jobs WHERE fingerprint = ? LIMIT 1;`,
      [fingerprint]
    );
    return row ? this.mapRow(row) : null;
  }

  create(job: JobRecord): JobRecord {
    this.insertRow({
      id: job.id,
      external_id: job.externalId,
      fingerprint: job.fingerprint,
      posted_by_user_id: job.postedByUserId,
      organization_id: job.organizationId,
      company_name: job.companyName,
      title: job.title,
      slug: job.slug,
      department: job.department,
      location: job.location,
      work_mode: job.workMode,
      employment_type: job.employmentType,
      experience_level: job.experienceLevel,
      salary_min: job.salaryMin,
      salary_max: job.salaryMax,
      salary_currency: job.salaryCurrency,
      salary_period: job.salaryPeriod,
      normalized_annual_min: job.normalizedAnnualMin,
      normalized_annual_max: job.normalizedAnnualMax,
      description: job.description,
      requirements_json: JSON.stringify(job.requirements),
      skills_json: JSON.stringify(job.skills),
      benefits_json: JSON.stringify(job.benefits),
      apply_url: job.applyUrl,
      source: job.source,
      status: job.status,
      application_deadline: job.applicationDeadline,
      view_count: job.viewCount,
      published_at: job.publishedAt,
      created_at: job.createdAt,
      updated_at: job.updatedAt,
    });
    return job;
  }

  incrementViews(jobId: string): void {
    this.db.run('UPDATE jobs SET view_count = view_count + 1 WHERE id = ?;', [jobId]);
  }
}

interface SavedSearchRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  name: string;
  query_text: string;
  filters_json: string;
  alert_frequency: string;
  last_run_at: string | null;
  last_match_count: number;
  created_at: string;
  updated_at: string;
}

export class SavedSearchRepository extends BaseRepository<SavedSearchRecord, SavedSearchRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'saved_searches',
      entityName: 'SavedSearch',
      columns: [
        'id',
        'user_id',
        'name',
        'query_text',
        'filters_json',
        'alert_frequency',
        'last_run_at',
        'last_match_count',
        'created_at',
        'updated_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        name: row.name,
        queryText: row.query_text,
        filters: JSON.parse(row.filters_json) as Record<string, unknown>,
        alertFrequency: row.alert_frequency as SavedSearchRecord['alertFrequency'],
        lastRunAt: row.last_run_at,
        lastMatchCount: row.last_match_count,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  create(record: SavedSearchRecord): SavedSearchRecord {
    this.insertRow({
      id: record.id,
      user_id: record.userId,
      name: record.name,
      query_text: record.queryText,
      filters_json: JSON.stringify(record.filters),
      alert_frequency: record.alertFrequency,
      last_run_at: record.lastRunAt,
      last_match_count: record.lastMatchCount,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    return record;
  }

  listByUser(userId: string): SavedSearchRecord[] {
    const rows = this.db.all<SavedSearchRow>(
      `SELECT ${this.selectColumnsSql} FROM saved_searches WHERE user_id = ? ORDER BY created_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

export class JobBookmarkRepository {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  upsert(userId: string, jobId: string, folder = 'default', notes: string | null = null): void {
    this.db.run(
      `INSERT INTO job_bookmarks (user_id, job_id, folder, notes, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, job_id) DO UPDATE SET folder = excluded.folder, notes = excluded.notes;`,
      [userId, jobId, folder, notes, new Date().toISOString()]
    );
  }

  remove(userId: string, jobId: string): boolean {
    const res = this.db.run('DELETE FROM job_bookmarks WHERE user_id = ? AND job_id = ?;', [
      userId,
      jobId,
    ]);
    return Number(res.changes) > 0;
  }

  listJobIds(userId: string): Array<{ jobId: string; folder: string; notes: string | null; createdAt: string }> {
    const rows = this.db.all<{ job_id: string; folder: string; notes: string | null; created_at: string }>(
      'SELECT job_id, folder, notes, created_at FROM job_bookmarks WHERE user_id = ? ORDER BY created_at DESC;',
      [userId]
    );
    return rows.map((r) => ({
      jobId: r.job_id,
      folder: r.folder,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }
}
