import { createHash, randomBytes } from 'node:crypto';
import { addDays, generateSortableId, NotFoundError, nowIso } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { ExecutiveReportingEngine } from './executive-reporting.engine.js';
import type {
  CreateReportDefBody,
  CreateScheduleBody,
  CreateShareLinkBody,
  IngestSnapshotBody,
  ReportDataset,
  ReportDefinitionRow,
  ReportMetricSnapshotRow,
  ReportRunRow,
  ReportScheduleRow,
  RunReportBody,
  UpdateReportDefBody,
} from './executive-reporting.types.js';

export class ExecutiveReportingService {
  private readonly engine = new ExecutiveReportingEngine();

  constructor(private readonly db: DatabaseConnection) {}

  listDefinitions(principal: AuthPrincipal) {
    const rows = this.db.all<ReportDefinitionRow>(
      `SELECT * FROM report_definitions_v2 WHERE owner_user_id = ? ORDER BY is_starred DESC, updated_at DESC`,
      [principal.userId]
    );
    return rows.map((r) => this.mapDef(r));
  }

  createDefinition(principal: AuthPrincipal, body: CreateReportDefBody) {
    const id = generateSortableId('imp');
    const now = nowIso();
    this.db.run(
      `INSERT INTO report_definitions_v2 (
         id, owner_user_id, name, description, template_key, dataset,
         metrics_json, dimensions_json, filters_json, chart_type, sort_by, sort_dir,
         is_starred, run_count, last_run_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.name, 120),
        sanitizePlainTextField(body.description, 400),
        sanitizePlainTextField(body.templateKey, 80),
        body.dataset,
        JSON.stringify(body.metrics),
        JSON.stringify(body.dimensions),
        JSON.stringify(body.filters),
        body.chartType,
        body.sortBy,
        body.sortDir,
        body.isStarred ? 1 : 0,
        now,
        now,
      ]
    );
    return this.mapDef(this.getOwnedDefOrThrow(principal.userId, id));
  }

  updateDefinition(principal: AuthPrincipal, reportId: string, body: UpdateReportDefBody) {
    const existing = this.getOwnedDefOrThrow(principal.userId, reportId);
    const now = nowIso();
    this.db.run(
      `UPDATE report_definitions_v2
       SET name = ?, description = ?, metrics_json = ?, dimensions_json = ?,
           filters_json = ?, chart_type = ?, is_starred = ?, updated_at = ?
       WHERE id = ? AND owner_user_id = ?`,
      [
        body.name !== undefined ? sanitizePlainTextField(body.name, 120) : existing.name,
        body.description !== undefined
          ? sanitizePlainTextField(body.description, 400)
          : existing.description,
        body.metrics ? JSON.stringify(body.metrics) : existing.metrics_json,
        body.dimensions ? JSON.stringify(body.dimensions) : existing.dimensions_json,
        body.filters ? JSON.stringify(body.filters) : existing.filters_json,
        body.chartType ?? existing.chart_type,
        body.isStarred !== undefined ? (body.isStarred ? 1 : 0) : existing.is_starred,
        now,
        reportId,
        principal.userId,
      ]
    );
    return this.mapDef(this.getOwnedDefOrThrow(principal.userId, reportId));
  }

  deleteDefinition(principal: AuthPrincipal, reportId: string): { deleted: boolean } {
    const res = this.db.run(
      `DELETE FROM report_definitions_v2 WHERE id = ? AND owner_user_id = ?`,
      [reportId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('Report definition', reportId);
    }
    return { deleted: true };
  }

  ingestMetricSnapshot(principal: AuthPrincipal, body: IngestSnapshotBody) {
    const id = generateSortableId('evt');
    const now = nowIso();
    this.db.run(
      `INSERT INTO report_metric_snapshots_v2 (
         id, owner_user_id, period_label, period_start, dataset, dimension_key,
         applications_count, responses_count, interviews_count, offers_count,
         avg_cycle_days, median_comp_usd, satisfaction_score, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.periodLabel, 32),
        body.periodStart,
        body.dataset,
        sanitizePlainTextField(body.dimensionKey, 60),
        body.applicationsCount,
        body.responsesCount,
        body.interviewsCount,
        body.offersCount,
        body.avgCycleDays,
        body.medianCompUsd,
        body.satisfactionScore,
        now,
      ]
    );
    return this.db.get<ReportMetricSnapshotRow>(
      `SELECT * FROM report_metric_snapshots_v2 WHERE id = ?`,
      [id]
    );
  }

  runReport(principal: AuthPrincipal, reportId: string, body: RunReportBody) {
    const startedMs = Date.now();
    const def = this.getOwnedDefOrThrow(principal.userId, reportId);
    let snapshots = this.db.all<ReportMetricSnapshotRow>(
      `SELECT * FROM report_metric_snapshots_v2 WHERE owner_user_id = ? AND dataset = ? ORDER BY period_start ASC`,
      [principal.userId, def.dataset]
    );
    if (snapshots.length === 0) {
      snapshots = this.synthesizeSnapshotsFromApplications(principal.userId, def.dataset);
    }

    const compiled = this.engine.compileReport(def, snapshots, body.exportFormat);
    const execMs = Math.max(1, Date.now() - startedMs);
    const runId = generateSortableId('evt');
    const now = nowIso();

    this.db.run(
      `INSERT INTO report_runs_v2 (
         id, report_id, owner_user_id, trigger_source, export_format, status,
         row_count, execution_ms, summary_kpis_json, anomalies_json,
         rows_json, rendered_artifact, checksum, created_at
       ) VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        runId,
        def.id,
        principal.userId,
        body.triggerSource,
        body.exportFormat,
        compiled.rows.length,
        execMs,
        JSON.stringify(compiled.summaryKpis),
        JSON.stringify(compiled.anomalies),
        JSON.stringify(compiled.rows),
        compiled.renderedArtifact,
        compiled.checksum,
        now,
      ]
    );

    return {
      runId,
      reportId: def.id,
      reportName: def.name,
      exportFormat: body.exportFormat,
      executionMs: execMs,
      checksum: compiled.checksum,
      summaryKpis: compiled.summaryKpis,
      anomalies: compiled.anomalies,
      rows: compiled.rows,
      renderedArtifact: compiled.renderedArtifact,
      createdAt: now,
    };
  }

  listRuns(principal: AuthPrincipal, reportId: string) {
    this.getOwnedDefOrThrow(principal.userId, reportId);
    const rows = this.db.all<ReportRunRow>(
      `SELECT * FROM report_runs_v2 WHERE report_id = ? AND owner_user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [reportId, principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      reportId: r.report_id,
      triggerSource: r.trigger_source,
      exportFormat: r.export_format,
      status: r.status,
      rowCount: r.row_count,
      executionMs: r.execution_ms,
      checksum: r.checksum,
      summaryKpis: JSON.parse(r.summary_kpis_json) as Record<string, unknown>,
      anomalies: JSON.parse(r.anomalies_json) as unknown[],
      createdAt: r.created_at,
    }));
  }

  exportRunArtifact(principal: AuthPrincipal, runId: string) {
    const row = this.db.get<ReportRunRow>(
      `SELECT * FROM report_runs_v2 WHERE id = ? AND owner_user_id = ?`,
      [runId, principal.userId]
    );
    if (!row) {
      throw new NotFoundError('Report run', runId);
    }
    return {
      runId: row.id,
      exportFormat: row.export_format,
      checksum: row.checksum,
      renderedArtifact: row.rendered_artifact,
    };
  }

  listSchedules(principal: AuthPrincipal) {
    const rows = this.db.all<ReportScheduleRow>(
      `SELECT * FROM report_schedules_v2 WHERE owner_user_id = ? ORDER BY next_run_at ASC`,
      [principal.userId]
    );
    return rows.map((s) => ({
      id: s.id,
      reportId: s.report_id,
      cadence: s.cadence,
      dayOfWeek: s.day_of_week,
      hourUtc: s.hour_utc,
      exportFormat: s.export_format,
      recipients: JSON.parse(s.recipients_json) as string[],
      enabled: s.enabled === 1,
      nextRunAt: s.next_run_at,
      lastRunAt: s.last_run_at,
      lastStatus: s.last_status,
    }));
  }

  createSchedule(principal: AuthPrincipal, reportId: string, body: CreateScheduleBody) {
    this.getOwnedDefOrThrow(principal.userId, reportId);
    const id = generateSortableId('sch');
    const now = nowIso();
    const nextRunAt = this.engine.computeNextRunIso(body.cadence, body.hourUtc);

    this.db.run(
      `INSERT INTO report_schedules_v2 (
         id, report_id, owner_user_id, cadence, day_of_week, hour_utc,
         export_format, recipients_json, enabled, next_run_at, last_run_at,
         last_status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      [
        id,
        reportId,
        principal.userId,
        body.cadence,
        body.dayOfWeek ?? null,
        body.hourUtc,
        body.exportFormat,
        JSON.stringify(body.recipients),
        body.enabled ? 1 : 0,
        nextRunAt,
        body.enabled ? 'scheduled' : 'paused',
        now,
        now,
      ]
    );

    return {
      id,
      reportId,
      cadence: body.cadence,
      hourUtc: body.hourUtc,
      exportFormat: body.exportFormat,
      recipients: body.recipients,
      enabled: body.enabled,
      nextRunAt,
      lastStatus: body.enabled ? 'scheduled' : 'paused',
    };
  }

  createShareLink(principal: AuthPrincipal, reportId: string, body: CreateShareLinkBody) {
    this.getOwnedDefOrThrow(principal.userId, reportId);
    const rawToken = randomBytes(24).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const id = generateSortableId('evt');
    const now = nowIso();
    const expiresAt = addDays(now, body.expiresInDays);

    this.db.run(
      `INSERT INTO report_share_links_v2 (
         id, report_id, owner_user_id, share_token_hash, label,
         allow_csv_download, expires_at, view_count, revoked_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)`,
      [
        id,
        reportId,
        principal.userId,
        tokenHash,
        sanitizePlainTextField(body.label, 100),
        body.allowCsvDownload ? 1 : 0,
        expiresAt,
        now,
      ]
    );

    return {
      id,
      reportId,
      label: body.label,
      shareToken: rawToken,
      expiresAt,
    };
  }

  getExecutivePulse(principal: AuthPrincipal) {
    const rollups = this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_executive_kpi_rollup_v2 WHERE owner_user_id = ?`,
      [principal.userId]
    );
    const health = this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_report_run_health_v2 WHERE owner_user_id = ? ORDER BY run_count DESC`,
      [principal.userId]
    );
    const snapshots = this.db.all<ReportMetricSnapshotRow>(
      `SELECT * FROM report_metric_snapshots_v2 WHERE owner_user_id = ? ORDER BY period_start ASC`,
      [principal.userId]
    );
    const funnelRows = snapshots.map((s) => ({
      periodLabel: s.period_label,
      periodStart: s.period_start,
      dimensionKey: s.dimension_key,
      applicationsCount: s.applications_count,
      responsesCount: s.responses_count,
      interviewsCount: s.interviews_count,
      offersCount: s.offers_count,
      responseRatePct:
        s.applications_count > 0 ? Number(((s.responses_count / s.applications_count) * 100).toFixed(1)) : 0,
      interviewToOfferPct:
        s.interviews_count > 0 ? Number(((s.offers_count / s.interviews_count) * 100).toFixed(1)) : 0,
      avgCycleDays: s.avg_cycle_days,
      medianCompUsd: s.median_comp_usd,
      satisfactionScore: s.satisfaction_score,
    }));
    const mid = Math.floor(funnelRows.length / 2);
    const cohortDelta = this.engine.comparePeriodCohorts(
      funnelRows.slice(0, mid),
      funnelRows.slice(mid)
    );
    return { rollups, reportHealth: health, cohortDelta };
  }

  executeDueSchedules(principal: AuthPrincipal) {
    const now = nowIso();
    const due = this.db.all<ReportScheduleRow>(
      `SELECT * FROM report_schedules_v2
       WHERE owner_user_id = ? AND enabled = 1 AND next_run_at <= ?`,
      [principal.userId, now]
    );
    const executed: Array<{ scheduleId: string; reportId: string; runId: string; nextRunAt: string }> = [];
    for (const sched of due) {
      const result = this.runReport(principal, sched.report_id, {
        exportFormat: sched.export_format,
        triggerSource: 'schedule',
      });
      const nextRunAt = this.engine.computeNextRunIso(sched.cadence, sched.hour_utc);
      this.db.run(
        `UPDATE report_schedules_v2
         SET last_run_at = ?, next_run_at = ?, last_status = 'succeeded', updated_at = ?
         WHERE id = ?`,
        [now, nextRunAt, now, sched.id]
      );
      executed.push({
        scheduleId: sched.id,
        reportId: sched.report_id,
        runId: result.runId,
        nextRunAt,
      });
    }
    return { checkedAt: now, executedCount: executed.length, executed };
  }

  private synthesizeSnapshotsFromApplications(
    userId: string,
    dataset: ReportDataset
  ): ReportMetricSnapshotRow[] {
    const appRows = this.db.all<{
      month_key: string;
      apps_cnt: number;
      interviews_cnt: number;
      offers_cnt: number;
    }>(
      `SELECT strftime('%Y-%m', created_at) AS month_key,
              COUNT(*) AS apps_cnt,
              SUM(CASE WHEN stage IN ('technical_screen', 'onsite', 'final_round', 'offer', 'accepted') THEN 1 ELSE 0 END) AS interviews_cnt,
              SUM(CASE WHEN stage IN ('offer', 'accepted') THEN 1 ELSE 0 END) AS offers_cnt
       FROM applications
       WHERE user_id = ?
       GROUP BY strftime('%Y-%m', created_at)
       ORDER BY month_key ASC`,
      [userId]
    );

    const now = nowIso();
    return appRows.map((r, idx) => ({
      id: `syn_${idx}`,
      owner_user_id: userId,
      period_label: r.month_key,
      period_start: `${r.month_key}-01`,
      dataset,
      dimension_key: 'all',
      applications_count: r.apps_cnt,
      responses_count: Math.max(r.interviews_cnt, Math.round(r.apps_cnt * 0.35)),
      interviews_count: r.interviews_cnt,
      offers_count: r.offers_cnt,
      avg_cycle_days: 18,
      median_comp_usd: 195000,
      satisfaction_score: 4.1,
      created_at: now,
    }));
  }

  private getOwnedDefOrThrow(userId: string, reportId: string): ReportDefinitionRow {
    const row = this.db.get<ReportDefinitionRow>(
      `SELECT * FROM report_definitions_v2 WHERE id = ? AND owner_user_id = ?`,
      [reportId, userId]
    );
    if (!row) {
      throw new NotFoundError('Report definition', reportId);
    }
    return row;
  }

  private mapDef(row: ReportDefinitionRow) {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      templateKey: row.template_key,
      dataset: row.dataset,
      metrics: JSON.parse(row.metrics_json) as string[],
      dimensions: JSON.parse(row.dimensions_json) as string[],
      filters: JSON.parse(row.filters_json) as Record<string, unknown>,
      chartType: row.chart_type,
      sortBy: row.sort_by,
      sortDir: row.sort_dir,
      isStarred: row.is_starred === 1,
      runCount: row.run_count,
      lastRunAt: row.last_run_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
