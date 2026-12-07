import { generateSortableId, NotFoundError, nowIso } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  CoverLetterRepository,
  ResumeRepository,
  ResumeVersionRepository,
} from './resume.repository.js';
import {
  flattenResumeToPlainText,
  type CoverLetterRecord,
  type CreateResumeInput,
  type ResumeDocument,
  type ResumeRecord,
  type ResumeTemplate,
  type ResumeVersionRecord,
} from './resume.types.js';
import {
  renderJsonResumeStandard,
  renderResumeMarkdown,
  renderResumePdfBuffer,
} from './resume-export.js';

export interface ResumeDiffReport {
  fromVersion: number;
  toVersion: number;
  headlineChanged: boolean;
  summaryChanged: boolean;
  addedSkills: string[];
  removedSkills: string[];
  addedExperienceCompanies: string[];
  removedExperienceCompanies: string[];
  lineChanges: Array<{ type: 'added' | 'removed'; line: string }>;
}

export class ResumeService {
  private readonly db: DatabaseConnection;
  private readonly resumes: ResumeRepository;
  private readonly versions: ResumeVersionRepository;
  private readonly coverLetters: CoverLetterRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.db = deps.db;
    this.resumes = new ResumeRepository(deps.db);
    this.versions = new ResumeVersionRepository(deps.db);
    this.coverLetters = new CoverLetterRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  createResume(
    principal: AuthPrincipal,
    input: CreateResumeInput
  ): { resume: ResumeRecord; version: ResumeVersionRecord } {
    this.rbac.assertPermission(principal, 'resume:write');
    const now = nowIso();
    const resumeId = generateSortableId('res');
    const atsScore = this.estimateBaselineAtsScore(input.content);

    const resume: ResumeRecord = {
      id: resumeId,
      userId: principal.userId,
      title: input.title,
      targetRole: input.targetRole ?? null,
      templateKey: input.templateKey,
      isPrimary: input.isPrimary,
      activeVersion: 1,
      atsScore,
      tags: input.tags,
      createdAt: now,
      updatedAt: now,
    };

    const version: ResumeVersionRecord = {
      id: generateSortableId('rvn'),
      resumeId,
      versionNumber: 1,
      label: input.label,
      content: input.content,
      plainText: flattenResumeToPlainText(input.content),
      changeSummary: 'Initial version',
      createdBy: principal.userId,
      createdAt: now,
    };

    this.db.withTransaction(() => {
      if (input.isPrimary) {
        this.db.run('UPDATE resumes SET is_primary = 0 WHERE user_id = ?;', [principal.userId]);
      }
      this.resumes.create(resume);
      this.versions.create(version);
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'create',
      entityType: 'resume',
      entityId: resumeId,
      after: { title: resume.title, atsScore },
    });

    return { resume, version };
  }

  listResumes(principal: AuthPrincipal): ResumeRecord[] {
    this.rbac.assertPermission(principal, 'resume:read');
    return this.resumes.listByUser(principal.userId);
  }

