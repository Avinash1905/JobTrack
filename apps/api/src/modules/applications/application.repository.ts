import type {
  ApplicationPriority,
  ApplicationStatus,
  CurrencyCode,
  WorkMode,
} from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  ApplicationEventRecord,
  ApplicationNoteRecord,
  ApplicationRecord,
  PipelineStageRecord,
  ReferralRecord,
} from './application.types.js';

interface ApplicationRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  job_id: string | null;
  resume_id: string | null;
  company_name: string;
  job_title: string;
  job_url: string | null;
  location: string | null;
  work_mode: string;
  employment_type: string;
  status: string;
  stage_key: string;
  priority: string;
  source: string;
  expected_salary: number | null;
  offered_salary: number | null;
  currency: string;
  match_score: number | null;
  applied_at: string | null;
  deadline_at: string | null;
  follow_up_at: string | null;
  stage_entered_at: string;
  archived_at: string | null;
  tags_json: string;
  custom_fields_json: string;
  created_at: string;
  updated_at: string;
}

export class ApplicationRepository extends BaseRepository<ApplicationRecord, ApplicationRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'applications',
      entityName: 'Application',
      columns: [
        'id',
        'user_id',
        'job_id',
        'resume_id',
        'company_name',
        'job_title',
        'job_url',
        'location',
        'work_mode',
        'employment_type',
        'status',
        'stage_key',
        'priority',
        'source',
        'expected_salary',
        'offered_salary',
        'currency',
        'match_score',
        'applied_at',
        'deadline_at',
        'follow_up_at',
        'stage_entered_at',
        'archived_at',
        'tags_json',
        'custom_fields_json',
        'created_at',
        'updated_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        jobId: row.job_id,
        resumeId: row.resume_id,
        companyName: row.company_name,
        jobTitle: row.job_title,
        jobUrl: row.job_url,
        location: row.location,
        workMode: row.work_mode as WorkMode,
        employmentType: row.employment_type,
        status: row.status as ApplicationStatus,
        stageKey: row.stage_key,
        priority: row.priority as ApplicationPriority,
        source: row.source,
        expectedSalary: row.expected_salary,
        offeredSalary: row.offered_salary,
        currency: row.currency as CurrencyCode,
        matchScore: row.match_score,
        appliedAt: row.applied_at,
        deadlineAt: row.deadline_at,
        followUpAt: row.follow_up_at,
        stageEnteredAt: row.stage_entered_at,
        archivedAt: row.archived_at,
        tags: JSON.parse(row.tags_json) as string[],
        customFields: JSON.parse(row.custom_fields_json) as Record<string, unknown>,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  create(app: ApplicationRecord): ApplicationRecord {
    this.insertRow({
      id: app.id,
      user_id: app.userId,
      job_id: app.jobId,
      resume_id: app.resumeId,
      company_name: app.companyName,
      job_title: app.jobTitle,
      job_url: app.jobUrl,
      location: app.location,
      work_mode: app.workMode,
      employment_type: app.employmentType,
      status: app.status,
      stage_key: app.stageKey,
      priority: app.priority,
      source: app.source,
      expected_salary: app.expectedSalary,
      offered_salary: app.offeredSalary,
      currency: app.currency,
      match_score: app.matchScore,
      applied_at: app.appliedAt,
      deadline_at: app.deadlineAt,
      follow_up_at: app.followUpAt,
      stage_entered_at: app.stageEnteredAt,
      archived_at: app.archivedAt,
      tags_json: JSON.stringify(app.tags),
      custom_fields_json: JSON.stringify(app.customFields),
      created_at: app.createdAt,
      updated_at: app.updatedAt,
    });
    return app;
  }

  countByStage(userId: string): Record<string, number> {
    const rows = this.db.all<{ stage_key: string; cnt: number }>(
      'SELECT stage_key, COUNT(*) AS cnt FROM applications WHERE user_id = ? AND archived_at IS NULL GROUP BY stage_key;',
      [userId]
    );
    const out: Record<string, number> = {};
    for (const r of rows) {
      out[r.stage_key] = Number(r.cnt);
    }
    return out;
  }
}

interface StageRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  key: string;
  label: string;
  sort_order: number;
  wip_limit: number | null;
  sla_days: number | null;
  color: string;
  is_terminal: number;
  created_at: string;
}

