import {
  addDays,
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
  buildFunnelOverview,
  computeMultiTouchAttributionWeights,
  evaluateExperimentStatistics,
  serializeOverviewToCsv,
  serializeOverviewToMarkdown,
} from './funnel-analytics.engine.js';
import type {
  AnomalyAlertRow,
  ApplicationTelemetryRecord,
  CohortMetricRow,
  CreateExperimentInput,
  CreateGoalTargetInput,
  CreateSnapshotInput,
  ExperimentRow,
  FunnelAnalyticsOverview,
  FunnelSnapshotRow,
  GoalMetricKey,
  GoalTargetRow,
  SourceAttributionSummary,
  StageSlaRow,
  UpsertStageSlaInput,
} from './funnel-analytics.types.js';

interface RawAppRow {
  id: string;
  company_name: string;
  job_title: string;
  stage_key: string;
  status: string;
  work_mode: string;
  source: string;
  match_score: number | null;
  applied_at: string | null;
  stage_entered_at: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  offered_salary: number | null;
}

interface RawAttributionAggRow {
  touchpoint_channel: string;
  touchpoints: number;
  outcomes_attributed: number;
  first_touch_credit: number;
  last_touch_credit: number;
  linear_credit: number;
  time_decay_credit: number;
  u_shaped_credit: number;
}