  getResumeWithVersions(
    principal: AuthPrincipal,
    resumeId: string
  ): { resume: ResumeRecord; versions: ResumeVersionRecord[] } {
    this.rbac.assertPermission(principal, 'resume:read');
    const resume = this.resumes.requireById(resumeId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: resume.userId });
    const versions = this.versions.listByResume(resumeId);
    return { resume, versions };
  }

  addVersion(
    principal: AuthPrincipal,
    resumeId: string,
    input: { label: string; changeSummary?: string; content: ResumeDocument }
  ): { resume: ResumeRecord; version: ResumeVersionRecord } {
    this.rbac.assertPermission(principal, 'resume:write');
    const resume = this.resumes.requireById(resumeId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: resume.userId });

    const nextVersion = resume.activeVersion + 1;
    const now = nowIso();
    const atsScore = this.estimateBaselineAtsScore(input.content);

    const version: ResumeVersionRecord = {
      id: generateSortableId('rvn'),
      resumeId,
      versionNumber: nextVersion,
      label: input.label,
      content: input.content,
      plainText: flattenResumeToPlainText(input.content),
      changeSummary: input.changeSummary ?? null,
      createdBy: principal.userId,
      createdAt: now,
    };

    this.db.withTransaction(() => {
      this.versions.create(version);
      this.resumes.updateById(resumeId, {
        active_version: nextVersion,
        ats_score: atsScore,
        updated_at: now,
      });
    });

    return {
      resume: this.resumes.requireById(resumeId),
      version,
    };
  }

  diffVersions(
    principal: AuthPrincipal,
    resumeId: string,
    fromVersionNum: number,
    toVersionNum: number
  ): ResumeDiffReport {
    const { resume } = this.getResumeWithVersions(principal, resumeId);
    const fromV = this.versions.findByVersion(resume.id, fromVersionNum);
    const toV = this.versions.findByVersion(resume.id, toVersionNum);
    if (!fromV || !toV) {
      throw new NotFoundError('ResumeVersion', `${fromVersionNum}..${toVersionNum}`);
    }

    const fromSkills = new Set(fromV.content.skills.flatMap((s) => s.items));
    const toSkills = new Set(toV.content.skills.flatMap((s) => s.items));
    const addedSkills = [...toSkills].filter((s) => !fromSkills.has(s));
    const removedSkills = [...fromSkills].filter((s) => !toSkills.has(s));

    const fromCompanies = new Set(fromV.content.experience.map((e) => e.company));
    const toCompanies = new Set(toV.content.experience.map((e) => e.company));
    const addedExperienceCompanies = [...toCompanies].filter((c) => !fromCompanies.has(c));
    const removedExperienceCompanies = [...fromCompanies].filter((c) => !toCompanies.has(c));

    const fromLines = new Set(fromV.plainText.split('\n'));
    const toLines = new Set(toV.plainText.split('\n'));
    const lineChanges: Array<{ type: 'added' | 'removed'; line: string }> = [
      ...[...toLines].filter((l) => !fromLines.has(l)).map((line) => ({ type: 'added' as const, line })),
      ...[...fromLines].filter((l) => !toLines.has(l)).map((line) => ({ type: 'removed' as const, line })),
    ];

    return {
      fromVersion: fromVersionNum,
      toVersion: toVersionNum,
      headlineChanged: fromV.content.basics.headline !== toV.content.basics.headline,
      summaryChanged: fromV.content.basics.summary !== toV.content.basics.summary,
      addedSkills,
      removedSkills,
      addedExperienceCompanies,
      removedExperienceCompanies,
      lineChanges,
    };
  }

  exportResume(
    principal: AuthPrincipal,
    resumeId: string,
    format: 'markdown' | 'json' | 'pdf',
    versionNumber?: number
  ): { contentType: string; filename: string; payload: string | Buffer } {
    const { resume, versions } = this.getResumeWithVersions(principal, resumeId);
    const target = versionNumber
      ? versions.find((v) => v.versionNumber === versionNumber)
      : versions.find((v) => v.versionNumber === resume.activeVersion) ?? versions[0];

    if (!target) {
      throw new NotFoundError('ResumeVersion', String(versionNumber ?? resume.activeVersion));
    }

    const baseSlug = resume.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (format === 'markdown') {
      return {
        contentType: 'text/markdown; charset=utf-8',
        filename: `${baseSlug}-v${target.versionNumber}.md`,
        payload: renderResumeMarkdown(target.content),
      };
    }
    if (format === 'json') {
      return {
        contentType: 'application/json; charset=utf-8',
        filename: `${baseSlug}-v${target.versionNumber}.json`,
        payload: JSON.stringify(renderJsonResumeStandard(target.content), null, 2),
      };
    }
    return {
      contentType: 'application/pdf',
      filename: `${baseSlug}-v${target.versionNumber}.pdf`,
      payload: renderResumePdfBuffer(target.content, resume.templateKey as ResumeTemplate),
    };
  }

  deleteResume(principal: AuthPrincipal, resumeId: string): void {
    this.rbac.assertPermission(principal, 'resume:write');
    const resume = this.resumes.requireById(resumeId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: resume.userId });
    this.resumes.deleteById(resumeId);
  }

  createCoverLetter(
    principal: AuthPrincipal,
    input: {
      resumeId?: string;
      applicationId?: string;
      title: string;
      companyName: string;
      roleTitle: string;
      tone: CoverLetterRecord['tone'];
      bodyMarkdown: string;
    }
  ): CoverLetterRecord {
    this.rbac.assertPermission(principal, 'resume:write');
    const now = nowIso();
    return this.coverLetters.create({
      id: generateSortableId('cvl'),
      userId: principal.userId,
      resumeId: input.resumeId ?? null,
      applicationId: input.applicationId ?? null,
      title: input.title,
      companyName: input.companyName,
      roleTitle: input.roleTitle,
      tone: input.tone,
      bodyMarkdown: input.bodyMarkdown,
      createdAt: now,
      updatedAt: now,
    });
  }

  generateTailoredCoverLetterDraft(
    principal: AuthPrincipal,
    params: {
      resumeId: string;
      companyName: string;
      roleTitle: string;
      tone: CoverLetterRecord['tone'];
      highlights?: string[];
    }
  ): CoverLetterRecord {
    const { versions } = this.getResumeWithVersions(principal, params.resumeId);
    const active = versions[0];
    if (!active) throw new NotFoundError('ResumeVersion', params.resumeId);

    const skills = active.content.skills.flatMap((s) => s.items).slice(0, 6).join(', ');
    const recentRole = active.content.experience[0];
    const extraBullets =
      params.highlights && params.highlights.length > 0
        ? params.highlights
        : recentRole?.bullets.slice(0, 2) ?? [];

    const opener =
      params.tone === 'enthusiastic'
        ? `I am thrilled to apply for the ${params.roleTitle} role at ${params.companyName}.`
        : params.tone === 'concise'
          ? `I am writing to express strong interest in the ${params.roleTitle} position at ${params.companyName}.`
          : `I am pleased to submit my application for the ${params.roleTitle} position at ${params.companyName}.`;

    const body = [
      `Dear ${params.companyName} Hiring Team,`,
      '',
      opener,
      recentRole
        ? `In my role as ${recentRole.title} at ${recentRole.company}, I focused on delivering measurable engineering outcomes across ${skills || 'modern production systems'}.`
        : `My technical background spans ${skills || 'software engineering and product delivery'}.`,
      '',
      ...(extraBullets.length > 0
        ? ['Key highlights from my background:', ...extraBullets.map((b) => `- ${b}`), '']
        : []),
      `I would welcome the opportunity to contribute to ${params.companyName}'s engineering goals.`,
      '',
      `Sincerely,`,
      active.content.basics.fullName,
    ].join('\n');

    return this.createCoverLetter(principal, {
      resumeId: params.resumeId,
      title: `${params.companyName} — ${params.roleTitle}`,
      companyName: params.companyName,
      roleTitle: params.roleTitle,
      tone: params.tone,
      bodyMarkdown: body,
    });
  }

  listCoverLetters(principal: AuthPrincipal): CoverLetterRecord[] {
    this.rbac.assertPermission(principal, 'resume:read');
    return this.coverLetters.listByUser(principal.userId);
  }

  private estimateBaselineAtsScore(doc: ResumeDocument): number {
    let score = 20;
    if (doc.basics.summary.trim().length >= 30) score += 15;
    if (doc.experience.length > 0) score += 25;
    if (doc.experience.some((e) => e.bullets.some((b) => /\d+%|\$\d+|\d+x/i.test(b)))) score += 15;
    if (doc.skills.flatMap((s) => s.items).length >= 5) score += 15;
    if (doc.education.length > 0) score += 10;
    return Math.min(100, score);
  }
}
