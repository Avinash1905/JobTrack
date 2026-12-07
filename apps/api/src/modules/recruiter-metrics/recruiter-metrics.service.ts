import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildCapacityForecastReport,
  computeAggregatedFunnel,
  computeMultiTouchSourceRoi,
  computeWeeklyVelocityTrend,
  detectStageSlaBreaches,
  ENGINE_ROLE_BENCHMARKS,
  forecastRequisitionTimeToFill,
  resolveBenchmark,
} from './recruiter-metrics.engine.js';
import type {
  AttributionModel,
  CapacityPlanRow,
  CreateRequisitionInput,
  ListRequisitionsQuery,
  PipelineSnapshotRecord,
  PipelineSnapshotRow,
  RecordPipelineSnapshotInput,
  RecordSourceAttributionInput,
  RequisitionRecord,
  RequisitionRow,
  RoleFamily,
  Seniority,
  SlaBreachRow,
  SourceAttributionRow,
  UpdateRequisitionInput,
  UpsertCapacityPlanInput,
} from './recruiter-metrics.types.js';

function mapRequisitionRow(row: RequisitionRow): RequisitionRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    organizationId: row.organization_id,
    reqCode: row.req_code,
    title: row.title,
    department: row.department,
    roleFamily: row.role_family,
    seniority: row.seniority,
    location: row.location,
    workMode: row.work_mode,
    status: row.status,
    priority: row.priority,
    headcountTarget: row.headcount_target,
    headcountFilled: row.headcount_filled,
    targetSlaDays: row.target_sla_days,
    complexityWeight: row.complexity_weight,
    budgetAnnualMin: row.budget_annual_min,
    budgetAnnualMax: row.budget_annual_max,
    currency: row.currency,
    hiringManagerName: row.hiring_manager_name,
    openedAt: row.opened_at,
    targetFillAt: row.target_fill_at,
    filledAt: row.filled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSnapshotRow(row: PipelineSnapshotRow): PipelineSnapshotRecord {
  return {
    id: row.id,
    requisitionId: row.requisition_id,
    snapshotDate: row.snapshot_date,
    sourcedCount: row.sourced_count,
    appliedCount: row.applied_count,
    screenedCount: row.screened_count,
    assessmentCount: row.assessment_count,
    onsiteCount: row.onsite_count,
    offerExtendedCount: row.offer_extended_count,
    offerAcceptedCount: row.offer_accepted_count,
    offerDeclinedCount: row.offer_declined_count,
    rejectedCount: row.rejected_count,
    withdrawnCount: row.withdrawn_count,
    medianStageDays: JSON.parse(row.median_stage_days_json || '{}') as Record<string, number>,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export class RecruiterMetricsService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  private assertOwnerOrOrg(principal: AuthPrincipal, row: RequisitionRow): void {
    if (principal.role === 'admin') return;
    if (row.owner_user_id === principal.userId) return;
    if (
      row.organization_id &&
      principal.organizationId &&
      row.organization_id === principal.organizationId &&
      (principal.role === 'recruiter' || principal.role === 'placement_officer')
    ) {
      return;
    }
    throw new NotFoundError('Requisition', row.id);
  }

  private requireRequisitionRow(principal: AuthPrincipal, id: string): RequisitionRow {
    const row = this.db.get<RequisitionRow>(
      'SELECT * FROM recruiter_requisitions_v2 WHERE id = ?;',
      [id]
    );
    if (!row) {
      throw new NotFoundError('Requisition', id);
    }
    this.assertOwnerOrOrg(principal, row);
    return row;
  }

  createRequisition(principal: AuthPrincipal, input: CreateRequisitionInput): RequisitionRecord {
    if (
      input.budgetAnnualMin !== undefined &&
      input.budgetAnnualMax !== undefined &&
      input.budgetAnnualMin > input.budgetAnnualMax
    ) {
      throw new ValidationError('budgetAnnualMin cannot exceed budgetAnnualMax');
    }

    const now = nowIso();
    const id = generateSortableId('rec');
    const bench = resolveBenchmark(input.roleFamily, input.seniority);
    const complexity = input.complexityWeight ?? bench.complexityWeight;
    const reqCode = sanitizePlainTextField(input.reqCode, 40).toUpperCase();
    const title = sanitizePlainTextField(input.title, 160);
    const department = sanitizePlainTextField(input.department, 100);
    const location = sanitizePlainTextField(input.location, 120);
    const hiringManager = sanitizePlainTextField(input.hiringManagerName, 120);

    this.db.run(
      `INSERT INTO recruiter_requisitions_v2 (
        id, owner_user_id, organization_id, req_code, title, department, role_family,
        seniority, location, work_mode, status, priority, headcount_target, headcount_filled,
        target_sla_days, complexity_weight, budget_annual_min, budget_annual_max, currency,
        hiring_manager_name, opened_at, target_fill_at, filled_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?);`,
      [
        id,
        principal.userId,
        principal.organizationId ?? null,
        reqCode,
        title,
        department,
        input.roleFamily,
        input.seniority,
        location,
        input.workMode,
        input.priority,
        input.headcountTarget,
        input.targetSlaDays,
        complexity,
        input.budgetAnnualMin ?? null,
        input.budgetAnnualMax ?? null,
        input.currency.toUpperCase(),
        hiringManager,
        input.openedAt ?? now,
        input.targetFillAt ?? null,
        now,
        now,
      ]
    );

    return mapRequisitionRow(this.requireRequisitionRow(principal, id));
  }

  listRequisitions(principal: AuthPrincipal, query: ListRequisitionsQuery) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];

    if (principal.role !== 'admin') {
      clauses.push('owner_user_id = ?');
      params.push(principal.userId);
    }
    if (query.status) {
      clauses.push('status = ?');
      params.push(query.status);
    }
    if (query.department) {
      clauses.push('LOWER(department) = LOWER(?)');
      params.push(query.department);
    }
    if (query.roleFamily) {
      clauses.push('role_family = ?');
      params.push(query.roleFamily);
    }
    if (query.priority) {
      clauses.push('priority = ?');
      params.push(query.priority);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM recruiter_requisitions_v2 ${whereSql};`,
      params
    );
    const total = Number(countRow?.cnt ?? 0);
    const pagination = buildPaginationMeta(query.page, query.pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<RequisitionRow>(
      `SELECT * FROM recruiter_requisitions_v2 ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );

    return {
      items: rows.map(mapRequisitionRow),
      pagination,
    };
  }

  updateRequisition(
    principal: AuthPrincipal,
    id: string,
    input: UpdateRequisitionInput
  ): RequisitionRecord {
    const existing = this.requireRequisitionRow(principal, id);
    const now = nowIso();
    const sets: string[] = ['updated_at = ?'];
    const params: SqlParam[] = [now];

    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(sanitizePlainTextField(input.title, 160));
    }
    if (input.department !== undefined) {
      sets.push('department = ?');
      params.push(sanitizePlainTextField(input.department, 100));
    }
    if (input.status !== undefined) {
      sets.push('status = ?');
      params.push(input.status);
      if (input.status === 'filled' && !existing.filled_at) {
        sets.push('filled_at = ?');
        params.push(input.filledAt ?? now);
      }
    }
    if (input.priority !== undefined) {
      sets.push('priority = ?');
      params.push(input.priority);
    }
    if (input.headcountTarget !== undefined) {
      sets.push('headcount_target = ?');
      params.push(input.headcountTarget);
    }
    if (input.headcountFilled !== undefined) {
      sets.push('headcount_filled = ?');
      params.push(input.headcountFilled);
    }
    if (input.targetSlaDays !== undefined) {
      sets.push('target_sla_days = ?');
      params.push(input.targetSlaDays);
    }
    if (input.complexityWeight !== undefined) {
      sets.push('complexity_weight = ?');
      params.push(input.complexityWeight);
    }
    if (input.hiringManagerName !== undefined) {
      sets.push('hiring_manager_name = ?');
      params.push(sanitizePlainTextField(input.hiringManagerName, 120));
    }

    params.push(id);
    this.db.run(
      `UPDATE recruiter_requisitions_v2 SET ${sets.join(', ')} WHERE id = ?;`,
      params
    );

    return mapRequisitionRow(this.requireRequisitionRow(principal, id));
  }

  deleteRequisition(principal: AuthPrincipal, id: string): void {
    this.requireRequisitionRow(principal, id);
    this.db.run('DELETE FROM recruiter_requisitions_v2 WHERE id = ?;', [id]);
  }

  recordPipelineSnapshot(
    principal: AuthPrincipal,
    requisitionId: string,
    input: RecordPipelineSnapshotInput
  ): { snapshot: PipelineSnapshotRecord; detectedBreaches: number } {
    const reqRow = this.requireRequisitionRow(principal, requisitionId);
    const reqRecord = mapRequisitionRow(reqRow);
    const now = nowIso();
    const id = generateSortableId('evt');
    const stageDaysJson = JSON.stringify(input.medianStageDays);
    const notes = sanitizePlainTextField(input.notes, 2000);

    return this.db.withTransaction((tx) => {
      tx.run(
        `INSERT INTO recruiter_pipeline_snapshots_v2 (
          id, requisition_id, owner_user_id, snapshot_date, sourced_count, applied_count,
          screened_count, assessment_count, onsite_count, offer_extended_count,
          offer_accepted_count, offer_declined_count, rejected_count, withdrawn_count,
          median_stage_days_json, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(requisition_id, snapshot_date) DO UPDATE SET
          sourced_count = excluded.sourced_count,
          applied_count = excluded.applied_count,
          screened_count = excluded.screened_count,
          assessment_count = excluded.assessment_count,
          onsite_count = excluded.onsite_count,
          offer_extended_count = excluded.offer_extended_count,
          offer_accepted_count = excluded.offer_accepted_count,
          offer_declined_count = excluded.offer_declined_count,
          rejected_count = excluded.rejected_count,
          withdrawn_count = excluded.withdrawn_count,
          median_stage_days_json = excluded.median_stage_days_json,
          notes = excluded.notes;`,
        [
          id,
          requisitionId,
          principal.userId,
          input.snapshotDate,
          input.sourcedCount,
          input.appliedCount,
          input.screenedCount,
          input.assessmentCount,
          input.onsiteCount,
          input.offerExtendedCount,
          input.offerAcceptedCount,
          input.offerDeclinedCount,
          input.rejectedCount,
          input.withdrawnCount,
          stageDaysJson,
          notes,
          now,
        ]
      );

      const savedRow = tx.get<PipelineSnapshotRow>(
        'SELECT * FROM recruiter_pipeline_snapshots_v2 WHERE requisition_id = ? AND snapshot_date = ?;',
        [requisitionId, input.snapshotDate]
      );
      if (!savedRow) {
        throw new NotFoundError('PipelineSnapshot', requisitionId);
      }

      const breaches = detectStageSlaBreaches(reqRecord, savedRow);
      tx.run(
        `UPDATE recruiter_sla_breaches_v2 SET status = 'resolved', resolved_at = ?
         WHERE requisition_id = ? AND status = 'open';`,
        [now, requisitionId]
      );

      for (const b of breaches) {
        tx.run(
          `INSERT INTO recruiter_sla_breaches_v2 (
            id, requisition_id, owner_user_id, stage_name, expected_days, actual_days,
            severity, impacted_candidates, remediation_action, status, detected_at, resolved_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, NULL);`,
          [
            generateSortableId('flg'),
            requisitionId,
            principal.userId,
            b.stageName,
            b.expectedDays,
            b.actualDays,
            b.severity,
            b.impactedCandidates,
            b.remediationAction,
            now,
          ]
        );
      }

      return {
        snapshot: mapSnapshotRow(savedRow),
        detectedBreaches: breaches.length,
      };
    });
  }

  listSnapshots(principal: AuthPrincipal, requisitionId: string): PipelineSnapshotRecord[] {
    this.requireRequisitionRow(principal, requisitionId);
    const rows = this.db.all<PipelineSnapshotRow>(
      'SELECT * FROM recruiter_pipeline_snapshots_v2 WHERE requisition_id = ? ORDER BY snapshot_date DESC;',
      [requisitionId]
    );
    return rows.map(mapSnapshotRow);
  }

  recordSourceAttribution(principal: AuthPrincipal, input: RecordSourceAttributionInput) {
    this.requireRequisitionRow(principal, input.requisitionId);
    const now = nowIso();
    const id = generateSortableId('evt');
    this.db.run(
      `INSERT INTO recruiter_source_attribution_v2 (
        id, requisition_id, owner_user_id, source_channel, attribution_model,
        candidates_sourced, qualified_screens, onsites_reached, offers_extended,
        hires_accepted, spend_usd, quality_score_avg, retention_90d_rate,
        period_start, period_end, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.requisitionId,
        principal.userId,
        input.sourceChannel,
        input.attributionModel,
        input.candidatesSourced,
        input.qualifiedScreens,
        input.onsitesReached,
        input.offersExtended,
        input.hiresAccepted,
        input.spendUsd,
        input.qualityScoreAvg,
        input.retention90dRate,
        input.periodStart,
        input.periodEnd,
        now,
        now,
      ]
    );
    return this.db.get<SourceAttributionRow>(
      'SELECT * FROM recruiter_source_attribution_v2 WHERE id = ?;',
      [id]
    );
  }

  getSourceRoiReport(principal: AuthPrincipal, model: AttributionModel = 'linear') {
    const rows =
      principal.role === 'admin'
        ? this.db.all<SourceAttributionRow>('SELECT * FROM recruiter_source_attribution_v2;')
        : this.db.all<SourceAttributionRow>(
            'SELECT * FROM recruiter_source_attribution_v2 WHERE owner_user_id = ?;',
            [principal.userId]
          );
    return computeMultiTouchSourceRoi(rows, model);
  }

  upsertCapacityPlan(principal: AuthPrincipal, input: UpsertCapacityPlanInput) {
    const now = nowIso();
    const id = generateSortableId('sch');
    const util =
      input.maxReqLoadPoints > 0
        ? Math.round((input.currentLoadPoints / input.maxReqLoadPoints) * 1000) / 10
        : 0;

    this.db.run(
      `INSERT INTO recruiter_capacity_plans_v2 (
        id, owner_user_id, recruiter_name, recruiter_email, pod_name,
        weekly_capacity_hours, max_req_load_points, active_req_count,
        current_load_points, utilization_pct, avg_feedback_turnaround_hours,
        updated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(owner_user_id, recruiter_email) DO UPDATE SET
        recruiter_name = excluded.recruiter_name,
        pod_name = excluded.pod_name,
        weekly_capacity_hours = excluded.weekly_capacity_hours,
        max_req_load_points = excluded.max_req_load_points,
        active_req_count = excluded.active_req_count,
        current_load_points = excluded.current_load_points,
        utilization_pct = excluded.utilization_pct,
        avg_feedback_turnaround_hours = excluded.avg_feedback_turnaround_hours,
        updated_at = excluded.updated_at;`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.recruiterName, 120),
        input.recruiterEmail.toLowerCase(),
        sanitizePlainTextField(input.podName, 100),
        input.weeklyCapacityHours,
        input.maxReqLoadPoints,
        input.activeReqCount,
        input.currentLoadPoints,
        util,
        input.avgFeedbackTurnaroundHours,
        now,
        now,
      ]
    );

    return this.getCapacityForecast(principal);
  }

  getCapacityForecast(principal: AuthPrincipal) {
    const rows =
      principal.role === 'admin'
        ? this.db.all<CapacityPlanRow>('SELECT * FROM recruiter_capacity_plans_v2;')
        : this.db.all<CapacityPlanRow>(
            'SELECT * FROM recruiter_capacity_plans_v2 WHERE owner_user_id = ?;',
            [principal.userId]
          );
    return buildCapacityForecastReport(rows);
  }

  listSlaBreaches(principal: AuthPrincipal, statusFilter?: 'open' | 'acknowledged' | 'resolved') {
    const clauses: string[] = [];
    const params: SqlParam[] = [];
    if (principal.role !== 'admin') {
      clauses.push('owner_user_id = ?');
      params.push(principal.userId);
    }
    if (statusFilter) {
      clauses.push('status = ?');
      params.push(statusFilter);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db.all<SlaBreachRow>(
      `SELECT * FROM recruiter_sla_breaches_v2 ${whereSql} ORDER BY detected_at DESC LIMIT 200;`,
      params
    );
  }

  resolveSlaBreach(principal: AuthPrincipal, breachId: string): SlaBreachRow {
    const row = this.db.get<SlaBreachRow>(
      'SELECT * FROM recruiter_sla_breaches_v2 WHERE id = ?;',
      [breachId]
    );
    if (!row || (principal.role !== 'admin' && row.owner_user_id !== principal.userId)) {
      throw new NotFoundError('SlaBreach', breachId);
    }
    const now = nowIso();
    this.db.run(
      `UPDATE recruiter_sla_breaches_v2 SET status = 'resolved', resolved_at = ? WHERE id = ?;`,
      [now, breachId]
    );
    return this.db.get<SlaBreachRow>('SELECT * FROM recruiter_sla_breaches_v2 WHERE id = ?;', [breachId])!;
  }

  getFunnelAnalytics(
    principal: AuthPrincipal,
    options: { roleFamily?: RoleFamily; seniority?: Seniority; department?: string } = {}
  ) {
    const reqClauses: string[] = [];
    const reqParams: SqlParam[] = [];
    if (principal.role !== 'admin') {
      reqClauses.push('owner_user_id = ?');
      reqParams.push(principal.userId);
    }
    if (options.department) {
      reqClauses.push('LOWER(department) = LOWER(?)');
      reqParams.push(options.department);
    }
    if (options.roleFamily) {
      reqClauses.push('role_family = ?');
      reqParams.push(options.roleFamily);
    }
    if (options.seniority) {
      reqClauses.push('seniority = ?');
      reqParams.push(options.seniority);
    }

    const whereSql = reqClauses.length > 0 ? `WHERE ${reqClauses.join(' AND ')}` : '';
    const reqRows = this.db.all<RequisitionRow>(
      `SELECT * FROM recruiter_requisitions_v2 ${whereSql};`,
      reqParams
    );

    const reqIds = reqRows.map((r) => r.id);
    let snapshots: PipelineSnapshotRow[] = [];
    if (reqIds.length > 0) {
      const placeholders = reqIds.map(() => '?').join(', ');
      snapshots = this.db.all<PipelineSnapshotRow>(
        `SELECT * FROM recruiter_pipeline_snapshots_v2 WHERE requisition_id IN (${placeholders});`,
        reqIds
      );
    }

    const latestByReq = new Map<string, PipelineSnapshotRow>();
    for (const s of snapshots) {
      const prev = latestByReq.get(s.requisition_id);
      if (!prev || s.snapshot_date > prev.snapshot_date) {
        latestByReq.set(s.requisition_id, s);
      }
    }

    const rf = options.roleFamily ?? reqRows[0]?.role_family ?? 'engineering';
    const sen = options.seniority ?? reqRows[0]?.seniority ?? 'senior';
    const funnel = computeAggregatedFunnel(snapshots, rf, sen);
    const forecasts = reqRows.map((r) =>
      forecastRequisitionTimeToFill(mapRequisitionRow(r), latestByReq.get(r.id))
    );
    const velocityTrend = computeWeeklyVelocityTrend(snapshots);

    const openReqs = reqRows.filter((r) => r.status === 'open').length;
    const atRiskCount = forecasts.filter((f) => f.slaRiskLevel !== 'healthy').length;
    const avgProjectedTtf =
      forecasts.length > 0
        ? Math.round(forecasts.reduce((s, f) => s + f.projectedP50Days, 0) / forecasts.length)
        : 0;

    return {
      summary: {
        totalRequisitions: reqRows.length,
        openRequisitions: openReqs,
        atRiskOrBreachedCount: atRiskCount,
        avgProjectedTimeToFillDays: avgProjectedTtf,
        offerAcceptanceRatePct: funnel.offerAcceptanceRatePct,
      },
      funnel,
      forecasts,
      velocityTrend,
      benchmarks: ENGINE_ROLE_BENCHMARKS,
    };
  }

  exportRequisitionsCsv(principal: AuthPrincipal): string {
    const analytics = this.getFunnelAnalytics(principal);
    const reqRows =
      principal.role === 'admin'
        ? this.db.all<RequisitionRow>('SELECT * FROM recruiter_requisitions_v2;')
        : this.db.all<RequisitionRow>(
            'SELECT * FROM recruiter_requisitions_v2 WHERE owner_user_id = ?;',
            [principal.userId]
          );
    const reqMap = new Map(reqRows.map((r) => [r.id, r]));

    const header = [
      'req_code',
      'title',
      'department',
      'role_family',
      'seniority',
      'status',
      'priority',
      'elapsed_days',
      'target_sla_days',
      'projected_p50_days',
      'sla_risk',
      'headcount_filled',
      'headcount_target',
      'weekly_sourcing_quota',
    ].join(',');

    const esc = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') ? `"${s.replaceAll('"', '""')}"` : s;
    };

    const lines = analytics.forecasts.map((f) => {
      const r = reqMap.get(f.requisitionId);
      return [
        f.reqCode,
        f.title,
        f.department,
        r?.role_family ?? '',
        r?.seniority ?? '',
        r?.status ?? '',
        r?.priority ?? '',
        f.elapsedDays,
        f.targetSlaDays,
        f.projectedP50Days,
        f.slaRiskLevel,
        r?.headcount_filled ?? 0,
        r?.headcount_target ?? 1,
        f.weeklySourcingQuotaNeeded,
      ]
        .map(esc)
        .join(',');
    });

    return [header, ...lines].join('\n');
  }
}
