import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { compileResumeBundle, evaluateAtsCompliance, sha256Checksum } from './resume-exporter.engine.js';
import type {
  AtsAuditRow,
  ExportArtifactRow,
  ExportFontFamily,
  ExportJobRow,
  ExportProfileRow,
  ExportThemeKey,
  PaperSize,
  ResumeExportFormat,
  ResumeSectionKey,
  ShareLinkRow,
  StudioCompileConfig,
  StudioResumeDocument,
} from './resume-exporter.types.js';

interface RawResumeVersionRow {
  content_json: string;
}

const DEFAULT_SAMPLE_DOC: StudioResumeDocument = {
  fullName: 'Alex Rivera',
  headline: 'Staff Backend & Distributed Systems Engineer',
  email: 'alex.rivera@example.com',
  phone: '+1-415-555-0142',
  location: 'San Francisco, CA',
  websiteUrl: 'https://alexrivera.dev',
  summary:
    'Distributed systems engineer with 8+ years designing high-throughput data pipelines, low-latency APIs, and resilient cloud platforms.',
  skills: ['TypeScript', 'Go', 'PostgreSQL', 'SQLite', 'Kafka', 'Kubernetes', 'Terraform', 'AWS'],
  experience: [
    {
      company: 'Acme Cloud Systems',
      role: 'Staff Software Engineer',
      location: 'Remote',
      startDate: '2023-03',
      endDate: 'Present',
      bullets: [
        'Architected multi-region event ingestion pipeline processing 420k events/sec at 99.99% availability.',
        'Reduced P99 query latency by 64% across 18 microservices by introducing adaptive read caching.',
      ],
    },
  ],
  projects: [
    {
      name: 'EdgeKV Store',
      summary: 'Embeddable Raft-replicated key-value store written in Go and TypeScript.',
      stack: ['Go', 'Raft', 'gRPC'],
      highlights: ['Achieved 120k ops/sec benchmark throughput on 3-node cluster.'],
    },
  ],
  education: [
    {
      institution: 'University of California, Berkeley',
      degree: 'B.S. in Electrical Engineering & Computer Sciences',
      graduationDate: '2018-05',
      gpaLabel: '3.88 / 4.0',
    },
  ],
};

