import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  compileBooleanAst,
  JobDiscoveryEngine,
  safeParseStringArray,
} from './job-discovery.engine.js';
import type {
  CreateFeedBody,
  CreateQueryBody,
  DiscoveryAnalyticsSummary,
  DiscoveryFeedRow,
  DiscoveryQueryRow,
  DiscoverySearchBody,
  EvaluatedJobMatch,
  JobRecordRow,
  MatchEvaluationRow,
  RecommendationTier,
  TriageDecisionRow,
  TriageDecisionType,
  TriageUpsertBody,
  UpdateFeedBody,
  UpdateQueryBody,
  WorkMode,
} from './job-discovery.types.js';

export class JobDiscoveryService {
  private readonly db: DatabaseConnection;
  private readonly engine = new JobDiscoveryEngine();

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  runDiscoverySearch(
    principal: AuthPrincipal,
    body: DiscoverySearchBody
  ): { items: EvaluatedJobMatch[]; pagination: PaginationMeta; astPreview: Record<string, unknown> } {
    const now = nowIso();
    const jobs = this.db.all<JobRecordRow & Record<string, SqlParam>>(
      `SELECT id, company_name, title, department, location, work_mode, employment_type,
              experience_level, salary_min, salary_max, salary_currency,
              normalized_annual_min, normalized_annual_max, description,
              requirements_json, skills_json, benefits_json, apply_url, source, status,
              published_at, created_at
       FROM jobs
       WHERE status = 'open'
       ORDER BY COALESCE(published_at, created_at) DESC
       LIMIT 500;`,
      []
    );

    const triageRows = this.db.all<Pick<TriageDecisionRow, 'job_id' | 'decision'> & Record<string, SqlParam>>(
      `SELECT job_id, decision FROM job_triage_decisions WHERE user_id = ?;`,
      [principal.userId]
    );
    const triageMap = new Map<string, TriageDecisionType>();
    for (const row of triageRows) {
      triageMap.set(row.job_id, row.decision);
    }

    const ranked = this.engine.rankAndFilterJobs(jobs, body, triageMap, now);

    if (body.persistEvaluations && ranked.length > 0) {
      const topSlice = ranked.slice(0, 60);
      this.db.withTransaction((conn) => {
        for (const item of topSlice) {
          const evalId = generateSortableId('job');
          conn.run(
            `INSERT INTO job_match_evaluations (
               id, user_id, job_id, query_id, overall_score, skill_score,
               compensation_score, location_score, seniority_score, freshness_score,
               matched_skills_json, missing_skills_json, cola_adjusted_min,
               cola_adjusted_max, recommendation_tier, explanation_summary, evaluated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id, job_id) DO UPDATE SET
               query_id = excluded.query_id,
               overall_score = excluded.overall_score,
               skill_score = excluded.skill_score,
               compensation_score = excluded.compensation_score,
               location_score = excluded.location_score,
               seniority_score = excluded.seniority_score,
               freshness_score = excluded.freshness_score,
               matched_skills_json = excluded.matched_skills_json,
               missing_skills_json = excluded.missing_skills_json,
               cola_adjusted_min = excluded.cola_adjusted_min,
               cola_adjusted_max = excluded.cola_adjusted_max,
               recommendation_tier = excluded.recommendation_tier,
               explanation_summary = excluded.explanation_summary,
               evaluated_at = excluded.evaluated_at;`,
            [
              evalId,
              principal.userId,
              item.job.id,
              body.queryId ?? null,
              item.scores.overall,
              item.scores.skill,
              item.scores.compensation,
              item.scores.location,
              item.scores.seniority,
              item.scores.freshness,
              JSON.stringify(item.matchedSkills),
              JSON.stringify(item.missingSkills),
              item.colaAdjustedMin,
              item.colaAdjustedMax,
              item.recommendationTier,
              item.explanationSummary,
              now,
            ]
          );
        }

        if (body.queryId) {
          conn.run(
            `UPDATE job_search_queries
             SET execution_count = execution_count + 1, last_executed_at = ?, updated_at = ?
             WHERE id = ? AND user_id = ?;`,
            [now, now, body.queryId, principal.userId]
          );
        }
      });
    }

    const pagination = buildPaginationMeta(body.page, body.pageSize, ranked.length);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const pagedItems = ranked.slice(offset, offset + pagination.pageSize);
    const astPreview = compileBooleanAst(body.booleanQuery) as unknown as Record<string, unknown>;

    return { items: pagedItems, pagination, astPreview };
  }

