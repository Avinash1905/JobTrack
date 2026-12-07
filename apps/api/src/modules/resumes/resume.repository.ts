import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  CoverLetterRecord,
  ResumeDocument,
  ResumeRecord,
  ResumeTemplate,
  ResumeVersionRecord,
} from './resume.types.js';

interface ResumeRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  title: string;
  target_role: string | null;
  template_key: string;
  is_primary: number;
  active_version: number;
  ats_score: number | null;
  tags_json: string;
  created_at: string;
  updated_at: string;
}

export class ResumeRepository extends BaseRepository<ResumeRecord, ResumeRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'resumes',
      entityName: 'Resume',
      columns: [
        'id',
        'user_id',
        'title',
        'target_role',
        'template_key',
        'is_primary',
        'active_version',
        'ats_score',
        'tags_json',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        title: r.title,
        targetRole: r.target_role,
        templateKey: r.template_key as ResumeTemplate,
        isPrimary: Boolean(r.is_primary),
        activeVersion: r.active_version,
        atsScore: r.ats_score,
        tags: JSON.parse(r.tags_json) as string[],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: ResumeRecord): ResumeRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      title: rec.title,
      target_role: rec.targetRole,
      template_key: rec.templateKey,
      is_primary: rec.isPrimary ? 1 : 0,
      active_version: rec.activeVersion,
      ats_score: rec.atsScore,
      tags_json: JSON.stringify(rec.tags),
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByUser(userId: string): ResumeRecord[] {
    const rows = this.db.all<ResumeRow>(
      `SELECT ${this.selectColumnsSql} FROM resumes WHERE user_id = ? ORDER BY is_primary DESC, updated_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface ResumeVersionRow extends Record<string, SqlParam> {
  id: string;
  resume_id: string;
  version_number: number;
  label: string;
  content_json: string;
  plain_text: string;
  change_summary: string | null;
  created_by: string | null;
  created_at: string;
}

export class ResumeVersionRepository extends BaseRepository<ResumeVersionRecord, ResumeVersionRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'resume_versions',
      entityName: 'ResumeVersion',
      defaultSortColumn: 'version_number',
      columns: [
        'id',
        'resume_id',
        'version_number',
        'label',
        'content_json',
        'plain_text',
        'change_summary',
        'created_by',
        'created_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        resumeId: r.resume_id,
        versionNumber: r.version_number,
        label: r.label,
        content: JSON.parse(r.content_json) as ResumeDocument,
        plainText: r.plain_text,
        changeSummary: r.change_summary,
        createdBy: r.created_by,
        createdAt: r.created_at,
      }),
    });
  }

  create(rec: ResumeVersionRecord): ResumeVersionRecord {
    this.insertRow({
      id: rec.id,
      resume_id: rec.resumeId,
      version_number: rec.versionNumber,
      label: rec.label,
      content_json: JSON.stringify(rec.content),
      plain_text: rec.plainText,
      change_summary: rec.changeSummary,
      created_by: rec.createdBy,
      created_at: rec.createdAt,
    });
    return rec;
  }

  listByResume(resumeId: string): ResumeVersionRecord[] {
    const rows = this.db.all<ResumeVersionRow>(
      `SELECT ${this.selectColumnsSql} FROM resume_versions WHERE resume_id = ? ORDER BY version_number DESC;`,
      [resumeId]
    );
    return rows.map((r) => this.mapRow(r));
  }

  findByVersion(resumeId: string, versionNumber: number): ResumeVersionRecord | null {
    const row = this.db.get<ResumeVersionRow>(
      `SELECT ${this.selectColumnsSql} FROM resume_versions WHERE resume_id = ? AND version_number = ? LIMIT 1;`,
      [resumeId, versionNumber]
    );
    return row ? this.mapRow(row) : null;
  }
}

interface CoverLetterRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  resume_id: string | null;
  application_id: string | null;
  title: string;
  company_name: string;
  role_title: string;
  tone: string;
  body_markdown: string;
  created_at: string;
  updated_at: string;
}

export class CoverLetterRepository extends BaseRepository<CoverLetterRecord, CoverLetterRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'cover_letters',
      entityName: 'CoverLetter',
      columns: [
        'id',
        'user_id',
        'resume_id',
        'application_id',
        'title',
        'company_name',
        'role_title',
        'tone',
        'body_markdown',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        resumeId: r.resume_id,
        applicationId: r.application_id,
        title: r.title,
        companyName: r.company_name,
        roleTitle: r.role_title,
        tone: r.tone as CoverLetterRecord['tone'],
        bodyMarkdown: r.body_markdown,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: CoverLetterRecord): CoverLetterRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      resume_id: rec.resumeId,
      application_id: rec.applicationId,
      title: rec.title,
      company_name: rec.companyName,
      role_title: rec.roleTitle,
      tone: rec.tone,
      body_markdown: rec.bodyMarkdown,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByUser(userId: string): CoverLetterRecord[] {
    const rows = this.db.all<CoverLetterRow>(
      `SELECT ${this.selectColumnsSql} FROM cover_letters WHERE user_id = ? ORDER BY updated_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
