import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildAlertDigestMarkdown,
  compileBooleanAst,
  computeRuleTelemetrySummary,
  recalibratePrecisionFromFeedback,
  scoreCandidatesAgainstRule,
  serializeAlertMatchesToRss,
  suggestQueryRefinements,
} from './job-alerts.engine.js';
import type {
  AlertFeedbackSignal,
  AlertFrequency,
  DryRunEvaluationReport,
  JobAlertBatchRow,
  JobAlertMatchRow,
  JobAlertRuleRow,
  JobAlertWatchlistRow,
  JobCandidateRecord,
} from './job-alerts.types.js';

interface RawJobRow {
  id: string;
  fingerprint: string;
  company_name: string;
  title: string;
  location: string;
  work_mode: string;
  experience_level: string;
  normalized_annual_max: number | null;
  description: string;
  skills_json: string;
  published_at: string | null;
}

export class JobAlertsService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  listRules(principal: AuthPrincipal): JobAlertRuleRow[] {
    return this.db.all<JobAlertRuleRow>(
      `SELECT * FROM job_alert_rules WHERE user_id = ? ORDER BY updated_at DESC`,
      [principal.userId]
    );
  }

  createRule(
    principal: AuthPrincipal,
    input: {
      name: string;
      booleanQuery: string;
      requiredSkills: string[];
      excludedKeywords: string[];
      workModes: string[];
      experienceLevels: string[];
      minSalaryAnnual: number;
      salaryCurrency: string;
      locations: string[];
      minMatchScore: number;
      frequency: AlertFrequency;
      channels: string[];
      maxResultsPerBatch: number;
      dedupeWindowHours: number;
    }
  ): JobAlertRuleRow {
    const id = generateSortableId('sch');
    const ts = nowIso();
    const ast = compileBooleanAst(input.booleanQuery);

    this.db.run(
      `INSERT INTO job_alert_rules (
        id, user_id, name, boolean_query, parsed_ast_json, required_skills_json, excluded_keywords_json,
        work_modes_json, experience_levels_json, min_salary_annual, salary_currency, locations_json,
        min_match_score, frequency, channels_json, max_results_per_batch, dedupe_window_hours,
        precision_score, total_matches_found, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.78, 0, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.name, 120),
        sanitizePlainTextField(input.booleanQuery, 400),
        JSON.stringify(ast),
        JSON.stringify(input.requiredSkills.map((s) => sanitizePlainTextField(s, 60))),
        JSON.stringify(input.excludedKeywords.map((s) => sanitizePlainTextField(s, 60))),
        JSON.stringify(input.workModes),
        JSON.stringify(input.experienceLevels),
        input.minSalaryAnnual,
        sanitizePlainTextField(input.salaryCurrency, 8),
        JSON.stringify(input.locations.map((l) => sanitizePlainTextField(l, 80))),
        input.minMatchScore,
        input.frequency,
        JSON.stringify(input.channels),
        input.maxResultsPerBatch,
        input.dedupeWindowHours,
        ts,
        ts,
      ]
    );
    const created = this.db.get<JobAlertRuleRow>(`SELECT * FROM job_alert_rules WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Alert rule not found');
    return created;
  }

  updateRuleFrequency(principal: AuthPrincipal, ruleId: string, frequency: AlertFrequency): JobAlertRuleRow {
    const res = this.db.run(
      `UPDATE job_alert_rules SET frequency = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [frequency, nowIso(), ruleId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError(`Alert rule '${ruleId}' not found`);
    const row = this.db.get<JobAlertRuleRow>(`SELECT * FROM job_alert_rules WHERE id = ?`, [ruleId]);
    if (!row) throw new NotFoundError('Alert rule not found');
    return row;
  }

  deleteRule(principal: AuthPrincipal, ruleId: string): void {
    const res = this.db.run(`DELETE FROM job_alert_rules WHERE id = ? AND user_id = ?`, [ruleId, principal.userId]);
    if (Number(res.changes) === 0) throw new NotFoundError(`Alert rule '${ruleId}' not found`);
  }

  listWatchlists(principal: AuthPrincipal): JobAlertWatchlistRow[] {
    return this.db.all<JobAlertWatchlistRow>(
      `SELECT * FROM job_alert_watchlists WHERE user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
  }

  upsertWatchlist(
    principal: AuthPrincipal,
    input: {
      listType: 'company_boost' | 'company_block' | 'keyword_boost' | 'keyword_block';
      targetValue: string;
      scoreDelta: number;
      reason: string;
    }
  ): JobAlertWatchlistRow {
    const id = generateSortableId('flg');
    const ts = nowIso();
    const cleanTarget = sanitizePlainTextField(input.targetValue, 100);
    const cleanReason = sanitizePlainTextField(input.reason, 240);

    this.db.run(
      `INSERT INTO job_alert_watchlists (id, user_id, list_type, target_value, score_delta, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, list_type, target_value) DO UPDATE SET
         score_delta = excluded.score_delta,
         reason = excluded.reason`,
      [id, principal.userId, input.listType, cleanTarget, input.scoreDelta, cleanReason, ts]
    );
    const row = this.db.get<JobAlertWatchlistRow>(
      `SELECT * FROM job_alert_watchlists WHERE user_id = ? AND list_type = ? AND target_value = ?`,
      [principal.userId, input.listType, cleanTarget]
    );
    if (!row) throw new NotFoundError('Watchlist entry not found');
    return row;
  }

  deleteWatchlist(principal: AuthPrincipal, entryId: string): void {
    const res = this.db.run(`DELETE FROM job_alert_watchlists WHERE id = ? AND user_id = ?`, [
      entryId,
      principal.userId,
    ]);
    if (Number(res.changes) === 0) throw new NotFoundError(`Watchlist entry '${entryId}' not found`);
  }

  evaluateRule(principal: AuthPrincipal, ruleId: string, persistMatches = false): DryRunEvaluationReport {
    const rule = this.db.get<JobAlertRuleRow>(
      `SELECT * FROM job_alert_rules WHERE id = ? AND user_id = ?`,
      [ruleId, principal.userId]
    );
    if (!rule) throw new NotFoundError(`Alert rule '${ruleId}' not found`);

    const rawJobs = this.db.all<RawJobRow>(
      `SELECT id, fingerprint, company_name, title, location, work_mode, experience_level,
              normalized_annual_max, description, skills_json, published_at
       FROM jobs
       WHERE status = 'open'
       ORDER BY COALESCE(published_at, created_at) DESC
       LIMIT 250`
    );

    const candidates: JobCandidateRecord[] = rawJobs.map((j) => {
      let skills: string[] = [];
      try {
        const parsed = JSON.parse(j.skills_json);
        skills = Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
      } catch {
        skills = [];
      }
      return {
        id: j.id,
        fingerprint: j.fingerprint,
        companyName: j.company_name,
        title: j.title,
        location: j.location,
        workMode: j.work_mode,
        experienceLevel: j.experience_level,
        normalizedAnnualMax: j.normalized_annual_max,
        description: j.description,
        skills,
        publishedAt: j.published_at,
      };
    });

    const watchlists = this.listWatchlists(principal);
    const ts = nowIso();
    const report = scoreCandidatesAgainstRule({ rule, candidates, watchlists, nowIsoStr: ts });

    if (persistMatches && report.matches.length > 0) {
      const batchId = generateSortableId('evt');
      const avgScore = Number(
        (report.matches.reduce((acc, m) => acc + m.matchScore, 0) / report.matches.length).toFixed(1)
      );
      this.db.withTransaction((conn) => {
        conn.run(
          `INSERT INTO job_alert_batches (
            id, rule_id, user_id, frequency, matches_included, duplicates_suppressed, avg_match_score, channels_json, dispatched_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            batchId,
            rule.id,
            principal.userId,
            rule.frequency,
            report.matches.length,
            report.duplicatesSuppressed,
            avgScore,
            rule.channels_json,
            ts,
          ]
        );
        for (const m of report.matches) {
          conn.run(
            `INSERT INTO job_alert_matches (
              id, rule_id, user_id, job_id, job_fingerprint, company_name, job_title, location,
              work_mode, normalized_salary_max, match_score, score_breakdown_json, matched_terms_json,
              status, batch_id, matched_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'delivered', ?, ?)
            ON CONFLICT(rule_id, job_fingerprint) DO UPDATE SET
              match_score = excluded.match_score,
              score_breakdown_json = excluded.score_breakdown_json,
              matched_at = excluded.matched_at`,
            [
              generateSortableId('job'),
              rule.id,
              principal.userId,
              m.job.id,
              m.job.fingerprint,
              m.job.companyName,
              m.job.title,
              m.job.location,
              m.job.workMode,
              m.job.normalizedAnnualMax,
              m.matchScore,
              JSON.stringify(m.breakdown),
              JSON.stringify(m.matchedTerms),
              batchId,
              ts,
            ]
          );
        }
        conn.run(
          `UPDATE job_alert_rules SET total_matches_found = total_matches_found + ?, last_evaluated_at = ?, updated_at = ? WHERE id = ?`,
          [report.matches.length, ts, ts, rule.id]
        );
      });
    }

    return report;
  }

  listMatches(principal: AuthPrincipal, ruleId?: string, page = 1, pageSize = 25) {
    const where = ruleId ? 'user_id = ? AND rule_id = ?' : 'user_id = ?';
    const params = ruleId ? [principal.userId, ruleId] : [principal.userId];
    const totalRow = this.db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM job_alert_matches WHERE ${where}`, params);
    const pagination = buildPaginationMeta(page, pageSize, totalRow?.cnt ?? 0);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const rows = this.db.all<JobAlertMatchRow>(
      `SELECT * FROM job_alert_matches WHERE ${where} ORDER BY match_score DESC, matched_at DESC LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );
    return { rows, pagination };
  }

  recordFeedback(
    principal: AuthPrincipal,
    matchId: string,
    signal: AlertFeedbackSignal,
    notes: string
  ): { match: JobAlertMatchRow; updatedPrecision: number } {
    const match = this.db.get<JobAlertMatchRow>(
      `SELECT * FROM job_alert_matches WHERE id = ? AND user_id = ?`,
      [matchId, principal.userId]
    );
    if (!match) throw new NotFoundError(`Alert match '${matchId}' not found`);

    const rule = this.db.get<JobAlertRuleRow>(`SELECT * FROM job_alert_rules WHERE id = ?`, [match.rule_id]);
    const nextPrecision = recalibratePrecisionFromFeedback(rule?.precision_score ?? 0.75, signal);
    const nextStatus = signal === 'applied' ? 'applied' : signal === 'thumbs_up' ? 'saved' : 'dismissed';
    const ts = nowIso();

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO job_alert_feedback (id, match_id, rule_id, user_id, signal, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [generateSortableId('evt'), match.id, match.rule_id, principal.userId, signal, sanitizePlainTextField(notes, 400), ts]
      );
      conn.run(`UPDATE job_alert_matches SET status = ?, interacted_at = ? WHERE id = ?`, [nextStatus, ts, match.id]);
      if (rule) {
        conn.run(`UPDATE job_alert_rules SET precision_score = ?, updated_at = ? WHERE id = ?`, [
          nextPrecision,
          ts,
          rule.id,
        ]);
      }
    });

    const updated = this.db.get<JobAlertMatchRow>(`SELECT * FROM job_alert_matches WHERE id = ?`, [match.id]);
    if (!updated) throw new NotFoundError('Match not found');
    return { match: updated, updatedPrecision: nextPrecision };
  }

  listBatches(principal: AuthPrincipal): JobAlertBatchRow[] {
    return this.db.all<JobAlertBatchRow>(
      `SELECT * FROM job_alert_batches WHERE user_id = ? ORDER BY dispatched_at DESC LIMIT 50`,
      [principal.userId]
    );
  }

  exportRuleMatches(principal: AuthPrincipal, ruleId: string, format: 'json' | 'rss') {
    const report = this.evaluateRule(principal, ruleId, false);
    if (format === 'rss') {
      return {
        contentType: 'application/rss+xml; charset=utf-8',
        filename: `job-alert-${ruleId}.rss`,
        body: serializeAlertMatchesToRss(report.ruleName, report.matches),
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      filename: `job-alert-${ruleId}.json`,
      body: JSON.stringify(report, null, 2),
    };
  }

  getRuleTelemetry(principal: AuthPrincipal, ruleId: string) {
    const rule = this.db.get<JobAlertRuleRow>(
      `SELECT * FROM job_alert_rules WHERE id = ? AND user_id = ?`,
      [ruleId, principal.userId]
    );
    if (!rule) throw new NotFoundError(`Alert rule '${ruleId}' not found`);

    const matches = this.db.all<{ status: string; match_score: number; matched_terms_json: string }>(
      `SELECT status, match_score, matched_terms_json FROM job_alert_matches WHERE rule_id = ? AND user_id = ?`,
      [ruleId, principal.userId]
    );
    const feedback = this.db.all<{ signal: string }>(
      `SELECT signal FROM job_alert_feedback WHERE rule_id = ? AND user_id = ?`,
      [ruleId, principal.userId]
    );

    return {
      telemetry: computeRuleTelemetrySummary({ rule, matches }),
      refinementSuggestions: suggestQueryRefinements(rule, feedback),
    };
  }

  previewRuleDigest(principal: AuthPrincipal, ruleId: string) {
    const report = this.evaluateRule(principal, ruleId, false);
    const ts = nowIso();
    return {
      ruleId: report.ruleId,
      ruleName: report.ruleName,
      matchCount: report.qualifiedCount,
      markdownDigest: buildAlertDigestMarkdown(report.ruleName, report.matches, ts),
      generatedAt: ts,
    };
  }

  applyExcludedKeywordsRefinement(
    principal: AuthPrincipal,
    ruleId: string,
    excludeKeywords: string[],
    minMatchScore?: number
  ): JobAlertRuleRow {
    const rule = this.db.get<JobAlertRuleRow>(
      `SELECT * FROM job_alert_rules WHERE id = ? AND user_id = ?`,
      [ruleId, principal.userId]
    );
    if (!rule) throw new NotFoundError(`Alert rule '${ruleId}' not found`);

    let existing: string[] = [];
    try {
      const parsed = JSON.parse(rule.excluded_keywords_json);
      existing = Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
    } catch {
      existing = [];
    }
    const merged = [
      ...new Set([
        ...existing,
        ...excludeKeywords.map((k) => sanitizePlainTextField(k, 60)).filter(Boolean),
      ]),
    ];
    const nextScore = minMatchScore ?? rule.min_match_score;
    const ts = nowIso();

    this.db.run(
      `UPDATE job_alert_rules SET excluded_keywords_json = ?, min_match_score = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [JSON.stringify(merged), nextScore, ts, ruleId, principal.userId]
    );
    const updated = this.db.get<JobAlertRuleRow>(`SELECT * FROM job_alert_rules WHERE id = ?`, [ruleId]);
    if (!updated) throw new NotFoundError('Alert rule not found');
    return updated;
  }
}