  listQueries(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<DiscoveryQueryRow & Record<string, SqlParam>>(
      `SELECT * FROM job_search_queries
       WHERE user_id = ?
       ORDER BY is_pinned DESC, updated_at DESC;`,
      [principal.userId]
    );
    return rows.map((row) => this.mapQueryRow(row));
  }

  createQuery(principal: AuthPrincipal, body: CreateQueryBody): Record<string, unknown> {
    if (
      body.minAnnualUsd !== undefined &&
      body.minAnnualUsd !== null &&
      body.maxAnnualUsd !== undefined &&
      body.maxAnnualUsd !== null &&
      body.minAnnualUsd > body.maxAnnualUsd
    ) {
      throw new ValidationError('minAnnualUsd cannot exceed maxAnnualUsd');
    }

    const id = generateSortableId('sch');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(body.name, 120);
    const cleanQuery = sanitizePlainTextField(body.rawQuery, 600);
    const ast = compileBooleanAst(cleanQuery);

    this.db.run(
      `INSERT INTO job_search_queries (
         id, user_id, name, raw_query, parsed_ast_json, target_locations_json,
         work_modes_json, experience_levels_json, min_annual_usd, max_annual_usd,
         required_skills_json, excluded_companies_json, alert_cadence, is_pinned,
         execution_count, last_executed_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?);`,
      [
        id,
        principal.userId,
        cleanName,
        cleanQuery,
        JSON.stringify(ast),
        JSON.stringify(body.targetLocations),
        JSON.stringify(body.workModes),
        JSON.stringify(body.experienceLevels),
        body.minAnnualUsd ?? null,
        body.maxAnnualUsd ?? null,
        JSON.stringify(body.requiredSkills),
        JSON.stringify(body.excludedCompanies),
        body.alertCadence,
        body.isPinned ? 1 : 0,
        now,
        now,
      ]
    );

    const created = this.db.get<DiscoveryQueryRow>(
      `SELECT * FROM job_search_queries WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!created) throw new NotFoundError('JobSearchQuery', id);
    return this.mapQueryRow(created);
  }

  updateQuery(
    principal: AuthPrincipal,
    queryId: string,
    patch: UpdateQueryBody
  ): Record<string, unknown> {
    const existing = this.db.get<DiscoveryQueryRow>(
      `SELECT * FROM job_search_queries WHERE id = ? AND user_id = ?;`,
      [queryId, principal.userId]
    );
    if (!existing) throw new NotFoundError('JobSearchQuery', queryId);

    const nextRawQuery = patch.rawQuery
      ? sanitizePlainTextField(patch.rawQuery, 600)
      : existing.raw_query;
    const nextAstJson = patch.rawQuery
      ? JSON.stringify(compileBooleanAst(nextRawQuery))
      : existing.parsed_ast_json;
    const now = nowIso();

    this.db.run(
      `UPDATE job_search_queries
       SET name = ?, raw_query = ?, parsed_ast_json = ?, target_locations_json = ?,
           work_modes_json = ?, experience_levels_json = ?, min_annual_usd = ?,
           max_annual_usd = ?, required_skills_json = ?, excluded_companies_json = ?,
           alert_cadence = ?, is_pinned = ?, updated_at = ?
       WHERE id = ? AND user_id = ?;`,
      [
        patch.name ? sanitizePlainTextField(patch.name, 120) : existing.name,
        nextRawQuery,
        nextAstJson,
        patch.targetLocations
          ? JSON.stringify(patch.targetLocations)
          : existing.target_locations_json,
        patch.workModes ? JSON.stringify(patch.workModes) : existing.work_modes_json,
        patch.experienceLevels
          ? JSON.stringify(patch.experienceLevels)
          : existing.experience_levels_json,
        patch.minAnnualUsd !== undefined ? patch.minAnnualUsd : existing.min_annual_usd,
        patch.maxAnnualUsd !== undefined ? patch.maxAnnualUsd : existing.max_annual_usd,
        patch.requiredSkills
          ? JSON.stringify(patch.requiredSkills)
          : existing.required_skills_json,
        patch.excludedCompanies
          ? JSON.stringify(patch.excludedCompanies)
          : existing.excluded_companies_json,
        patch.alertCadence ?? existing.alert_cadence,
        patch.isPinned !== undefined ? (patch.isPinned ? 1 : 0) : existing.is_pinned,
        now,
        queryId,
        principal.userId,
      ]
    );

    const updated = this.db.get<DiscoveryQueryRow>(
      `SELECT * FROM job_search_queries WHERE id = ? AND user_id = ?;`,
      [queryId, principal.userId]
    );
    if (!updated) throw new NotFoundError('JobSearchQuery', queryId);
    return this.mapQueryRow(updated);
  }

  deleteQuery(principal: AuthPrincipal, queryId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM job_search_queries WHERE id = ? AND user_id = ?;`,
      [queryId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('JobSearchQuery', queryId);
    }
    return { deleted: true, id: queryId };
  }

  listFeeds(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<DiscoveryFeedRow & Record<string, SqlParam>>(
      `SELECT * FROM job_discovery_feeds WHERE user_id = ? ORDER BY updated_at DESC;`,
      [principal.userId]
    );
    return rows.map((r) => this.mapFeedRow(r));
  }

  createFeed(principal: AuthPrincipal, body: CreateFeedBody): Record<string, unknown> {
    const id = generateSortableId('imp');
    const now = nowIso();
    this.db.run(
      `INSERT INTO job_discovery_feeds (
         id, user_id, name, source_type, feed_url, boolean_query, filters_json,
         sync_interval_minutes, status, last_synced_at, last_error_message,
         total_ingested, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, NULL, 0, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.name, 120),
        body.sourceType,
        sanitizePlainTextField(body.feedUrl, 500),
        sanitizePlainTextField(body.booleanQuery, 500),
        JSON.stringify(body.filters),
        body.syncIntervalMinutes,
        now,
        now,
      ]
    );
    const created = this.db.get<DiscoveryFeedRow>(
      `SELECT * FROM job_discovery_feeds WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!created) throw new NotFoundError('JobDiscoveryFeed', id);
    return this.mapFeedRow(created);
  }

  updateFeed(
    principal: AuthPrincipal,
    feedId: string,
    patch: UpdateFeedBody
  ): Record<string, unknown> {
    const existing = this.db.get<DiscoveryFeedRow>(
      `SELECT * FROM job_discovery_feeds WHERE id = ? AND user_id = ?;`,
      [feedId, principal.userId]
    );
    if (!existing) throw new NotFoundError('JobDiscoveryFeed', feedId);

    const now = nowIso();
    this.db.run(
      `UPDATE job_discovery_feeds
       SET name = ?, boolean_query = ?, sync_interval_minutes = ?, status = ?, updated_at = ?
       WHERE id = ? AND user_id = ?;`,
      [
        patch.name ? sanitizePlainTextField(patch.name, 120) : existing.name,
        patch.booleanQuery !== undefined
          ? sanitizePlainTextField(patch.booleanQuery, 500)
          : existing.boolean_query,
        patch.syncIntervalMinutes ?? existing.sync_interval_minutes,
        patch.status ?? existing.status,
        now,
        feedId,
        principal.userId,
      ]
    );
    const updated = this.db.get<DiscoveryFeedRow>(
      `SELECT * FROM job_discovery_feeds WHERE id = ? AND user_id = ?;`,
      [feedId, principal.userId]
    );
    if (!updated) throw new NotFoundError('JobDiscoveryFeed', feedId);
    return this.mapFeedRow(updated);
  }

  upsertTriageDecision(principal: AuthPrincipal, body: TriageUpsertBody): Record<string, unknown> {
    const job = this.db.get<{ id: string }>(`SELECT id FROM jobs WHERE id = ?;`, [body.jobId]);
    if (!job) throw new NotFoundError('Job', body.jobId);

    if (body.decision === 'snoozed' && !body.snoozeUntil) {
      throw new ValidationError('snoozeUntil is required when decision is snoozed');
    }

    const id = generateSortableId('flg');
    const now = nowIso();
    const cleanNotes = sanitizePlainTextField(body.notes, 2000);

    this.db.run(
      `INSERT INTO job_triage_decisions (
         id, user_id, job_id, decision, dismiss_reason, priority_rank,
         snooze_until, tags_json, notes, decided_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, job_id) DO UPDATE SET
         decision = excluded.decision,
         dismiss_reason = excluded.dismiss_reason,
         priority_rank = excluded.priority_rank,
         snooze_until = excluded.snooze_until,
         tags_json = excluded.tags_json,
         notes = excluded.notes,
         updated_at = excluded.updated_at;`,
      [
        id,
        principal.userId,
        body.jobId,
        body.decision,
        body.dismissReason ?? null,
        body.priorityRank,
        body.snoozeUntil ?? null,
        JSON.stringify(body.tags),
        cleanNotes,
        now,
        now,
      ]
    );

    const row = this.db.get<TriageDecisionRow>(
      `SELECT * FROM job_triage_decisions WHERE user_id = ? AND job_id = ?;`,
      [principal.userId, body.jobId]
    );
    if (!row) throw new NotFoundError('JobTriageDecision', body.jobId);

    return {
      id: row.id,
      jobId: row.job_id,
      decision: row.decision,
      dismissReason: row.dismiss_reason,
      priorityRank: row.priority_rank,
      snoozeUntil: row.snooze_until,
      tags: safeParseStringArray(row.tags_json),
      notes: row.notes,
      decidedAt: row.decided_at,
      updatedAt: row.updated_at,
    };
  }

  listTriageQueue(
    principal: AuthPrincipal,
    decisionFilter?: TriageDecisionType,
    page = 1,
    pageSize = 25
  ): { items: Array<Record<string, unknown>>; pagination: PaginationMeta } {
    const whereClause = decisionFilter
      ? `WHERE t.user_id = ? AND t.decision = ?`
      : `WHERE t.user_id = ?`;
    const params: SqlParam[] = decisionFilter
      ? [principal.userId, decisionFilter]
      : [principal.userId];

    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM job_triage_decisions t ${whereClause};`,
      params
    );
    const total = Number(countRow?.cnt ?? 0);
    const pagination = buildPaginationMeta(page, pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<
      TriageDecisionRow & { company_name: string; title: string; location: string; work_mode: WorkMode } & Record<string, SqlParam>
    >(
      `SELECT t.*, j.company_name, j.title, j.location, j.work_mode
       FROM job_triage_decisions t
       JOIN jobs j ON j.id = t.job_id
       ${whereClause}
       ORDER BY t.priority_rank ASC, t.updated_at DESC
       LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );

    const items = rows.map((row) => ({
      id: row.id,
      jobId: row.job_id,
      companyName: row.company_name,
      jobTitle: row.title,
      location: row.location,
      workMode: row.work_mode,
      decision: row.decision,
      dismissReason: row.dismiss_reason,
      priorityRank: row.priority_rank,
      snoozeUntil: row.snooze_until,
      tags: safeParseStringArray(row.tags_json),
      notes: row.notes,
      decidedAt: row.decided_at,
      updatedAt: row.updated_at,
    }));

    return { items, pagination };
  }