function parseJsonArray<T>(raw: string, fallback: T[]): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export class ResumeExporterStudioService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  listProfiles(principal: AuthPrincipal): ExportProfileRow[] {
    return this.db.all<ExportProfileRow>(
      `SELECT * FROM resume_export_profiles WHERE user_id = ? ORDER BY updated_at DESC`,
      [principal.userId]
    );
  }

  createProfile(
    principal: AuthPrincipal,
    input: {
      resumeId?: string;
      name: string;
      themeKey: ExportThemeKey;
      paperSize: PaperSize;
      fontFamily: ExportFontFamily;
      fontSizePt: number;
      lineHeight: number;
      marginMm: number;
      accentHex: string;
      sectionOrder: ResumeSectionKey[];
      redactedFields: string[];
      includeQrPortfolio: boolean;
      targetPageCount: number;
    }
  ): ExportProfileRow {
    const id = generateSortableId('prf');
    const ts = nowIso();
    this.db.run(
      `INSERT INTO resume_export_profiles (
        id, user_id, resume_id, name, theme_key, paper_size, font_family, font_size_pt,
        line_height, margin_mm, accent_hex, section_order_json, redacted_fields_json,
        include_qr_portfolio, target_page_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        input.resumeId ?? null,
        sanitizePlainTextField(input.name, 100),
        input.themeKey,
        input.paperSize,
        input.fontFamily,
        input.fontSizePt,
        input.lineHeight,
        input.marginMm,
        input.accentHex,
        JSON.stringify(input.sectionOrder),
        JSON.stringify(input.redactedFields),
        input.includeQrPortfolio ? 1 : 0,
        input.targetPageCount,
        ts,
        ts,
      ]
    );
    const row = this.db.get<ExportProfileRow>(`SELECT * FROM resume_export_profiles WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('Export profile not found');
    return row;
  }

  deleteProfile(principal: AuthPrincipal, profileId: string): void {
    const res = this.db.run(`DELETE FROM resume_export_profiles WHERE id = ? AND user_id = ?`, [
      profileId,
      principal.userId,
    ]);
    if (Number(res.changes) === 0) throw new NotFoundError(`Export profile '${profileId}' not found`);
  }

  compileAndPersistExport(
    principal: AuthPrincipal,
    input: {
      profileId?: string;
      resumeId?: string;
      exportFormat: ResumeExportFormat;
      themeKey?: ExportThemeKey;
      paperSize?: PaperSize;
      redactedFields?: string[];
      document?: StudioResumeDocument;
    }
  ): { job: ExportJobRow; artifact: ExportArtifactRow; audit: AtsAuditRow } {
    const profile = input.profileId
      ? this.db.get<ExportProfileRow>(`SELECT * FROM resume_export_profiles WHERE id = ? AND user_id = ?`, [
          input.profileId,
          principal.userId,
        ])
      : undefined;

    if (input.profileId && !profile) {
      throw new NotFoundError(`Export profile '${input.profileId}' not found`);
    }

    const doc = input.document ?? this.loadResumeDocumentOrFallback(principal, input.resumeId ?? profile?.resume_id ?? undefined);

    const cfg: StudioCompileConfig = {
      exportFormat: input.exportFormat,
      themeKey: input.themeKey ?? profile?.theme_key ?? 'ats_classic',
      paperSize: input.paperSize ?? profile?.paper_size ?? 'letter',
      fontFamily: profile?.font_family ?? 'inter',
      fontSizePt: profile?.font_size_pt ?? 10.5,
      lineHeight: profile?.line_height ?? 1.38,
      marginMm: profile?.margin_mm ?? 14,
      accentHex: profile?.accent_hex ?? '#1e293b',
      sectionOrder: profile
        ? parseJsonArray<ResumeSectionKey>(profile.section_order_json, [
            'summary',
            'experience',
            'projects',
            'skills',
            'education',
            'certifications',
          ])
        : ['summary', 'experience', 'projects', 'skills', 'education', 'certifications'],
      redactedFields: input.redactedFields ?? (profile ? parseJsonArray<string>(profile.redacted_fields_json, []) : []),
    };

    const compiled = compileResumeBundle(doc, cfg);
    const jobId = generateSortableId('evt');
    const artifactId = generateSortableId('res');
    const auditId = generateSortableId('aud');
    const ts = nowIso();
    const byteSize = Buffer.byteLength(compiled.contentText, 'utf8');
    const checksum = sha256Checksum(compiled.contentText);

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO resume_export_jobs (
          id, user_id, profile_id, resume_id, export_format, status, estimated_pages,
          word_count, ats_score, byte_size, checksum_sha256, created_at
        ) VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?)`,
        [
          jobId,
          principal.userId,
          profile?.id ?? null,
          input.resumeId ?? profile?.resume_id ?? null,
          input.exportFormat,
          compiled.estimatedPages,
          compiled.wordCount,
          compiled.atsAudit.overallScore,
          byteSize,
          checksum,
          ts,
        ]
      );
      conn.run(
        `INSERT INTO resume_export_artifacts (
          id, job_id, user_id, filename, mime_type, content_text, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [artifactId, jobId, principal.userId, compiled.filename, compiled.mimeType, compiled.contentText, ts]
      );
      conn.run(
        `INSERT INTO resume_export_ats_audits (
          id, user_id, job_id, resume_id, overall_score, quantified_bullet_ratio,
          action_verb_coverage, section_completeness, formatting_safety_score, findings_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          auditId,
          principal.userId,
          jobId,
          input.resumeId ?? profile?.resume_id ?? null,
          compiled.atsAudit.overallScore,
          compiled.atsAudit.quantifiedBulletRatio,
          compiled.atsAudit.actionVerbCoverage,
          compiled.atsAudit.sectionCompleteness,
          compiled.atsAudit.formattingSafetyScore,
          JSON.stringify(compiled.atsAudit.findings),
          ts,
        ]
      );
    });

    const job = this.db.get<ExportJobRow>(`SELECT * FROM resume_export_jobs WHERE id = ?`, [jobId]);
    const artifact = this.db.get<ExportArtifactRow>(`SELECT * FROM resume_export_artifacts WHERE id = ?`, [artifactId]);
    const audit = this.db.get<AtsAuditRow>(`SELECT * FROM resume_export_ats_audits WHERE id = ?`, [auditId]);
    if (!job || !artifact || !audit) throw new NotFoundError('Compiled export records not found');
    return { job, artifact, audit };
  }

  listJobs(principal: AuthPrincipal, page = 1, pageSize = 20) {
    const totalRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM resume_export_jobs WHERE user_id = ?`,
      [principal.userId]
    );
    const pagination = buildPaginationMeta(page, pageSize, totalRow?.cnt ?? 0);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const rows = this.db.all<ExportJobRow>(
      `SELECT * FROM resume_export_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [principal.userId, pagination.pageSize, offset]
    );
    return { rows, pagination };
  }

  getArtifact(principal: AuthPrincipal, artifactId: string): ExportArtifactRow {
    const row = this.db.get<ExportArtifactRow>(
      `SELECT * FROM resume_export_artifacts WHERE id = ? AND user_id = ?`,
      [artifactId, principal.userId]
    );
    if (!row) throw new NotFoundError(`Export artifact '${artifactId}' not found`);
    return row;
  }

  auditDocument(doc: StudioResumeDocument, themeKey: ExportThemeKey) {
    return evaluateAtsCompliance(doc, themeKey);
  }

  createShareLink(
    principal: AuthPrincipal,
    artifactId: string,
    label: string,
    hideContactPii: boolean,
    expiresAt?: string
  ): ShareLinkRow {
    this.getArtifact(principal, artifactId);
    const id = generateSortableId('evt');
    const token = generateSortableId('res').toLowerCase();
    const ts = nowIso();
    this.db.run(
      `INSERT INTO resume_export_share_links (
        id, user_id, artifact_id, share_token, label, hide_contact_pii, expires_at, view_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        principal.userId,
        artifactId,
        token,
        sanitizePlainTextField(label, 100),
        hideContactPii ? 1 : 0,
        expiresAt ?? null,
        ts,
      ]
    );
    const row = this.db.get<ShareLinkRow>(`SELECT * FROM resume_export_share_links WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('Share link not found');
    return row;
  }

  listShareLinks(principal: AuthPrincipal): ShareLinkRow[] {
    return this.db.all<ShareLinkRow>(
      `SELECT * FROM resume_export_share_links WHERE user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
  }

  private loadResumeDocumentOrFallback(principal: AuthPrincipal, resumeId?: string): StudioResumeDocument {
    if (!resumeId) return DEFAULT_SAMPLE_DOC;
    const version = this.db.get<RawResumeVersionRow>(
      `SELECT rv.content_json
       FROM resume_versions rv
       JOIN resumes r ON r.id = rv.resume_id
       WHERE r.id = ? AND r.user_id = ?
       ORDER BY rv.version_number DESC
       LIMIT 1`,
      [resumeId, principal.userId]
    );
    if (!version) return DEFAULT_SAMPLE_DOC;
    try {
      const parsed = JSON.parse(version.content_json) as Partial<StudioResumeDocument>;
      return {
        ...DEFAULT_SAMPLE_DOC,
        ...parsed,
        skills: Array.isArray(parsed.skills) ? parsed.skills : DEFAULT_SAMPLE_DOC.skills,
        experience: Array.isArray(parsed.experience) ? parsed.experience : DEFAULT_SAMPLE_DOC.experience,
        projects: Array.isArray(parsed.projects) ? parsed.projects : DEFAULT_SAMPLE_DOC.projects,
        education: Array.isArray(parsed.education) ? parsed.education : DEFAULT_SAMPLE_DOC.education,
      };
    } catch {
      return DEFAULT_SAMPLE_DOC;
    }
  }
}
