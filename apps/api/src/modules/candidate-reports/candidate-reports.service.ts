import {
  addDays,
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildExecutiveRecommendationMatrix,
  buildInterviewRoundBreakdown,
  buildMarketBenchmarkAlignment,
  buildWeeklyApplicationCohorts,
  compareReportSnapshots,
  mapReportSnapshotRow,
  synthesizeCandidateReport,
} from './candidate-reports.engine.js';
import type {
  CandidateReportScheduleRow,
  CandidateReportSnapshotDto,
  CandidateReportSnapshotRow,
  CandidateReportTemplateRow,
  CandidateReportType,
  CreateScheduleBody,
  CreateTemplateBody,
  GenerateReportBody,
  ReportApplicationRow,
  ReportInterviewRow,
} from './candidate-reports.types.js';

export class CandidateReportsService {
  constructor(private readonly db: DatabaseConnection) {}

  private getOwnedReportRow(principal: AuthPrincipal, reportId: string): CandidateReportSnapshotRow {
    const row = this.db.get<CandidateReportSnapshotRow>(
      `SELECT * FROM candidate_report_snapshots WHERE id = ? AND user_id = ?`,
      [reportId, principal.userId]
    );
    if (!row) throw new NotFoundError('CandidateReportSnapshot', reportId);
    return row;
  }

