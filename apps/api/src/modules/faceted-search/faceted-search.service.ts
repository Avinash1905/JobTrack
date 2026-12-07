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
  buildSynonymLookup,
  computeFacetDistribution,
  evaluateAndRankJobs,
  mergeDirectivesIntoFacets,
  parseStructuredSearchQuery,
  suggestFilterRelaxations,
} from './faceted-search.engine.js';
import {
  FacetFilterInputSchema,
  type CreatePresetRequest,
  type CreateSynonymRuleInput,
  type ExecuteSearchRequest,
  type FacetFilterInput,
  type JobSearchCandidateRow,
  type RankedSearchHit,
  type SearchAnalyticsOverview,
  type SearchFacetDistribution,
  type SearchFilterPresetDto,
  type SearchFilterPresetRow,
  type SearchRelaxationSuggestion,
  type SearchSynonymRuleRow,
  type UpdatePresetRequest,
} from './faceted-search.types.js';

export class FacetedSearchService {
  constructor(private readonly db: DatabaseConnection) {}

  private mapPresetRow(row: SearchFilterPresetRow): SearchFilterPresetDto {
    let parsedFacets: FacetFilterInput = FacetFilterInputSchema.parse({});
    try {
      const raw: unknown = JSON.parse(row.facets_json || '{}');
      parsedFacets = FacetFilterInputSchema.parse(raw);
    } catch {
      parsedFacets = FacetFilterInputSchema.parse({});
    }
    return {
      id: row.id,
      userId: row.user_id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      rawQuery: row.raw_query,
      facets: parsedFacets,
      sortField: row.sort_field,
      sortDirection: row.sort_direction,
      isPinned: row.is_pinned === 1,
      isShared: row.is_shared === 1,
      alertEnabled: row.alert_enabled === 1,
      alertCadence: row.alert_cadence,
      alertThresholdScore: row.alert_threshold_score,
      executionCount: row.execution_count,
      lastResultCount: row.last_result_count,
      lastExecutedAt: row.last_executed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private getOwnedOrSharedPreset(principal: AuthPrincipal, presetId: string): SearchFilterPresetRow {
    const row = this.db.get<SearchFilterPresetRow>(
      `SELECT p.* FROM search_filter_presets p
       LEFT JOIN search_filter_shares s ON s.preset_id = p.id AND s.shared_with_user_id = ?
       WHERE p.id = ? AND (p.user_id = ? OR s.shared_with_user_id = ? OR (p.is_shared = 1 AND p.organization_id = ?))`,
      [principal.userId, presetId, principal.userId, principal.userId, principal.organizationId ?? null]
    );
    if (!row) {
      throw new NotFoundError('SearchFilterPreset', presetId);
    }
    return row;
  }

  createPreset(principal: AuthPrincipal, input: CreatePresetRequest): SearchFilterPresetDto {
    if (
      input.facets.salaryMinAnnual !== null &&
      input.facets.salaryMaxAnnual !== null &&
      input.facets.salaryMinAnnual > input.facets.salaryMaxAnnual
    ) {
      throw new ValidationError('Minimum salary cannot exceed maximum salary');
    }

    const id = generateSortableId('sch');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(input.name, 80);
    const cleanDesc = sanitizePlainTextField(input.description, 400);
    const cleanQuery = sanitizePlainTextField(input.rawQuery, 500);

    this.db.run(
      `INSERT INTO search_filter_presets (
        id, user_id, organization_id, name, description, raw_query, facets_json,
        sort_field, sort_direction, is_pinned, is_shared, alert_enabled,
        alert_cadence, alert_threshold_score, execution_count, last_result_count,
        last_executed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?, ?)`,
      [
        id,
        principal.userId,
        principal.organizationId ?? null,
        cleanName,
        cleanDesc,
        cleanQuery,
        JSON.stringify(input.facets),
        input.sortField,
        input.sortDirection,
        input.isPinned ? 1 : 0,
        input.isShared ? 1 : 0,
        input.alertEnabled ? 1 : 0,
        input.alertCadence,
        input.alertThresholdScore,
        now,
        now,
      ]
    );

    const created = this.db.get<SearchFilterPresetRow>(
      `SELECT * FROM search_filter_presets WHERE id = ?`,
      [id]
    );
    if (!created) throw new NotFoundError('SearchFilterPreset', id);
    return this.mapPresetRow(created);
  }

  listPresets(
    principal: AuthPrincipal,
    options: { page: number; pageSize: number; pinnedOnly?: boolean; alertEnabledOnly?: boolean; search?: string }
  ): { items: SearchFilterPresetDto[]; pagination: PaginationMeta } {
    const conditions: string[] = [
      '(p.user_id = ? OR s.shared_with_user_id = ?)',
    ];
    const params: SqlParam[] = [principal.userId, principal.userId];

    if (options.pinnedOnly) {
      conditions.push('p.is_pinned = 1');
    }
    if (options.alertEnabledOnly) {
      conditions.push('p.alert_enabled = 1');
    }
    if (options.search && options.search.trim().length > 0) {
      conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.raw_query) LIKE ?)');
      const term = `%${options.search.trim().toLowerCase()}%`;
      params.push(term, term);
    }

    const whereClause = conditions.join(' AND ');
    const countRow = this.db.get<{ total: number }>(
      `SELECT COUNT(DISTINCT p.id) AS total
       FROM search_filter_presets p
       LEFT JOIN search_filter_shares s ON s.preset_id = p.id
       WHERE ${whereClause}`,
      params
    );
    const total = countRow?.total ?? 0;
    const pagination = buildPaginationMeta(options.page, options.pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<SearchFilterPresetRow>(
      `SELECT DISTINCT p.*
       FROM search_filter_presets p
       LEFT JOIN search_filter_shares s ON s.preset_id = p.id
       WHERE ${whereClause}
       ORDER BY p.is_pinned DESC, p.updated_at DESC
       LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );

    return {
      items: rows.map((r) => this.mapPresetRow(r)),
      pagination,
    };
  }

  getPreset(principal: AuthPrincipal, presetId: string): SearchFilterPresetDto {
    return this.mapPresetRow(this.getOwnedOrSharedPreset(principal, presetId));
  }

  updatePreset(
    principal: AuthPrincipal,
    presetId: string,
    patch: UpdatePresetRequest
  ): SearchFilterPresetDto {
    const existing = this.db.get<SearchFilterPresetRow>(
      `SELECT * FROM search_filter_presets WHERE id = ? AND user_id = ?`,
      [presetId, principal.userId]
    );
    if (!existing) {
      throw new NotFoundError('SearchFilterPreset', presetId);
    }

    const current = this.mapPresetRow(existing);
    const nextFacets = patch.facets ?? current.facets;
    if (
      nextFacets.salaryMinAnnual !== null &&
      nextFacets.salaryMaxAnnual !== null &&
      nextFacets.salaryMinAnnual > nextFacets.salaryMaxAnnual
    ) {
      throw new ValidationError('Minimum salary cannot exceed maximum salary');
    }

    const now = nowIso();
    this.db.run(
      `UPDATE search_filter_presets
       SET name = ?, description = ?, raw_query = ?, facets_json = ?,
           sort_field = ?, sort_direction = ?, is_pinned = ?, is_shared = ?,
           alert_enabled = ?, alert_cadence = ?, alert_threshold_score = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        patch.name !== undefined ? sanitizePlainTextField(patch.name, 80) : current.name,
        patch.description !== undefined ? sanitizePlainTextField(patch.description, 400) : current.description,
        patch.rawQuery !== undefined ? sanitizePlainTextField(patch.rawQuery, 500) : current.rawQuery,
        JSON.stringify(nextFacets),
        patch.sortField ?? current.sortField,
        patch.sortDirection ?? current.sortDirection,
        (patch.isPinned ?? current.isPinned) ? 1 : 0,
        (patch.isShared ?? current.isShared) ? 1 : 0,
        (patch.alertEnabled ?? current.alertEnabled) ? 1 : 0,
        patch.alertCadence ?? current.alertCadence,
        patch.alertThresholdScore ?? current.alertThresholdScore,
        now,
        presetId,
        principal.userId,
      ]
    );

    return this.getPreset(principal, presetId);
  }

