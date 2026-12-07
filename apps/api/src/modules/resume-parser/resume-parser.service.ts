import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { ResumeParserEngine, stableTextHash } from './resume-parser.engine.js';
import type {
  AtsDiagnosticRow,
  CompareJdBody,
  JdKeywordDiffRow,
  ParsedBulletRow,
  ParsedEntityRow,
  ParsedSectionRow,
  ParseResumeBody,
  ResumeParseJobRow,
  VerifyEntityBody,
} from './resume-parser.types.js';

export class ResumeParserService {
  private readonly db: DatabaseConnection;
  private readonly engine = new ResumeParserEngine();

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  parseAndPersist(principal: AuthPrincipal, body: ParseResumeBody): Record<string, unknown> {
    const cleanText = body.rawText.replaceAll('\u0000', '').trim();
    const cleanFilename = sanitizePlainTextField(body.sourceFilename, 160);
    const textHash = stableTextHash(cleanText);
    const parsed = this.engine.parse(cleanText);
    const parseJobId = generateSortableId('res');
    const now = nowIso();

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO resume_parse_jobs (
           id, user_id, resume_id, source_filename, source_format, raw_text_hash, raw_text,
           candidate_name_guess, email_extracted, phone_extracted, github_url, linkedin_url,
           portfolio_url, estimated_yoe, overall_ats_score, quantification_ratio, word_count,
           status, parser_version, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', '2.0.0', ?, ?);`,
        [
          parseJobId,
          principal.userId,
          body.resumeId ?? null,
          cleanFilename,
          body.sourceFormat,
          textHash,
          cleanText,
          parsed.candidateNameGuess,
          parsed.email,
          parsed.phone,
          parsed.githubUrl,
          parsed.linkedinUrl,
          parsed.portfolioUrl,
          parsed.estimatedYoe,
          parsed.overallAtsScore,
          parsed.quantificationRatio,
          parsed.wordCount,
          now,
          now,
        ]
      );

      for (let i = 0; i < parsed.sections.length; i += 1) {
        const sec = parsed.sections[i];
        if (!sec) continue;
        conn.run(
          `INSERT INTO parsed_resume_sections (
             id, parse_job_id, canonical_type, raw_heading, start_line, end_line,
             content_text, line_count, confidence, sort_order
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            generateSortableId('stg'),
            parseJobId,
            sec.canonicalType,
            sec.rawHeading,
            sec.startLine,
            sec.endLine,
            sec.contentText,
            sec.lineCount,
            sec.confidence,
            i,
          ]
        );
      }

      for (const ent of parsed.entities) {
        conn.run(
          `INSERT INTO parsed_resume_entities (
             id, parse_job_id, entity_type, raw_value, normalized_value,
             category, confidence, section_type, is_verified
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0);`,
          [
            generateSortableId('skl'),
            parseJobId,
            ent.entityType,
            ent.rawValue,
            ent.normalizedValue,
            ent.category,
            ent.confidence,
            ent.sectionType,
          ]
        );
      }

      for (const b of parsed.bullets) {
        conn.run(
          `INSERT INTO parsed_resume_bullets (
             id, parse_job_id, section_type, bullet_index, bullet_text, lead_verb,
             verb_strength, has_metric, extracted_metrics_json, impact_score, rewrite_hint
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            generateSortableId('nte'),
            parseJobId,
            b.sectionType,
            b.bulletIndex,
            b.bulletText,
            b.leadVerb,
            b.verbStrength,
            b.hasMetric ? 1 : 0,
            JSON.stringify(b.extractedMetrics),
            b.impactScore,
            b.rewriteHint,
          ]
        );
      }

      for (const diag of parsed.diagnostics) {
        conn.run(
          `INSERT INTO resume_ats_diagnostics (
             id, parse_job_id, rule_code, severity, category, message, remediation
           ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [
            generateSortableId('flg'),
            parseJobId,
            diag.ruleCode,
            diag.severity,
            diag.category,
            diag.message,
            diag.remediation,
          ]
        );
      }
    });

    return this.getParseJobDetail(principal, parseJobId);
  }

  listParseJobs(
    principal: AuthPrincipal,
    page = 1,
    pageSize = 20
  ): { items: Array<Record<string, unknown>>; pagination: PaginationMeta } {
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM resume_parse_jobs WHERE user_id = ?;`,
      [principal.userId]
    );
    const total = Number(countRow?.cnt ?? 0);
    const pagination = buildPaginationMeta(page, pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<
      {
        parse_job_id: string;
        source_filename: string;
        candidate_name_guess: string;
        estimated_yoe: number;
        overall_ats_score: number;
        quantification_ratio: number;
        word_count: number;
        section_count: number;
        bullet_count: number;
        created_at: string;
      } & Record<string, SqlParam>
    >(
      `SELECT parse_job_id, source_filename, candidate_name_guess, estimated_yoe,
              overall_ats_score, quantification_ratio, word_count, section_count,
              bullet_count, created_at
       FROM v_resume_parse_summary
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?;`,
      [principal.userId, pagination.pageSize, offset]
    );

    const items = rows.map((r) => ({
      id: r.parse_job_id,
      sourceFilename: r.source_filename,
      candidateNameGuess: r.candidate_name_guess,
      estimatedYoe: r.estimated_yoe,
      overallAtsScore: r.overall_ats_score,
      quantificationRatio: r.quantification_ratio,
      wordCount: r.word_count,
      sectionCount: Number(r.section_count),
      bulletCount: Number(r.bullet_count),
      createdAt: r.created_at,
    }));

    return { items, pagination };
  }

  getParseJobDetail(principal: AuthPrincipal, parseJobId: string): Record<string, unknown> {
    const job = this.db.get<ResumeParseJobRow>(
      `SELECT * FROM resume_parse_jobs WHERE id = ? AND user_id = ?;`,
      [parseJobId, principal.userId]
    );
    if (!job) throw new NotFoundError('ResumeParseJob', parseJobId);

    const sections = this.db.all<ParsedSectionRow & Record<string, SqlParam>>(
      `SELECT * FROM parsed_resume_sections WHERE parse_job_id = ? ORDER BY sort_order ASC;`,
      [parseJobId]
    );
    const entities = this.db.all<ParsedEntityRow & Record<string, SqlParam>>(
      `SELECT * FROM parsed_resume_entities WHERE parse_job_id = ? ORDER BY confidence DESC;`,
      [parseJobId]
    );
    const bullets = this.db.all<ParsedBulletRow & Record<string, SqlParam>>(
      `SELECT * FROM parsed_resume_bullets WHERE parse_job_id = ? ORDER BY bullet_index ASC;`,
      [parseJobId]
    );
    const diagnostics = this.db.all<AtsDiagnosticRow & Record<string, SqlParam>>(
      `SELECT * FROM resume_ats_diagnostics WHERE parse_job_id = ?;`,
      [parseJobId]
    );
    const jdDiffs = this.db.all<JdKeywordDiffRow & Record<string, SqlParam>>(
      `SELECT * FROM resume_jd_keyword_diffs WHERE parse_job_id = ? ORDER BY created_at DESC;`,
      [parseJobId]
    );

    return {
      id: job.id,
      resumeId: job.resume_id,
      sourceFilename: job.source_filename,
      sourceFormat: job.source_format,
      candidateNameGuess: job.candidate_name_guess,
      email: job.email_extracted,
      phone: job.phone_extracted,
      githubUrl: job.github_url,
      linkedinUrl: job.linkedin_url,
      portfolioUrl: job.portfolio_url,
      estimatedYoe: job.estimated_yoe,
      overallAtsScore: job.overall_ats_score,
      quantificationRatio: job.quantification_ratio,
      wordCount: job.word_count,
      parserVersion: job.parser_version,
      createdAt: job.created_at,
      sections: sections.map((s) => ({
        id: s.id,
        canonicalType: s.canonical_type,
        rawHeading: s.raw_heading,
        startLine: s.start_line,
        endLine: s.end_line,
        contentText: s.content_text,
        lineCount: s.line_count,
        confidence: s.confidence,
      })),
      entities: entities.map((e) => ({
        id: e.id,
        entityType: e.entity_type,
        rawValue: e.raw_value,
        normalizedValue: e.normalized_value,
        category: e.category,
        confidence: e.confidence,
        sectionType: e.section_type,
        isVerified: e.is_verified === 1,
      })),
      bullets: bullets.map((b) => ({
        id: b.id,
        sectionType: b.section_type,
        bulletIndex: b.bullet_index,
        bulletText: b.bullet_text,
        leadVerb: b.lead_verb,
        verbStrength: b.verb_strength,
        hasMetric: b.has_metric === 1,
        extractedMetrics: this.parseJsonArray(b.extracted_metrics_json),
        impactScore: b.impact_score,
        rewriteHint: b.rewrite_hint,
      })),
      diagnostics: diagnostics.map((d) => ({
        id: d.id,
        ruleCode: d.rule_code,
        severity: d.severity,
        category: d.category,
        message: d.message,
        remediation: d.remediation,
      })),
      jdDiffs: jdDiffs.map((diff) => ({
        id: diff.id,
        targetJobTitle: diff.target_job_title,
        coveragePct: diff.coverage_pct,
        matchedKeywords: this.parseJsonArray(diff.matched_keywords_json),
        missingKeywords: this.parseJsonArray(diff.missing_keywords_json),
        recommendedInsertions: this.parseJsonArray(diff.recommended_insertions_json),
        createdAt: diff.created_at,
      })),
    };
  }

  compareAgainstJd(
    principal: AuthPrincipal,
    parseJobId: string,
    body: CompareJdBody
  ): Record<string, unknown> {
    const job = this.db.get<ResumeParseJobRow>(
      `SELECT * FROM resume_parse_jobs WHERE id = ? AND user_id = ?;`,
      [parseJobId, principal.userId]
    );
    if (!job) throw new NotFoundError('ResumeParseJob', parseJobId);

    const entities = this.db.all<Pick<ParsedEntityRow, 'entity_type' | 'normalized_value'> & Record<string, SqlParam>>(
      `SELECT entity_type, normalized_value FROM parsed_resume_entities WHERE parse_job_id = ?;`,
      [parseJobId]
    );

    const diff = this.engine.compareAgainstJd(entities, job.raw_text, body.jobDescriptionText);
    const id = generateSortableId('evt');
    const now = nowIso();
    const cleanTitle = sanitizePlainTextField(body.targetJobTitle, 140);

    this.db.run(
      `INSERT INTO resume_jd_keyword_diffs (
         id, parse_job_id, user_id, target_job_title, jd_text_hash, coverage_pct,
         matched_keywords_json, missing_keywords_json, recommended_insertions_json, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        parseJobId,
        principal.userId,
        cleanTitle,
        stableTextHash(body.jobDescriptionText),
        diff.coveragePct,
        JSON.stringify(diff.matchedKeywords),
        JSON.stringify(diff.missingKeywords),
        JSON.stringify(diff.recommendedInsertions),
        now,
      ]
    );

    return {
      id,
      parseJobId,
      targetJobTitle: cleanTitle,
      coveragePct: diff.coveragePct,
      matchedKeywords: diff.matchedKeywords,
      missingKeywords: diff.missingKeywords,
      recommendedInsertions: diff.recommendedInsertions,
      createdAt: now,
    };
  }

  verifyEntity(
    principal: AuthPrincipal,
    parseJobId: string,
    body: VerifyEntityBody
  ): Record<string, unknown> {
    const job = this.db.get<{ id: string }>(
      `SELECT id FROM resume_parse_jobs WHERE id = ? AND user_id = ?;`,
      [parseJobId, principal.userId]
    );
    if (!job) throw new NotFoundError('ResumeParseJob', parseJobId);

    const existing = this.db.get<ParsedEntityRow>(
      `SELECT * FROM parsed_resume_entities WHERE id = ? AND parse_job_id = ?;`,
      [body.entityId, parseJobId]
    );
    if (!existing) throw new NotFoundError('ParsedResumeEntity', body.entityId);

    const nextNormalized = body.normalizedValue
      ? sanitizePlainTextField(body.normalizedValue, 160)
      : existing.normalized_value;

    this.db.run(
      `UPDATE parsed_resume_entities
       SET is_verified = ?, normalized_value = ?
       WHERE id = ? AND parse_job_id = ?;`,
      [body.isVerified ? 1 : 0, nextNormalized, body.entityId, parseJobId]
    );

    return {
      id: existing.id,
      parseJobId,
      normalizedValue: nextNormalized,
      isVerified: body.isVerified,
    };
  }

  deleteParseJob(principal: AuthPrincipal, parseJobId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM resume_parse_jobs WHERE id = ? AND user_id = ?;`,
      [parseJobId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('ResumeParseJob', parseJobId);
    return { deleted: true, id: parseJobId };
  }

  analyzeTimelineAndRisks(principal: AuthPrincipal, parseJobId: string): Record<string, unknown> {
    const job = this.db.get<ResumeParseJobRow>(
      `SELECT * FROM resume_parse_jobs WHERE id = ? AND user_id = ?;`,
      [parseJobId, principal.userId]
    );
    if (!job) throw new NotFoundError('ResumeParseJob', parseJobId);

    const timeline = this.engine.analyzeExperienceTimeline(job.raw_text);
    const risks = this.engine.detectBuzzwordAndLayoutRisks(job.raw_text);
    return {
      parseJobId: job.id,
      timeline,
      layoutAndStyleRisks: risks,
    };
  }

  exportBulletsCsv(principal: AuthPrincipal, parseJobId: string): string {
    const job = this.db.get<ResumeParseJobRow>(
      `SELECT id FROM resume_parse_jobs WHERE id = ? AND user_id = ?;`,
      [parseJobId, principal.userId]
    );
    if (!job) throw new NotFoundError('ResumeParseJob', parseJobId);

    const bullets = this.db.all<ParsedBulletRow & Record<string, SqlParam>>(
      `SELECT * FROM parsed_resume_bullets WHERE parse_job_id = ? ORDER BY bullet_index ASC;`,
      [parseJobId]
    );

    const escapeCsv = (val: unknown): string => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replaceAll('"', '""')}"`
        : s;
    };

    const lines = ['bullet_index,section_type,lead_verb,verb_strength,has_metric,impact_score,bullet_text,rewrite_hint'];
    for (const b of bullets) {
      lines.push(
        [
          b.bullet_index,
          b.section_type,
          b.lead_verb ?? '',
          b.verb_strength,
          b.has_metric === 1 ? 'true' : 'false',
          b.impact_score,
          b.bullet_text,
          b.rewrite_hint,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    return lines.join('\n');
  }

  private parseJsonArray(raw: string): string[] {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      return [];
    }
  }
}