  getAnalyticsSummary(principal: AuthPrincipal): DiscoveryAnalyticsSummary {
    const evalRows = this.db.all<MatchEvaluationRow & { work_mode: WorkMode; normalized_annual_max: number | null } & Record<string, SqlParam>>(
      `SELECT e.*, j.work_mode, j.normalized_annual_max
       FROM job_match_evaluations e
       JOIN jobs j ON j.id = e.job_id
       WHERE e.user_id = ?;`,
      [principal.userId]
    );

    const tierDistribution: Record<RecommendationTier, number> = {
      top_pick: 0,
      strong_fit: 0,
      stretch: 0,
      monitor: 0,
      skip: 0,
    };
    const workModeBreakdown: Record<WorkMode, number> = {
      remote: 0,
      hybrid: 0,
      onsite: 0,
    };
    const missingSkillCounts = new Map<string, number>();
    const salaries: number[] = [];
    let scoreSum = 0;

    for (const row of evalRows) {
      scoreSum += row.overall_score;
      tierDistribution[row.recommendation_tier] += 1;
      workModeBreakdown[row.work_mode] += 1;
      if (row.normalized_annual_max !== null && row.normalized_annual_max > 0) {
        salaries.push(row.normalized_annual_max);
      }
      for (const skill of safeParseStringArray(row.missing_skills_json)) {
        missingSkillCounts.set(skill, (missingSkillCounts.get(skill) ?? 0) + 1);
      }
    }

    salaries.sort((a, b) => a - b);
    const midIdx = Math.floor(salaries.length / 2);

    const funnelRow = this.db.get<{
      shortlisted_count: number;
      deep_dive_count: number;
      applied_count: number;
      snoozed_count: number;
      dismissed_count: number;
    }>(`SELECT * FROM v_job_discovery_user_funnel WHERE user_id = ?;`, [principal.userId]);

    const topMissingSkills = Array.from(missingSkillCounts.entries())
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalEvaluatedJobs: evalRows.length,
      avgOverallScore:
        evalRows.length > 0 ? Math.round((scoreSum / evalRows.length) * 10) / 10 : 0,
      tierDistribution,
      triageFunnel: {
        shortlisted: Number(funnelRow?.shortlisted_count ?? 0),
        deep_dive: Number(funnelRow?.deep_dive_count ?? 0),
        applied: Number(funnelRow?.applied_count ?? 0),
        snoozed: Number(funnelRow?.snoozed_count ?? 0),
        dismissed: Number(funnelRow?.dismissed_count ?? 0),
      },
      topMissingSkills,
      workModeBreakdown,
      compensationBands: {
        minObserved: salaries[0] ?? null,
        medianObserved: salaries.length > 0 ? (salaries[midIdx] ?? null) : null,
        maxObserved: salaries.length > 0 ? (salaries[salaries.length - 1] ?? null) : null,
      },
    };
  }

  exportRankedMatchesCsv(principal: AuthPrincipal, tierFilter?: RecommendationTier): string {
    const whereClause = tierFilter
      ? `WHERE e.user_id = ? AND e.recommendation_tier = ?`
      : `WHERE e.user_id = ?`;
    const params: SqlParam[] = tierFilter
      ? [principal.userId, tierFilter]
      : [principal.userId];

    const rows = this.db.all<
      {
        job_id: string;
        company_name: string;
        title: string;
        location: string;
        work_mode: string;
        overall_score: number;
        skill_score: number;
        compensation_score: number;
        cola_adjusted_max: number | null;
        recommendation_tier: string;
        evaluated_at: string;
      } & Record<string, SqlParam>
    >(
      `SELECT e.job_id, j.company_name, j.title, j.location, j.work_mode,
              e.overall_score, e.skill_score, e.compensation_score,
              e.cola_adjusted_max, e.recommendation_tier, e.evaluated_at
       FROM job_match_evaluations e
       JOIN jobs j ON j.id = e.job_id
       ${whereClause}
       ORDER BY e.overall_score DESC
       LIMIT 500;`,
      params
    );

    const escapeCsv = (val: unknown): string => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replaceAll('"', '""')}"`;
      }
      return str;
    };

    const lines = [
      'job_id,company,title,location,work_mode,overall_score,skill_score,compensation_score,cola_adjusted_max,tier,evaluated_at',
    ];
    for (const r of rows) {
      lines.push(
        [
          r.job_id,
          r.company_name,
          r.title,
          r.location,
          r.work_mode,
          r.overall_score,
          r.skill_score,
          r.compensation_score,
          r.cola_adjusted_max ?? '',
          r.recommendation_tier,
          r.evaluated_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    return lines.join('\n');
  }

  private mapQueryRow(row: DiscoveryQueryRow): Record<string, unknown> {
    let parsedAst: unknown = {};
    try {
      parsedAst = JSON.parse(row.parsed_ast_json);
    } catch {
      parsedAst = {};
    }
    return {
      id: row.id,
      name: row.name,
      rawQuery: row.raw_query,
      parsedAst,
      targetLocations: safeParseStringArray(row.target_locations_json),
      workModes: safeParseStringArray(row.work_modes_json),
      experienceLevels: safeParseStringArray(row.experience_levels_json),
      minAnnualUsd: row.min_annual_usd,
      maxAnnualUsd: row.max_annual_usd,
      requiredSkills: safeParseStringArray(row.required_skills_json),
      excludedCompanies: safeParseStringArray(row.excluded_companies_json),
      alertCadence: row.alert_cadence,
      isPinned: row.is_pinned === 1,
      executionCount: row.execution_count,
      lastExecutedAt: row.last_executed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapFeedRow(row: DiscoveryFeedRow): Record<string, unknown> {
    let filters: unknown = {};
    try {
      filters = JSON.parse(row.filters_json);
    } catch {
      filters = {};
    }
    return {
      id: row.id,
      name: row.name,
      sourceType: row.source_type,
      feedUrl: row.feed_url,
      booleanQuery: row.boolean_query,
      filters,
      syncIntervalMinutes: row.sync_interval_minutes,
      status: row.status,
      lastSyncedAt: row.last_synced_at,
      lastErrorMessage: row.last_error_message,
      totalIngested: row.total_ingested,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