export class PipelineStageRepository extends BaseRepository<PipelineStageRecord, StageRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'pipeline_stages',
      entityName: 'PipelineStage',
      defaultSortColumn: 'sort_order',
      columns: [
        'id',
        'user_id',
        'key',
        'label',
        'sort_order',
        'wip_limit',
        'sla_days',
        'color',
        'is_terminal',
        'created_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        key: row.key,
        label: row.label,
        sortOrder: row.sort_order,
        wipLimit: row.wip_limit,
        slaDays: row.sla_days,
        color: row.color,
        isTerminal: Boolean(row.is_terminal),
        createdAt: row.created_at,
      }),
    });
  }

  listByUser(userId: string): PipelineStageRecord[] {
    const rows = this.db.all<StageRow>(
      `SELECT ${this.selectColumnsSql} FROM pipeline_stages WHERE user_id = ? ORDER BY sort_order ASC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }

  create(stage: PipelineStageRecord): PipelineStageRecord {
    this.insertRow({
      id: stage.id,
      user_id: stage.userId,
      key: stage.key,
      label: stage.label,
      sort_order: stage.sortOrder,
      wip_limit: stage.wipLimit,
      sla_days: stage.slaDays,
      color: stage.color,
      is_terminal: stage.isTerminal ? 1 : 0,
      created_at: stage.createdAt,
    });
    return stage;
  }
}

interface NoteRow extends Record<string, SqlParam> {
  id: string;
  application_id: string;
  user_id: string;
  category: string;
  content: string;
  is_pinned: number;
  created_at: string;
  updated_at: string;
}

export class ApplicationNoteRepository extends BaseRepository<ApplicationNoteRecord, NoteRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'application_notes',
      entityName: 'ApplicationNote',
      columns: ['id', 'application_id', 'user_id', 'category', 'content', 'is_pinned', 'created_at', 'updated_at'],
      mapRow: (row) => ({
        id: row.id,
        applicationId: row.application_id,
        userId: row.user_id,
        category: row.category as ApplicationNoteRecord['category'],
        content: row.content,
        isPinned: Boolean(row.is_pinned),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  create(note: ApplicationNoteRecord): ApplicationNoteRecord {
    this.insertRow({
      id: note.id,
      application_id: note.applicationId,
      user_id: note.userId,
      category: note.category,
      content: note.content,
      is_pinned: note.isPinned ? 1 : 0,
      created_at: note.createdAt,
      updated_at: note.updatedAt,
    });
    return note;
  }

  listByApplication(applicationId: string): ApplicationNoteRecord[] {
    const rows = this.db.all<NoteRow>(
      `SELECT ${this.selectColumnsSql} FROM application_notes WHERE application_id = ? ORDER BY is_pinned DESC, created_at DESC;`,
      [applicationId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface EventRow extends Record<string, SqlParam> {
  id: string;
  application_id: string;
  user_id: string;
  event_type: string;
  from_stage: string | null;
  to_stage: string | null;
  summary: string;
  metadata_json: string;
  occurred_at: string;
}

export class ApplicationEventRepository extends BaseRepository<ApplicationEventRecord, EventRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'application_events',
      entityName: 'ApplicationEvent',
      defaultSortColumn: 'occurred_at',
      columns: ['id', 'application_id', 'user_id', 'event_type', 'from_stage', 'to_stage', 'summary', 'metadata_json', 'occurred_at'],
      mapRow: (row) => ({
        id: row.id,
        applicationId: row.application_id,
        userId: row.user_id,
        eventType: row.event_type,
        fromStage: row.from_stage,
        toStage: row.to_stage,
        summary: row.summary,
        metadata: JSON.parse(row.metadata_json) as Record<string, unknown>,
        occurredAt: row.occurred_at,
      }),
    });
  }

  create(event: ApplicationEventRecord): ApplicationEventRecord {
    this.insertRow({
      id: event.id,
      application_id: event.applicationId,
      user_id: event.userId,
      event_type: event.eventType,
      from_stage: event.fromStage,
      to_stage: event.toStage,
      summary: event.summary,
      metadata_json: JSON.stringify(event.metadata),
      occurred_at: event.occurredAt,
    });
    return event;
  }

  listByApplication(applicationId: string): ApplicationEventRecord[] {
    const rows = this.db.all<EventRow>(
      `SELECT ${this.selectColumnsSql} FROM application_events WHERE application_id = ? ORDER BY occurred_at DESC;`,
      [applicationId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface ReferralRow extends Record<string, SqlParam> {
  id: string;
  application_id: string;
  user_id: string;
  referrer_name: string;
  referrer_email: string | null;
  referrer_role: string | null;
  relationship: string | null;
  status: string;
  requested_at: string | null;
  submitted_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export class ReferralRepository extends BaseRepository<ReferralRecord, ReferralRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'application_referrals',
      entityName: 'ApplicationReferral',
      columns: [
        'id',
        'application_id',
        'user_id',
        'referrer_name',
        'referrer_email',
        'referrer_role',
        'relationship',
        'status',
        'requested_at',
        'submitted_at',
        'notes',
        'created_at',
        'updated_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        applicationId: row.application_id,
        userId: row.user_id,
        referrerName: row.referrer_name,
        referrerEmail: row.referrer_email,
        referrerRole: row.referrer_role,
        relationship: row.relationship,
        status: row.status as ReferralRecord['status'],
        requestedAt: row.requested_at,
        submittedAt: row.submitted_at,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  create(ref: ReferralRecord): ReferralRecord {
    this.insertRow({
      id: ref.id,
      application_id: ref.applicationId,
      user_id: ref.userId,
      referrer_name: ref.referrerName,
      referrer_email: ref.referrerEmail,
      referrer_role: ref.referrerRole,
      relationship: ref.relationship,
      status: ref.status,
      requested_at: ref.requestedAt,
      submitted_at: ref.submittedAt,
      notes: ref.notes,
      created_at: ref.createdAt,
      updated_at: ref.updatedAt,
    });
    return ref;
  }

  listByApplication(applicationId: string): ReferralRecord[] {
    const rows = this.db.all<ReferralRow>(
      `SELECT ${this.selectColumnsSql} FROM application_referrals WHERE application_id = ? ORDER BY created_at DESC;`,
      [applicationId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