export class FunnelAnalyticsService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  getLiveOverview(
    principal: AuthPrincipal,
    filters: { windowStart?: string; windowEnd?: string; roleFamily?: string; workMode?: string }
  ): FunnelAnalyticsOverview {
    const now = nowIso();
    const windowEnd = filters.windowEnd ?? now;
    const windowStart = filters.windowStart ?? addDays(now, -90);
    const roleFamily = sanitizePlainTextField(filters.roleFamily ?? 'all', 80);
    const workMode = sanitizePlainTextField(filters.workMode ?? 'all', 20);

    const whereClauses: string[] = ['user_id = ?', 'created_at >= ?', 'created_at <= ?'];
    const params: SqlParam[] = [principal.userId, windowStart, windowEnd];
    if (workMode !== 'all') {
      whereClauses.push('work_mode = ?');
      params.push(workMode);
    }

    const rawApps = this.db.all<RawAppRow>(
      `SELECT id, company_name, job_title, stage_key, status, work_mode, source, match_score,
              applied_at, stage_entered_at, created_at, updated_at, archived_at, offered_salary
       FROM applications
       WHERE ${whereClauses.join(' AND ')}
       ORDER BY created_at ASC`,
      params
    );

    const apps: ApplicationTelemetryRecord[] = rawApps.map((r) => ({
      id: r.id,
      companyName: r.company_name,
      jobTitle: r.job_title,
      stageKey: r.stage_key,
      status: r.status,
      workMode: r.work_mode,
      source: r.source,
      matchScore: r.match_score ?? 0,
      appliedAt: r.applied_at,
      stageEnteredAt: r.stage_entered_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      archivedAt: r.archived_at,
      offeredSalary: r.offered_salary,
    }));

    const slas = this.db.all<StageSlaRow>(
      `SELECT * FROM analytics_stage_slas WHERE user_id = ? ORDER BY target_days ASC`,
      [principal.userId]
    );
    const cohorts = this.db.all<CohortMetricRow>(
      `SELECT * FROM analytics_cohort_metrics WHERE user_id = ? ORDER BY cohort_start DESC LIMIT 16`,
      [principal.userId]
    );
    const aggAttribution = this.db.all<RawAttributionAggRow>(
      `SELECT * FROM v_analytics_source_attribution_rollup WHERE user_id = ? ORDER BY time_decay_credit DESC`,
      [principal.userId]
    );
    const anomalies = this.db.all<AnomalyAlertRow>(
      `SELECT * FROM analytics_anomaly_alerts WHERE user_id = ? AND acknowledged_at IS NULL ORDER BY detected_at DESC LIMIT 20`,
      [principal.userId]
    );

    const attributionRows: SourceAttributionSummary[] = aggAttribution.map((row) => ({
      channel: row.touchpoint_channel,
      applicationsCount: row.touchpoints,
      outcomesCount: row.outcomes_attributed,
      firstTouchCredit: Number(row.first_touch_credit ?? 0),
      lastTouchCredit: Number(row.last_touch_credit ?? 0),
      linearCredit: Number(row.linear_credit ?? 0),
      timeDecayCredit: Number(row.time_decay_credit ?? 0),
      uShapedCredit: Number(row.u_shaped_credit ?? 0),
      conversionPct:
        row.touchpoints > 0 ? Number(((row.outcomes_attributed / row.touchpoints) * 100).toFixed(2)) : 0,
      avgMatchScore: 0,
    }));

    return buildFunnelOverview({
      apps,
      slas,
      cohorts,
      attributionRows,
      anomalies,
      windowStart,
      windowEnd,
      roleFamily,
      workMode,
      nowIsoStr: now,
    });
  }

  createSnapshot(principal: AuthPrincipal, input: CreateSnapshotInput): FunnelSnapshotRow {
    const overview = this.getLiveOverview(principal, {
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      roleFamily: input.roleFamily,
      workMode: input.workMode,
    });
    const id = generateSortableId('evt');
    const ts = nowIso();
    const stageCounts: Record<string, number> = {};
    for (const s of overview.stages) {
      stageCounts[s.stageKey] = s.cumulativeReached;
    }

    this.db.run(
      `INSERT INTO analytics_funnel_snapshots (
        id, user_id, snapshot_name, window_start, window_end, role_family, work_mode,
        total_applications, response_rate, interview_rate, offer_rate, acceptance_rate,
        median_days_to_response, median_days_to_offer, stage_counts_json, source_breakdown_json,
        bottleneck_stage, health_score, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.snapshotName, 120),
        input.windowStart,
        input.windowEnd,
        sanitizePlainTextField(input.roleFamily, 80),
        input.workMode,
        overview.totalApplications,
        overview.responseRatePct,
        overview.interviewRatePct,
        overview.offerRatePct,
        overview.acceptanceRatePct,
        overview.medianDaysToResponse,
        overview.p90DaysToResponse,
        JSON.stringify(stageCounts),
        JSON.stringify(overview.sourceAttribution),
        overview.bottleneckStage,
        overview.healthScore,
        sanitizePlainTextField(input.notes, 1000),
        ts,
        ts,
      ]
    );

    const row = this.db.get<FunnelSnapshotRow>(`SELECT * FROM analytics_funnel_snapshots WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('Funnel snapshot not found after creation');
    return row;
  }

  listSnapshots(principal: AuthPrincipal, page = 1, pageSize = 20) {
    const totalRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM analytics_funnel_snapshots WHERE user_id = ?`,
      [principal.userId]
    );
    const total = totalRow?.cnt ?? 0;
    const pagination = buildPaginationMeta(page, pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const rows = this.db.all<FunnelSnapshotRow>(
      `SELECT * FROM analytics_funnel_snapshots WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [principal.userId, pagination.pageSize, offset]
    );
    return { rows, pagination };
  }

  deleteSnapshot(principal: AuthPrincipal, snapshotId: string): void {
    const res = this.db.run(
      `DELETE FROM analytics_funnel_snapshots WHERE id = ? AND user_id = ?`,
      [snapshotId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError(`Funnel snapshot '${snapshotId}' not found`);
    }
  }

  listStageSlas(principal: AuthPrincipal): StageSlaRow[] {
    return this.db.all<StageSlaRow>(
      `SELECT * FROM analytics_stage_slas WHERE user_id = ? ORDER BY target_days ASC`,
      [principal.userId]
    );
  }

  upsertStageSla(principal: AuthPrincipal, input: UpsertStageSlaInput): StageSlaRow {
    if (input.warningDays < input.targetDays || input.criticalDays < input.warningDays) {
      throw new ValidationError('SLA thresholds must satisfy targetDays <= warningDays <= criticalDays');
    }
    const existing = this.db.get<StageSlaRow>(
      `SELECT * FROM analytics_stage_slas WHERE user_id = ? AND stage_key = ?`,
      [principal.userId, input.stageKey]
    );
    const ts = nowIso();
    const id = existing?.id ?? generateSortableId('stg');
    if (existing) {
      this.db.run(
        `UPDATE analytics_stage_slas
         SET stage_label = ?, target_days = ?, warning_days = ?, critical_days = ?,
             expected_conversion_pct = ?, auto_nudge_enabled = ?, escalation_channel = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [
          sanitizePlainTextField(input.stageLabel, 100),
          input.targetDays,
          input.warningDays,
          input.criticalDays,
          input.expectedConversionPct,
          input.autoNudgeEnabled ? 1 : 0,
          input.escalationChannel,
          ts,
          id,
          principal.userId,
        ]
      );
    } else {
      this.db.run(
        `INSERT INTO analytics_stage_slas (
          id, user_id, stage_key, stage_label, target_days, warning_days, critical_days,
          expected_conversion_pct, auto_nudge_enabled, escalation_channel, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          principal.userId,
          sanitizePlainTextField(input.stageKey, 60),
          sanitizePlainTextField(input.stageLabel, 100),
          input.targetDays,
          input.warningDays,
          input.criticalDays,
          input.expectedConversionPct,
          input.autoNudgeEnabled ? 1 : 0,
          input.escalationChannel,
          ts,
          ts,
        ]
      );
    }
    const updated = this.db.get<StageSlaRow>(`SELECT * FROM analytics_stage_slas WHERE id = ?`, [id]);
    if (!updated) throw new NotFoundError('Stage SLA not found');
    return updated;
  }

  listExperiments(principal: AuthPrincipal): ExperimentRow[] {
    return this.db.all<ExperimentRow>(
      `SELECT * FROM analytics_experiments WHERE user_id = ? ORDER BY updated_at DESC`,
      [principal.userId]
    );
  }

  createExperiment(principal: AuthPrincipal, input: CreateExperimentInput): ExperimentRow {
    if (input.controlSuccesses > input.controlTrials || input.variantSuccesses > input.variantTrials) {
      throw new ValidationError('Successes cannot exceed total trials');
    }
    const id = generateSortableId('evt');
    const ts = nowIso();
    const stats = evaluateExperimentStatistics(
      input.controlTrials,
      input.controlSuccesses,
      input.variantTrials,
      input.variantSuccesses,
      input.confidenceLevel
    );

    this.db.run(
      `INSERT INTO analytics_experiments (
        id, user_id, title, hypothesis, dimension, control_label, variant_label,
        control_trials, control_successes, variant_trials, variant_successes,
        confidence_level, status, winner, p_value, uplift_pct, started_at, ended_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.title, 140),
        sanitizePlainTextField(input.hypothesis, 600),
        input.dimension,
        sanitizePlainTextField(input.controlLabel, 80),
        sanitizePlainTextField(input.variantLabel, 80),
        input.controlTrials,
        input.controlSuccesses,
        input.variantTrials,
        input.variantSuccesses,
        input.confidenceLevel,
        'running',
        stats.winner,
        stats.pValue,
        stats.upliftPct,
        ts,
        null,
        ts,
        ts,
      ]
    );
    const created = this.db.get<ExperimentRow>(`SELECT * FROM analytics_experiments WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Experiment not found');
    return created;
  }

  updateExperiment(
    principal: AuthPrincipal,
    experimentId: string,
    patch: {
      controlTrials?: number;
      controlSuccesses?: number;
      variantTrials?: number;
      variantSuccesses?: number;
      status?: 'draft' | 'running' | 'paused' | 'concluded' | 'archived';
    }
  ): ExperimentRow {
    const existing = this.db.get<ExperimentRow>(
      `SELECT * FROM analytics_experiments WHERE id = ? AND user_id = ?`,
      [experimentId, principal.userId]
    );
    if (!existing) throw new NotFoundError(`Experiment '${experimentId}' not found`);

    const cTrials = patch.controlTrials ?? existing.control_trials;
    const cSucc = patch.controlSuccesses ?? existing.control_successes;
    const vTrials = patch.variantTrials ?? existing.variant_trials;
    const vSucc = patch.variantSuccesses ?? existing.variant_successes;
    if (cSucc > cTrials || vSucc > vTrials) {
      throw new ValidationError('Successes cannot exceed total trials');
    }
    const status = patch.status ?? existing.status;
    const stats = evaluateExperimentStatistics(cTrials, cSucc, vTrials, vSucc, existing.confidence_level);
    const ts = nowIso();
    const endedAt = status === 'concluded' ? existing.ended_at ?? ts : existing.ended_at;

    this.db.run(
      `UPDATE analytics_experiments
       SET control_trials = ?, control_successes = ?, variant_trials = ?, variant_successes = ?,
           status = ?, winner = ?, p_value = ?, uplift_pct = ?, ended_at = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [cTrials, cSucc, vTrials, vSucc, status, stats.winner, stats.pValue, stats.upliftPct, endedAt, ts, experimentId, principal.userId]
    );

    const updated = this.db.get<ExperimentRow>(`SELECT * FROM analytics_experiments WHERE id = ?`, [experimentId]);
    if (!updated) throw new NotFoundError('Experiment not found');
    return updated;
  }

  listGoals(principal: AuthPrincipal): GoalTargetRow[] {
    return this.db.all<GoalTargetRow>(
      `SELECT * FROM analytics_goal_targets WHERE user_id = ? ORDER BY due_at ASC`,
      [principal.userId]
    );
  }

  createGoal(principal: AuthPrincipal, input: CreateGoalTargetInput): GoalTargetRow {
    const id = generateSortableId('evt');
    const ts = nowIso();
    const status = this.deriveGoalStatus(input.metricKey, input.currentValue, input.targetValue);
    this.db.run(
      `INSERT INTO analytics_goal_targets (
        id, user_id, metric_key, target_value, current_value, period, status, due_at, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        input.metricKey,
        input.targetValue,
        input.currentValue,
        input.period,
        status,
        input.dueAt,
        sanitizePlainTextField(input.notes, 600),
        ts,
        ts,
      ]
    );
    const created = this.db.get<GoalTargetRow>(`SELECT * FROM analytics_goal_targets WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Goal target not found');
    return created;
  }

  updateGoal(
    principal: AuthPrincipal,
    goalId: string,
    patch: { targetValue?: number; currentValue?: number; status?: GoalTargetRow['status']; notes?: string }
  ): GoalTargetRow {
    const existing = this.db.get<GoalTargetRow>(
      `SELECT * FROM analytics_goal_targets WHERE id = ? AND user_id = ?`,
      [goalId, principal.userId]
    );
    if (!existing) throw new NotFoundError(`Goal '${goalId}' not found`);

    const targetValue = patch.targetValue ?? existing.target_value;
    const currentValue = patch.currentValue ?? existing.current_value;
    const status = patch.status ?? this.deriveGoalStatus(existing.metric_key, currentValue, targetValue);
    const notes = patch.notes !== undefined ? sanitizePlainTextField(patch.notes, 600) : existing.notes;
    const ts = nowIso();

    this.db.run(
      `UPDATE analytics_goal_targets SET target_value = ?, current_value = ?, status = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [targetValue, currentValue, status, notes, ts, goalId, principal.userId]
    );
    const updated = this.db.get<GoalTargetRow>(`SELECT * FROM analytics_goal_targets WHERE id = ?`, [goalId]);
    if (!updated) throw new NotFoundError('Goal not found');
    return updated;
  }

  recordAttributionTouchpoints(
    principal: AuthPrincipal,
    input: {
      applicationId?: string;
      touchpoints: Array<{ channel: string; stage: string; occurredAt: string }>;
      outcomeReached: boolean;
    }
  ): number {
    const ts = nowIso();
    const sorted = [...input.touchpoints].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    return this.db.withTransaction((conn) => {
      let inserted = 0;
      for (let i = 0; i < sorted.length; i += 1) {
        const tp = sorted[i]!;
        const weights = computeMultiTouchAttributionWeights(i, sorted.length);
        conn.run(
          `INSERT INTO analytics_attribution_events (
            id, user_id, application_id, touchpoint_channel, touchpoint_stage, touchpoint_order,
            weight_first_touch, weight_last_touch, weight_linear, weight_time_decay, weight_u_shaped,
            outcome_reached, occurred_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateSortableId('evt'),
            principal.userId,
            input.applicationId ?? null,
            sanitizePlainTextField(tp.channel, 60),
            sanitizePlainTextField(tp.stage, 60),
            i + 1,
            weights.firstTouch,
            weights.lastTouch,
            weights.linear,
            weights.timeDecay,
            weights.uShaped,
            input.outcomeReached ? 1 : 0,
            tp.occurredAt,
            ts,
          ]
        );
        inserted += 1;
      }
      return inserted;
    });
  }

  acknowledgeAnomaly(principal: AuthPrincipal, anomalyId: string): AnomalyAlertRow {
    const ts = nowIso();
    const res = this.db.run(
      `UPDATE analytics_anomaly_alerts SET acknowledged_at = ? WHERE id = ? AND user_id = ?`,
      [ts, anomalyId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError(`Anomaly alert '${anomalyId}' not found`);
    }
    const row = this.db.get<AnomalyAlertRow>(`SELECT * FROM analytics_anomaly_alerts WHERE id = ?`, [anomalyId]);
    if (!row) throw new NotFoundError('Anomaly not found');
    return row;
  }

  exportOverview(
    principal: AuthPrincipal,
    format: 'json' | 'csv' | 'markdown',
    filters: { windowStart?: string; windowEnd?: string; roleFamily?: string; workMode?: string }
  ): { contentType: string; filename: string; body: string } {
    const overview = this.getLiveOverview(principal, filters);
    if (format === 'csv') {
      return {
        contentType: 'text/csv; charset=utf-8',
        filename: 'funnel-analytics-report.csv',
        body: serializeOverviewToCsv(overview),
      };
    }
    if (format === 'markdown') {
      return {
        contentType: 'text/markdown; charset=utf-8',
        filename: 'funnel-analytics-report.md',
        body: serializeOverviewToMarkdown(overview),
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      filename: 'funnel-analytics-report.json',
      body: JSON.stringify(overview, null, 2),
    };
  }

  private deriveGoalStatus(
    metricKey: GoalMetricKey,
    currentValue: number,
    targetValue: number
  ): 'on_track' | 'at_risk' | 'behind' | 'achieved' {
    if (metricKey === 'max_ghosted_pct') {
      if (currentValue <= targetValue) return 'achieved';
      if (currentValue <= targetValue * 1.15) return 'at_risk';
      return 'behind';
    }
    if (currentValue >= targetValue) return 'achieved';
    const ratio = targetValue > 0 ? currentValue / targetValue : 0;
    if (ratio >= 0.7) return 'on_track';
    if (ratio >= 0.45) return 'at_risk';
    return 'behind';
  }
}