  generateReport(principal: AuthPrincipal, input: GenerateReportBody): CandidateReportSnapshotDto {
    const now = nowIso();
    const periodEnd = now;
    const periodStart = addDays(now, -input.periodDays);

    const applications = this.db.all<ReportApplicationRow>(
      `SELECT id, company_name, job_title, status, stage_key, source,
              expected_salary, offered_salary, match_score, applied_at, created_at
       FROM applications
       WHERE user_id = ? AND created_at >= ?
       ORDER BY created_at DESC`,
      [principal.userId, periodStart]
    );

    const interviews = this.db.all<ReportInterviewRow>(
      `SELECT id, COALESCE(application_id, '') AS application_id,
              interview_type AS round_type, status, outcome, scheduled_start AS scheduled_at
       FROM interviews
       WHERE user_id = ? AND scheduled_start >= ?
       ORDER BY scheduled_start DESC`,
      [principal.userId, periodStart]
    );

    const xpAgg = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM career_xp_events WHERE user_id = ? AND activity_date >= ?`,
      [principal.userId, periodStart.slice(0, 10)]
    );
    const prepHours = Math.round(((xpAgg?.cnt ?? 0) * 45) / 60);

    const synthesized = synthesizeCandidateReport({
      reportType: input.reportType,
      periodStart,
      periodEnd,
      applications,
      interviews,
      prepHours,
    });

    const id = generateSortableId('drv');
    const title = input.title
      ? sanitizePlainTextField(input.title, 140)
      : `${input.reportType.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())} (${input.periodDays}d)`;
    const shareToken = input.enableShareLink ? generateSortableId('imp') : null;
    const expiresAt = addDays(now, 30);

    this.db.run(
      `INSERT INTO candidate_report_snapshots (
        id, user_id, template_id, title, report_type, period_start, period_end,
        metrics_json, funnel_stages_json, recommendations_json, narrative_markdown,
        readiness_index, generation_status, share_token, expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        input.templateId ?? null,
        title,
        input.reportType,
        periodStart,
        periodEnd,
        JSON.stringify(synthesized.metrics),
        JSON.stringify(synthesized.funnelStages),
        JSON.stringify(synthesized.recommendations),
        synthesized.narrativeMarkdown,
        synthesized.readinessIndex,
        shareToken,
        expiresAt,
        now,
        now,
      ]
    );

    return mapReportSnapshotRow(this.getOwnedReportRow(principal, id));
  }

  listReports(
    principal: AuthPrincipal,
    query: { page: number; pageSize: number; reportType?: CandidateReportType }
  ): { items: CandidateReportSnapshotDto[]; pagination: PaginationMeta } {
    const conditions: string[] = ['user_id = ?', `generation_status != 'archived'`];
    const params: SqlParam[] = [principal.userId];
    if (query.reportType) {
      conditions.push('report_type = ?');
      params.push(query.reportType);
    }

    const whereSql = conditions.join(' AND ');
    const countRow = this.db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM candidate_report_snapshots WHERE ${whereSql}`,
      params
    );
    const pagination = buildPaginationMeta(query.page, query.pageSize, countRow?.total ?? 0);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<CandidateReportSnapshotRow>(
      `SELECT * FROM candidate_report_snapshots WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );
    return { items: rows.map((r) => mapReportSnapshotRow(r)), pagination };
  }

  getReport(principal: AuthPrincipal, reportId: string): CandidateReportSnapshotDto {
    return mapReportSnapshotRow(this.getOwnedReportRow(principal, reportId));
  }

  getSharedReportByToken(shareToken: string): CandidateReportSnapshotDto {
    const row = this.db.get<CandidateReportSnapshotRow>(
      `SELECT * FROM candidate_report_snapshots WHERE share_token = ? AND generation_status = 'ready'`,
      [shareToken]
    );
    if (!row) throw new NotFoundError('SharedCandidateReport', shareToken);
    return mapReportSnapshotRow(row);
  }

  deleteReport(principal: AuthPrincipal, reportId: string): { deleted: boolean; reportId: string } {
    const res = this.db.run(
      `DELETE FROM candidate_report_snapshots WHERE id = ? AND user_id = ?`,
      [reportId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('CandidateReportSnapshot', reportId);
    return { deleted: true, reportId };
  }

  exportReport(
    principal: AuthPrincipal,
    reportId: string,
    format: 'json' | 'csv' | 'markdown' | 'html'
  ): { mimeType: string; filename: string; content: string } {
    const report = this.getReport(principal, reportId);
    const dateSlug = report.createdAt.slice(0, 10);
    let content = '';
    let mimeType = 'application/json';
    let ext = 'json';

    if (format === 'json') {
      content = JSON.stringify(report, null, 2);
      mimeType = 'application/json';
      ext = 'json';
    } else if (format === 'markdown') {
      content = report.narrativeMarkdown;
      mimeType = 'text/markdown';
      ext = 'md';
    } else if (format === 'csv') {
      const header = 'stage,label,count,stepConversionPct,cumulativeConversionPct,benchmarkStatus';
      const rows = report.funnelStages.map((s) =>
        [
          s.stage,
          `"${s.label.replaceAll('"', '""')}"`,
          String(s.count),
          String(s.conversionFromPrevPct),
          String(s.conversionFromStartPct),
          s.benchmarkStatus,
        ].join(',')
      );
      content = [header, ...rows].join('\n');
      mimeType = 'text/csv';
      ext = 'csv';
    } else {
      content = `<!doctype html><html><head><meta charset="utf-8"><title>${report.title}</title></head><body><h1>${report.title}</h1><p>Readiness Index: ${report.readinessIndex}/100</p><pre>${report.narrativeMarkdown}</pre></body></html>`;
      mimeType = 'text/html';
      ext = 'html';
    }

    this.db.run(
      `INSERT INTO candidate_report_exports (id, report_id, user_id, export_format, byte_size, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [generateSortableId('imp'), report.id, principal.userId, format, content.length, nowIso()]
    );

    return {
      mimeType,
      filename: `candidate-report-${report.reportType}-${dateSlug}.${ext}`,
      content,
    };
  }

  createTemplate(principal: AuthPrincipal, body: CreateTemplateBody): CandidateReportTemplateRow {
    const id = generateSortableId('res');
    const now = nowIso();
    this.db.run(
      `INSERT INTO candidate_report_templates (
        id, user_id, name, report_type, description, sections_json, default_period_days, is_system_preset, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.name, 100),
        body.reportType,
        sanitizePlainTextField(body.description, 400),
        JSON.stringify(body.sections),
        body.defaultPeriodDays,
        now,
        now,
      ]
    );
    const created = this.db.get<CandidateReportTemplateRow>(
      `SELECT * FROM candidate_report_templates WHERE id = ?`,
      [id]
    );
    if (!created) throw new NotFoundError('CandidateReportTemplate', id);
    return created;
  }

  listTemplates(principal: AuthPrincipal): CandidateReportTemplateRow[] {
    return this.db.all<CandidateReportTemplateRow>(
      `SELECT * FROM candidate_report_templates WHERE user_id = ? OR is_system_preset = 1 ORDER BY is_system_preset DESC, created_at DESC`,
      [principal.userId]
    );
  }

  createSchedule(principal: AuthPrincipal, body: CreateScheduleBody): CandidateReportScheduleRow {
    const id = generateSortableId('sch');
    const now = nowIso();
    const daysAhead = body.cadence === 'monthly' ? 30 : body.cadence === 'biweekly' ? 14 : 7;
    const nextRunAt = addDays(now, daysAhead);

    this.db.run(
      `INSERT INTO candidate_report_schedules (
        id, user_id, template_id, report_type, cadence, delivery_channel, recipient_email, is_enabled, last_run_at, next_run_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?)`,
      [
        id,
        principal.userId,
        body.templateId ?? null,
        body.reportType,
        body.cadence,
        body.deliveryChannel,
        body.recipientEmail ?? null,
        nextRunAt,
        now,
        now,
      ]
    );

    const row = this.db.get<CandidateReportScheduleRow>(
      `SELECT * FROM candidate_report_schedules WHERE id = ?`,
      [id]
    );
    if (!row) throw new NotFoundError('CandidateReportSchedule', id);
    return row;
  }

  listSchedules(principal: AuthPrincipal): CandidateReportScheduleRow[] {
    return this.db.all<CandidateReportScheduleRow>(
      `SELECT * FROM candidate_report_schedules WHERE user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
  }

  toggleSchedule(
    principal: AuthPrincipal,
    scheduleId: string,
    isEnabled: boolean
  ): CandidateReportScheduleRow {
    const res = this.db.run(
      `UPDATE candidate_report_schedules SET is_enabled = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [isEnabled ? 1 : 0, nowIso(), scheduleId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('CandidateReportSchedule', scheduleId);
    const row = this.db.get<CandidateReportScheduleRow>(
      `SELECT * FROM candidate_report_schedules WHERE id = ?`,
      [scheduleId]
    );
    if (!row) throw new NotFoundError('CandidateReportSchedule', scheduleId);
    return row;
  }

  compareReports(
    principal: AuthPrincipal,
    baselineReportId: string,
    comparisonReportId: string
  ) {
    const baseline = this.getReport(principal, baselineReportId);
    const comparison = this.getReport(principal, comparisonReportId);
    return compareReportSnapshots(baseline, comparison);
  }

  getBenchmarkAlignment(principal: AuthPrincipal, reportId: string) {
    const report = this.getReport(principal, reportId);
    return {
      reportId: report.id,
      readinessIndex: report.readinessIndex,
      alignment: buildMarketBenchmarkAlignment(report),
      recommendationMatrix: buildExecutiveRecommendationMatrix(report),
    };
  }

  getCohortDiagnostics(principal: AuthPrincipal, periodDays = 90) {
    const since = addDays(nowIso(), -periodDays);
    const applications = this.db.all<ReportApplicationRow>(
      `SELECT id, company_name, job_title, status, stage_key, source,
              expected_salary, offered_salary, match_score, applied_at, created_at
       FROM applications
       WHERE user_id = ? AND created_at >= ?
       ORDER BY created_at ASC`,
      [principal.userId, since]
    );
    const interviews = this.db.all<ReportInterviewRow>(
      `SELECT id, COALESCE(application_id, '') AS application_id,
              interview_type AS round_type, status, outcome, scheduled_start AS scheduled_at
       FROM interviews
       WHERE user_id = ? AND scheduled_start >= ?`,
      [principal.userId, since]
    );
    return {
      periodDays,
      weeklyCohorts: buildWeeklyApplicationCohorts(applications),
      interviewRounds: buildInterviewRoundBreakdown(interviews),
    };
  }

  revokeShareLink(principal: AuthPrincipal, reportId: string): CandidateReportSnapshotDto {
    this.getOwnedReportRow(principal, reportId);
    this.db.run(
      `UPDATE candidate_report_snapshots SET share_token = NULL, updated_at = ? WHERE id = ? AND user_id = ?`,
      [nowIso(), reportId, principal.userId]
    );
    return this.getReport(principal, reportId);
  }
}