  deletePreset(principal: AuthPrincipal, presetId: string): { deleted: boolean; presetId: string } {
    const res = this.db.run(
      `DELETE FROM search_filter_presets WHERE id = ? AND user_id = ?`,
      [presetId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('SearchFilterPreset', presetId);
    }
    return { deleted: true, presetId };
  }

  clonePreset(principal: AuthPrincipal, presetId: string, newName?: string): SearchFilterPresetDto {
    const source = this.getPreset(principal, presetId);
    return this.createPreset(principal, {
      name: newName ? sanitizePlainTextField(newName, 80) : `${source.name} (Copy)`,
      description: source.description,
      rawQuery: source.rawQuery,
      facets: source.facets,
      sortField: source.sortField,
      sortDirection: source.sortDirection,
      isPinned: false,
      isShared: false,
      alertEnabled: false,
      alertCadence: source.alertCadence,
      alertThresholdScore: source.alertThresholdScore,
    });
  }

  sharePreset(
    principal: AuthPrincipal,
    presetId: string,
    recipientUserId: string,
    permissionLevel: 'view' | 'clone' | 'edit'
  ): { shareId: string; presetId: string; recipientUserId: string; permissionLevel: string } {
    const existing = this.db.get<SearchFilterPresetRow>(
      `SELECT * FROM search_filter_presets WHERE id = ? AND user_id = ?`,
      [presetId, principal.userId]
    );
    if (!existing) throw new NotFoundError('SearchFilterPreset', presetId);
    if (recipientUserId === principal.userId) {
      throw new ValidationError('Cannot share a search preset with yourself');
    }

    const shareId = generateSortableId('sch');
    const now = nowIso();
    this.db.run(
      `INSERT INTO search_filter_shares (id, preset_id, shared_with_user_id, permission_level, granted_by_user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(preset_id, shared_with_user_id) DO UPDATE SET permission_level = excluded.permission_level`,
      [shareId, presetId, recipientUserId, permissionLevel, principal.userId, now]
    );
    return { shareId, presetId, recipientUserId, permissionLevel };
  }

  listSynonyms(): SearchSynonymRuleRow[] {
    return this.db.all<SearchSynonymRuleRow>(
      `SELECT * FROM search_synonym_rules ORDER BY domain_group ASC, canonical_term ASC`
    );
  }

  createSynonymRule(principal: AuthPrincipal, input: CreateSynonymRuleInput): SearchSynonymRuleRow {
    const id = generateSortableId('sch');
    const now = nowIso();
    const canonical = sanitizePlainTextField(input.canonicalTerm, 80).toLowerCase();
    const synonym = sanitizePlainTextField(input.synonymTerm, 80).toLowerCase();
    if (canonical === synonym) {
      throw new ValidationError('Canonical term and synonym term must differ');
    }

    this.db.run(
      `INSERT INTO search_synonym_rules (id, canonical_term, synonym_term, domain_group, boost_weight, is_bidirectional, created_by_user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(canonical_term, synonym_term, domain_group) DO UPDATE SET
         boost_weight = excluded.boost_weight,
         is_bidirectional = excluded.is_bidirectional`,
      [
        id,
        canonical,
        synonym,
        input.domainGroup,
        input.boostWeight,
        input.isBidirectional ? 1 : 0,
        principal.userId,
        now,
      ]
    );

    const row = this.db.get<SearchSynonymRuleRow>(
      `SELECT * FROM search_synonym_rules WHERE canonical_term = ? AND synonym_term = ? AND domain_group = ?`,
      [canonical, synonym, input.domainGroup]
    );
    if (!row) throw new NotFoundError('SearchSynonymRule', id);
    return row;
  }

  executeSearch(
    principal: AuthPrincipal,
    request: ExecuteSearchRequest
  ): {
    hits: RankedSearchHit[];
    pagination: PaginationMeta;
    facetDistribution: SearchFacetDistribution | null;
    relaxationSuggestions: SearchRelaxationSuggestion[];
    effectiveFacets: FacetFilterInput;
    parsedQuery: ReturnType<typeof parseStructuredSearchQuery>;
    latencyMs: number;
  } {
    const startedAt = Date.now();
    let baseRawQuery = request.rawQuery;
    let baseFacets = request.facets;
    let sortField = request.sortField;
    let sortDirection = request.sortDirection;

    if (request.presetId) {
      const preset = this.getPreset(principal, request.presetId);
      if (!baseRawQuery.trim()) baseRawQuery = preset.rawQuery;
      baseFacets = preset.facets;
      sortField = preset.sortField;
      sortDirection = preset.sortDirection;
    }

    const dbSynonyms = this.listSynonyms();
    const synonymLookup = buildSynonymLookup(dbSynonyms);
    const parsedQuery = parseStructuredSearchQuery(
      baseRawQuery,
      synonymLookup,
      request.applySynonyms
    );
    const effectiveFacets = mergeDirectivesIntoFacets(baseFacets, parsedQuery.directives);

    const candidates = this.db.all<JobSearchCandidateRow>(
      `SELECT id, company_name, title, location, work_mode, employment_type, experience_level,
              normalized_annual_min, normalized_annual_max, salary_currency, description,
              skills_json, requirements_json, source, status, published_at, created_at
       FROM jobs
       WHERE status = 'open'
       ORDER BY published_at DESC, created_at DESC
       LIMIT 1500`
    );

    const ranked = evaluateAndRankJobs(
      candidates,
      parsedQuery,
      effectiveFacets,
      synonymLookup,
      request.applySynonyms,
      sortField,
      sortDirection
    );

    const pagination = buildPaginationMeta(request.page, request.pageSize, ranked.length);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const pagedHits = ranked.slice(offset, offset + pagination.pageSize);

    const facetDistribution = request.includeFacetCounts
      ? computeFacetDistribution(ranked)
      : null;

    const relaxationSuggestions =
      ranked.length === 0
        ? suggestFilterRelaxations(
            candidates,
            parsedQuery,
            effectiveFacets,
            synonymLookup,
            request.applySynonyms
          )
        : [];

    const latencyMs = Math.max(1, Date.now() - startedAt);
    const topScore = ranked[0]?.relevanceScore ?? 0;
    const avgScore =
      ranked.length > 0
        ? Math.round((ranked.reduce((sum, item) => sum + item.relevanceScore, 0) / ranked.length) * 10) / 10
        : 0;

    const logId = generateSortableId('evt');
    this.db.run(
      `INSERT INTO search_execution_logs (
        id, user_id, preset_id, raw_query, normalized_ast_json, active_facets_json,
        result_count, top_score, avg_score, latency_ms, zero_result_flag, source_surface, executed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        logId,
        principal.userId,
        request.presetId ?? null,
        baseRawQuery,
        JSON.stringify(parsedQuery),
        JSON.stringify(effectiveFacets),
        ranked.length,
        topScore,
        avgScore,
        latencyMs,
        ranked.length === 0 ? 1 : 0,
        request.surface,
        nowIso(),
      ]
    );

    return {
      hits: pagedHits,
      pagination,
      facetDistribution,
      relaxationSuggestions,
      effectiveFacets,
      parsedQuery,
      latencyMs,
    };
  }

  getAnalytics(principal: AuthPrincipal): SearchAnalyticsOverview {
    const presetAgg = this.db.get<{
      totalPresets: number;
      pinnedPresets: number;
      alertEnabledPresets: number;
    }>(
      `SELECT
         COUNT(*) AS totalPresets,
         COALESCE(SUM(is_pinned), 0) AS pinnedPresets,
         COALESCE(SUM(alert_enabled), 0) AS alertEnabledPresets
       FROM search_filter_presets
       WHERE user_id = ?`,
      [principal.userId]
    );

    const logAgg = this.db.get<{
      totalExecutions: number;
      zeroResultExecutions: number;
      avgLatencyMs: number;
      avgResultsPerSearch: number;
    }>(
      `SELECT
         COUNT(*) AS totalExecutions,
         COALESCE(SUM(zero_result_flag), 0) AS zeroResultExecutions,
         COALESCE(ROUND(AVG(latency_ms), 2), 0) AS avgLatencyMs,
         COALESCE(ROUND(AVG(result_count), 2), 0) AS avgResultsPerSearch
       FROM search_execution_logs
       WHERE user_id = ?`,
      [principal.userId]
    );

    const zeroQueries = this.db.all<{
      rawQuery: string;
      failureCount: number;
      lastFailedAt: string;
    }>(
      `SELECT raw_query AS rawQuery, failure_count AS failureCount, last_failed_at AS lastFailedAt
       FROM v_search_zero_result_diagnostics
       WHERE user_id = ?
       ORDER BY failure_count DESC, last_failed_at DESC
       LIMIT 10`,
      [principal.userId]
    );

    const surfaceBreakdown = this.db.all<{
      surface: string;
      runs: number;
      avgResults: number;
    }>(
      `SELECT source_surface AS surface, COUNT(*) AS runs, ROUND(AVG(result_count), 2) AS avgResults
       FROM search_execution_logs
       WHERE user_id = ?
       GROUP BY source_surface
       ORDER BY runs DESC`,
      [principal.userId]
    );

    const totalExec = logAgg?.totalExecutions ?? 0;
    const zeroExec = logAgg?.zeroResultExecutions ?? 0;

    return {
      totalPresets: presetAgg?.totalPresets ?? 0,
      pinnedPresets: presetAgg?.pinnedPresets ?? 0,
      alertEnabledPresets: presetAgg?.alertEnabledPresets ?? 0,
      totalExecutions: totalExec,
      zeroResultExecutions: zeroExec,
      zeroResultRatePct: totalExec > 0 ? Math.round((zeroExec / totalExec) * 1000) / 10 : 0,
      avgLatencyMs: logAgg?.avgLatencyMs ?? 0,
      avgResultsPerSearch: logAgg?.avgResultsPerSearch ?? 0,
      topZeroResultQueries: zeroQueries,
      surfaceBreakdown,
    };
  }

  exportPresetsBundle(
    principal: AuthPrincipal,
    format: 'json' | 'csv'
  ): { mimeType: string; filename: string; content: string } {
    const rows = this.db.all<SearchFilterPresetRow>(
      `SELECT * FROM search_filter_presets WHERE user_id = ? ORDER BY is_pinned DESC, updated_at DESC`,
      [principal.userId]
    );
    const dtos = rows.map((r) => this.mapPresetRow(r));

    if (format === 'json') {
      return {
        mimeType: 'application/json',
        filename: `search-filter-presets-${nowIso().slice(0, 10)}.json`,
        content: JSON.stringify({ exportedAt: nowIso(), count: dtos.length, presets: dtos }, null, 2),
      };
    }

    const header = [
      'id',
      'name',
      'rawQuery',
      'sortField',
      'isPinned',
      'alertEnabled',
      'alertCadence',
      'executionCount',
      'lastResultCount',
      'updatedAt',
    ].join(',');
    const lines = dtos.map((p) =>
      [
        p.id,
        `"${p.name.replaceAll('"', '""')}"`,
        `"${p.rawQuery.replaceAll('"', '""')}"`,
        p.sortField,
        String(p.isPinned),
        String(p.alertEnabled),
        p.alertCadence,
        String(p.executionCount),
        String(p.lastResultCount),
        p.updatedAt,
      ].join(',')
    );
    return {
      mimeType: 'text/csv',
      filename: `search-filter-presets-${nowIso().slice(0, 10)}.csv`,
      content: [header, ...lines].join('\n'),
    };
  }
}
