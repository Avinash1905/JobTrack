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
  analyzeCommitteeConsensus,
  computeFunnelMetrics,
  computeSourceChannelRoi,
  evaluateCompApprovalTier,
  forecastRequisitionCompletion,
  getDefaultSlaHoursForStage,
  rankCandidateShortlist,
} from './recruiter-workspace.engine.js';
import type {
  AddPipelineCandidateInputSchema,
  BatchMoveCandidatesInputSchema,
  CreateOfferApprovalInputSchema,
  CreateRequisitionInputSchema,
  DecideOfferInputSchema,
  FinalizeCalibrationInputSchema,
  ListRequisitionsQuerySchema,
  MoveCandidateStageInputSchema,
  OfferApprovalRow,
  PanelScorecardRow,
  PipelineCandidateRow,
  PipelineStage,
  RequisitionRow,
  SlaAlertRow,
  SubmitPanelScorecardInputSchema,
  UpdateRequisitionInputSchema,
} from './recruiter-workspace.types.js';
import type { z } from 'zod';

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

function addHoursIso(baseIso: string, hours: number): string {
  const ms = new Date(baseIso).getTime();
  return new Date(ms + hours * 3_600_000).toISOString();
}

export class RecruiterWorkspaceService {
  constructor(private readonly db: DatabaseConnection) {}

  private assertReqAccess(principal: AuthPrincipal, reqRow: RequisitionRow): void {
    if (principal.role === 'admin') return;
    if (reqRow.owner_user_id === principal.userId) return;
    if (
      principal.organizationId &&
      reqRow.organization_id &&
      principal.organizationId === reqRow.organization_id &&
      (principal.role === 'recruiter' || principal.role === 'placement_officer')
    ) {
      return;
    }
    throw new NotFoundError('Requisition', reqRow.id);
  }

  private getRequisitionOrThrow(principal: AuthPrincipal, reqId: string): RequisitionRow {
    const row = this.db.get<RequisitionRow>(
      'SELECT * FROM recruiter_requisitions_v2 WHERE id = ?;',
      [reqId]
    );
    if (!row) {
      throw new NotFoundError('Requisition', reqId);
    }
    this.assertReqAccess(principal, row);
    return row;
  }

  private getCandidateOrThrow(principal: AuthPrincipal, candidateId: string): PipelineCandidateRow {
    const row = this.db.get<PipelineCandidateRow>(
      'SELECT * FROM recruiter_pipeline_candidates_v2 WHERE id = ?;',
      [candidateId]
    );
    if (!row) {
      throw new NotFoundError('PipelineCandidate', candidateId);
    }
    this.getRequisitionOrThrow(principal, row.requisition_id);
    return row;
  }

  private formatRequisition(row: RequisitionRow) {
    return {
      id: row.id,
      reqCode: row.req_code,
      title: row.title,
      department: row.department,
      hiringManagerName: row.hiring_manager_name,
      location: row.location,
      workMode: row.work_mode,
      levelBand: row.level_band,
      headcountTarget: row.headcount_target,
      headcountFilled: row.headcount_filled,
      compBandMin: row.comp_band_min,
      compBandMax: row.comp_band_max,
      currency: row.currency,
      slaDaysTarget: row.sla_days_target,
      priority: row.priority,
      status: row.status,
      targetStartDate: row.target_start_date,
      openedAt: row.opened_at,
      closedAt: row.closed_at,
    };
  }

  private formatCandidate(row: PipelineCandidateRow) {
    return {
      id: row.id,
      requisitionId: row.requisition_id,
      candidateUserId: row.candidate_user_id,
      candidateName: row.candidate_name,
      candidateEmail: row.candidate_email,
      currentTitle: row.current_title,
      currentCompany: row.current_company,
      stage: row.stage,
      sourceChannel: row.source_channel,
      matchScore: row.match_score,
      expectedComp: row.expected_comp,
      noticePeriodDays: row.notice_period_days,
      priorityFlag: row.priority_flag === 1,
      slaDeadlineAt: row.sla_deadline_at,
      stageEnteredAt: row.stage_entered_at,
      lastActivityAt: row.last_activity_at,
      tags: parseStringArray(row.tags_json),
      recruiterNotes: row.recruiter_notes,
      rejectionReason: row.rejection_reason,
    };
  }

  createRequisition(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateRequisitionInputSchema>
  ) {
    if (input.compBandMax < input.compBandMin) {
      throw new ValidationError('compBandMax must be greater than or equal to compBandMin');
    }
    const id = generateSortableId('rec');
    const now = nowIso();
    this.db.run(
      `INSERT INTO recruiter_requisitions_v2 (
        id, owner_user_id, organization_id, job_id, req_code, title, department,
        hiring_manager_name, location, work_mode, level_band, headcount_target,
        headcount_filled, comp_band_min, comp_band_max, currency, sla_days_target,
        priority, status, target_start_date, opened_at, closed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'open', ?, ?, NULL, ?, ?);`,
      [
        id,
        principal.userId,
        principal.organizationId ?? null,
        input.jobId ?? null,
        sanitizePlainTextField(input.reqCode, 40),
        sanitizePlainTextField(input.title, 160),
        sanitizePlainTextField(input.department, 100),
        sanitizePlainTextField(input.hiringManagerName, 120),
        sanitizePlainTextField(input.location, 120),
        input.workMode,
        input.levelBand,
        input.headcountTarget,
        input.compBandMin,
        input.compBandMax,
        input.currency,
        input.slaDaysTarget,
        input.priority,
        input.targetStartDate ?? null,
        now,
        now,
        now,
      ]
    );
    return this.formatRequisition(this.getRequisitionOrThrow(principal, id));
  }

  listRequisitions(
    principal: AuthPrincipal,
    query: z.infer<typeof ListRequisitionsQuerySchema>
  ) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];

    if (principal.role !== 'admin') {
      if (principal.organizationId) {
        clauses.push('(owner_user_id = ? OR organization_id = ?)');
        params.push(principal.userId, principal.organizationId);
      } else {
        clauses.push('owner_user_id = ?');
        params.push(principal.userId);
      }
    }

    if (query.status) {
      clauses.push('status = ?');
      params.push(query.status);
    }
    if (query.priority) {
      clauses.push('priority = ?');
      params.push(query.priority);
    }
    if (query.department) {
      clauses.push('LOWER(department) = LOWER(?)');
      params.push(query.department);
    }
    if (query.search) {
      clauses.push('(LOWER(title) LIKE ? OR LOWER(req_code) LIKE ? OR LOWER(hiring_manager_name) LIKE ?)');
      const pattern = `%${query.search.toLowerCase()}%`;
      params.push(pattern, pattern, pattern);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const totalRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM recruiter_requisitions_v2 ${whereSql};`,
      params
    );
    const totalItems = totalRow?.cnt ?? 0;
    const pagination = buildPaginationMeta(query.page, query.pageSize, totalItems);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<RequisitionRow>(
      `SELECT * FROM recruiter_requisitions_v2 ${whereSql} ORDER BY updated_at DESC LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );

    return {
      items: rows.map((r) => this.formatRequisition(r)),
      pagination,
    };
  }

  updateRequisition(
    principal: AuthPrincipal,
    reqId: string,
    input: z.infer<typeof UpdateRequisitionInputSchema>
  ) {
    const existing = this.getRequisitionOrThrow(principal, reqId);
    const nextMin = input.compBandMin ?? existing.comp_band_min;
    const nextMax = input.compBandMax ?? existing.comp_band_max;
    if (nextMax < nextMin) {
      throw new ValidationError('compBandMax cannot be lower than compBandMin');
    }

    const now = nowIso();
    const nextStatus = input.status ?? existing.status;
    const closedAt =
      nextStatus === 'filled' || nextStatus === 'cancelled'
        ? existing.closed_at ?? now
        : null;

    this.db.run(
      `UPDATE recruiter_requisitions_v2
       SET title = ?, hiring_manager_name = ?, headcount_target = ?, comp_band_min = ?,
           comp_band_max = ?, sla_days_target = ?, priority = ?, status = ?,
           target_start_date = ?, closed_at = ?, updated_at = ?
       WHERE id = ?;`,
      [
        input.title ? sanitizePlainTextField(input.title, 160) : existing.title,
        input.hiringManagerName
          ? sanitizePlainTextField(input.hiringManagerName, 120)
          : existing.hiring_manager_name,
        input.headcountTarget ?? existing.headcount_target,
        nextMin,
        nextMax,
        input.slaDaysTarget ?? existing.sla_days_target,
        input.priority ?? existing.priority,
        nextStatus,
        input.targetStartDate === undefined ? existing.target_start_date : input.targetStartDate,
        closedAt,
        now,
        reqId,
      ]
    );

    return this.formatRequisition(this.getRequisitionOrThrow(principal, reqId));
  }

  addCandidateToPipeline(
    principal: AuthPrincipal,
    input: z.infer<typeof AddPipelineCandidateInputSchema>
  ) {
    this.getRequisitionOrThrow(principal, input.requisitionId);
    const now = nowIso();
    const slaHours = getDefaultSlaHoursForStage(input.stage);
    const slaDeadline = slaHours > 0 ? addHoursIso(now, slaHours) : addDays(now, 30);
    const id = generateSortableId('app');

    this.db.run(
      `INSERT INTO recruiter_pipeline_candidates_v2 (
        id, requisition_id, owner_user_id, candidate_user_id, candidate_name,
        candidate_email, current_title, current_company, stage, source_channel,
        match_score, expected_comp, notice_period_days, priority_flag,
        sla_deadline_at, stage_entered_at, last_activity_at, tags_json,
        recruiter_notes, rejection_reason, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?);`,
      [
        id,
        input.requisitionId,
        principal.userId,
        input.candidateUserId ?? null,
        sanitizePlainTextField(input.candidateName, 140),
        input.candidateEmail.trim().toLowerCase(),
        sanitizePlainTextField(input.currentTitle, 140),
        sanitizePlainTextField(input.currentCompany, 140),
        input.stage,
        input.sourceChannel,
        input.matchScore,
        input.expectedComp ?? null,
        input.noticePeriodDays,
        input.priorityFlag ? 1 : 0,
        slaDeadline,
        now,
        now,
        JSON.stringify(input.tags),
        sanitizePlainTextField(input.recruiterNotes, 5000),
        now,
        now,
      ]
    );

    return this.formatCandidate(this.getCandidateOrThrow(principal, id));
  }

  listPipelineCandidates(principal: AuthPrincipal, requisitionId: string, stage?: PipelineStage) {
    this.getRequisitionOrThrow(principal, requisitionId);
    const rows = stage
      ? this.db.all<PipelineCandidateRow>(
          `SELECT * FROM recruiter_pipeline_candidates_v2
           WHERE requisition_id = ? AND stage = ?
           ORDER BY priority_flag DESC, match_score DESC;`,
          [requisitionId, stage]
        )
      : this.db.all<PipelineCandidateRow>(
          `SELECT * FROM recruiter_pipeline_candidates_v2
           WHERE requisition_id = ?
           ORDER BY priority_flag DESC, match_score DESC;`,
          [requisitionId]
        );
    return rows.map((r) => this.formatCandidate(r));
  }

  moveCandidateStage(
    principal: AuthPrincipal,
    candidateId: string,
    input: z.infer<typeof MoveCandidateStageInputSchema>
  ) {
    const existing = this.getCandidateOrThrow(principal, candidateId);
    if (existing.stage === input.toStage) {
      return this.formatCandidate(existing);
    }

    const now = nowIso();
    const hoursInPrev = Math.max(
      0,
      Number(((new Date(now).getTime() - new Date(existing.stage_entered_at).getTime()) / 3_600_000).toFixed(2))
    );
    const nextSlaHours = getDefaultSlaHoursForStage(input.toStage);
    const nextSlaDeadline = nextSlaHours > 0 ? addHoursIso(now, nextSlaHours) : now;

    this.db.withTransaction((tx) => {
      tx.run(
        `UPDATE recruiter_pipeline_candidates_v2
         SET stage = ?, sla_deadline_at = ?, stage_entered_at = ?, last_activity_at = ?,
             rejection_reason = ?, updated_at = ?
         WHERE id = ?;`,
        [
          input.toStage,
          nextSlaDeadline,
          now,
          now,
          input.toStage === 'rejected'
            ? sanitizePlainTextField(input.rejectionReason ?? input.rationale, 500)
            : null,
          now,
          candidateId,
        ]
      );

      tx.run(
        `INSERT INTO recruiter_stage_transitions_v2 (
          id, requisition_id, candidate_id, actor_user_id, from_stage, to_stage,
          hours_in_previous_stage, rationale, transitioned_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          generateSortableId('stg'),
          existing.requisition_id,
          candidateId,
          principal.userId,
          existing.stage,
          input.toStage,
          hoursInPrev,
          sanitizePlainTextField(input.rationale, 2000),
          now,
        ]
      );

      if (input.toStage === 'hired') {
        tx.run(
          `UPDATE recruiter_requisitions_v2
           SET headcount_filled = headcount_filled + 1,
               status = CASE WHEN headcount_filled + 1 >= headcount_target THEN 'filled' ELSE status END,
               closed_at = CASE WHEN headcount_filled + 1 >= headcount_target THEN ? ELSE closed_at END,
               updated_at = ?
           WHERE id = ?;`,
          [now, now, existing.requisition_id]
        );
      }

      tx.run(
        `UPDATE recruiter_sla_alerts_v2
         SET status = 'resolved', resolved_at = ?, updated_at = ?
         WHERE candidate_id = ? AND status != 'resolved';`,
        [now, now, candidateId]
      );
    });

    return this.formatCandidate(this.getCandidateOrThrow(principal, candidateId));
  }

  batchMoveCandidates(
    principal: AuthPrincipal,
    input: z.infer<typeof BatchMoveCandidatesInputSchema>
  ) {
    const moved = [];
    for (const candidateId of input.candidateIds) {
      moved.push(
        this.moveCandidateStage(principal, candidateId, {
          toStage: input.toStage,
          rationale: input.rationale,
        })
      );
    }
    return { updatedCount: moved.length, candidates: moved };
  }

  submitPanelScorecard(
    principal: AuthPrincipal,
    input: z.infer<typeof SubmitPanelScorecardInputSchema>
  ) {
    const cand = this.getCandidateOrThrow(principal, input.candidateId);
    if (cand.requisition_id !== input.requisitionId) {
      throw new ValidationError('Candidate does not belong to the specified requisition');
    }

    const id = generateSortableId('int');
    const now = nowIso();
    this.db.run(
      `INSERT INTO recruiter_interview_panels_v2 (
        id, requisition_id, candidate_id, reviewer_user_id, panelist_name, panelist_role,
        round_type, technical_score, communication_score, ownership_score,
        problem_solving_score, recommendation, calibration_weight, strengths_json,
        concerns_json, feedback_summary, submitted_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.requisitionId,
        input.candidateId,
        principal.userId,
        sanitizePlainTextField(input.panelistName, 120),
        sanitizePlainTextField(input.panelistRole, 100),
        input.roundType,
        input.technicalScore,
        input.communicationScore,
        input.ownershipScore,
        input.problemSolvingScore,
        input.recommendation,
        input.calibrationWeight,
        JSON.stringify(input.strengths),
        JSON.stringify(input.concerns),
        sanitizePlainTextField(input.feedbackSummary, 5000),
        now,
        now,
      ]
    );

    const calibration = this.getCandidateCalibration(principal, input.requisitionId, input.candidateId);
    this.db.run(
      `INSERT INTO recruiter_calibration_sessions_v2 (
        id, requisition_id, candidate_id, moderator_user_id, weighted_score,
        variance_index, split_vote_detected, consensus_decision, dissent_notes,
        action_items_json, finalized_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '[]', NULL, ?, ?)
      ON CONFLICT(requisition_id, candidate_id) DO UPDATE SET
        weighted_score = excluded.weighted_score,
        variance_index = excluded.variance_index,
        split_vote_detected = excluded.split_vote_detected,
        updated_at = excluded.updated_at;`,
      [
        generateSortableId('evt'),
        input.requisitionId,
        input.candidateId,
        principal.userId,
        calibration.weightedCompetencyScore,
        calibration.varianceIndex,
        calibration.splitVoteDetected ? 1 : 0,
        calibration.suggestedDecision,
        now,
        now,
      ]
    );

    return {
      scorecardId: id,
      calibration,
    };
  }

  getCandidateCalibration(principal: AuthPrincipal, requisitionId: string, candidateId: string) {
    this.getCandidateOrThrow(principal, candidateId);
    const cards = this.db.all<PanelScorecardRow>(
      `SELECT * FROM recruiter_interview_panels_v2
       WHERE requisition_id = ? AND candidate_id = ?
       ORDER BY submitted_at ASC;`,
      [requisitionId, candidateId]
    );
    const consensus = analyzeCommitteeConsensus(candidateId, cards);
    return {
      ...consensus,
      scorecards: cards.map((c) => ({
        id: c.id,
        panelistName: c.panelist_name,
        panelistRole: c.panelist_role,
        roundType: c.round_type,
        technicalScore: c.technical_score,
        communicationScore: c.communication_score,
        ownershipScore: c.ownership_score,
        problemSolvingScore: c.problem_solving_score,
        recommendation: c.recommendation,
        calibrationWeight: c.calibration_weight,
        strengths: parseStringArray(c.strengths_json),
        concerns: parseStringArray(c.concerns_json),
        feedbackSummary: c.feedback_summary,
        submittedAt: c.submitted_at,
      })),
    };
  }

  finalizeCalibration(
    principal: AuthPrincipal,
    requisitionId: string,
    candidateId: string,
    input: z.infer<typeof FinalizeCalibrationInputSchema>
  ) {
    this.getCandidateOrThrow(principal, candidateId);
    const summary = this.getCandidateCalibration(principal, requisitionId, candidateId);
    const now = nowIso();
    this.db.run(
      `INSERT INTO recruiter_calibration_sessions_v2 (
        id, requisition_id, candidate_id, moderator_user_id, weighted_score,
        variance_index, split_vote_detected, consensus_decision, dissent_notes,
        action_items_json, finalized_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(requisition_id, candidate_id) DO UPDATE SET
        consensus_decision = excluded.consensus_decision,
        dissent_notes = excluded.dissent_notes,
        action_items_json = excluded.action_items_json,
        finalized_at = excluded.finalized_at,
        updated_at = excluded.updated_at;`,
      [
        generateSortableId('evt'),
        requisitionId,
        candidateId,
        principal.userId,
        summary.weightedCompetencyScore,
        summary.varianceIndex,
        summary.splitVoteDetected ? 1 : 0,
        input.consensusDecision,
        sanitizePlainTextField(input.dissentNotes, 3000),
        JSON.stringify(input.actionItems),
        now,
        now,
        now,
      ]
    );
    return {
      requisitionId,
      candidateId,
      consensusDecision: input.consensusDecision,
      weightedScore: summary.weightedCompetencyScore,
      varianceIndex: summary.varianceIndex,
      finalizedAt: now,
    };
  }

  scanAndRecordSlaAlerts(principal: AuthPrincipal, requisitionId?: string) {
    const reqFilter = requisitionId ? 'AND c.requisition_id = ?' : '';
    const params: SqlParam[] = [principal.userId];
    if (requisitionId) params.push(requisitionId);

    const activeCandidates = this.db.all<PipelineCandidateRow>(
      `SELECT c.* FROM recruiter_pipeline_candidates_v2 c
       JOIN recruiter_requisitions_v2 r ON r.id = c.requisition_id
       WHERE r.owner_user_id = ?
         AND c.stage NOT IN ('hired', 'rejected', 'withdrawn')
         ${reqFilter};`,
      params
    );

    const now = nowIso();
    const nowMs = new Date(now).getTime();
    const generated: SlaAlertRow[] = [];

    for (const cand of activeCandidates) {
      const deadlineMs = new Date(cand.sla_deadline_at).getTime();
      const hoursOverdue = Number(((nowMs - deadlineMs) / 3_600_000).toFixed(1));
      if (hoursOverdue < -12) continue;

      const alertType = hoursOverdue > 0 ? 'stage_sla_breach' : 'stage_sla_warning';
      const severity = hoursOverdue > 24 ? 'critical' : hoursOverdue > 0 ? 'warning' : 'info';

      const existingOpen = this.db.get<{ id: string }>(
        `SELECT id FROM recruiter_sla_alerts_v2
         WHERE candidate_id = ? AND alert_type = ? AND status = 'open';`,
        [cand.id, alertType]
      );
      if (existingOpen) continue;

      const id = generateSortableId('ntf');
      this.db.run(
        `INSERT INTO recruiter_sla_alerts_v2 (
          id, requisition_id, candidate_id, owner_user_id, alert_type, severity,
          stage_name, hours_overdue, status, escalation_note, resolved_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', '', NULL, ?, ?);`,
        [
          id,
          cand.requisition_id,
          cand.id,
          principal.userId,
          alertType,
          severity,
          cand.stage,
          Math.max(0, hoursOverdue),
          now,
          now,
        ]
      );
      const inserted = this.db.get<SlaAlertRow>(
        'SELECT * FROM recruiter_sla_alerts_v2 WHERE id = ?;',
        [id]
      );
      if (inserted) generated.push(inserted);
    }

    const openAlerts = this.db.all<SlaAlertRow>(
      `SELECT * FROM recruiter_sla_alerts_v2
       WHERE owner_user_id = ? AND status != 'resolved'
       ORDER BY created_at DESC;`,
      [principal.userId]
    );

    return {
      newlyGeneratedCount: generated.length,
      openAlerts,
    };
  }

  createOfferApproval(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateOfferApprovalInputSchema>
  ) {
    const reqRow = this.getRequisitionOrThrow(principal, input.requisitionId);
    const cand = this.getCandidateOrThrow(principal, input.candidateId);
    if (cand.requisition_id !== reqRow.id) {
      throw new ValidationError('Candidate does not belong to requisition');
    }

    const bandEval = evaluateCompApprovalTier(
      input.baseSalary,
      reqRow.comp_band_min,
      reqRow.comp_band_max
    );
    const totalFirstYearComp =
      input.baseSalary + input.equityAnnualValue + input.signOnBonus;
    const now = nowIso();
    const expiresAt = addDays(now, input.expiresInDays);
    const id = generateSortableId('evt');

    this.db.run(
      `INSERT INTO recruiter_offer_approvals_v2 (
        id, requisition_id, candidate_id, owner_user_id, base_salary,
        equity_annual_value, sign_on_bonus, total_first_year_comp, currency,
        compa_ratio, required_approval_tier, approval_status, approver_notes,
        expires_at, decided_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?, ?, NULL, ?, ?);`,
      [
        id,
        reqRow.id,
        cand.id,
        principal.userId,
        input.baseSalary,
        input.equityAnnualValue,
        input.signOnBonus,
        totalFirstYearComp,
        input.currency,
        bandEval.compaRatio,
        bandEval.requiredApprovalTier,
        sanitizePlainTextField(input.approverNotes, 2000),
        expiresAt,
        now,
        now,
      ]
    );

    return this.db.get<OfferApprovalRow>(
      'SELECT * FROM recruiter_offer_approvals_v2 WHERE id = ?;',
      [id]
    );
  }

  decideOfferApproval(
    principal: AuthPrincipal,
    offerId: string,
    input: z.infer<typeof DecideOfferInputSchema>
  ) {
    const offer = this.db.get<OfferApprovalRow>(
      'SELECT * FROM recruiter_offer_approvals_v2 WHERE id = ?;',
      [offerId]
    );
    if (!offer) {
      throw new NotFoundError('OfferApproval', offerId);
    }
    this.getRequisitionOrThrow(principal, offer.requisition_id);
    const now = nowIso();

    this.db.run(
      `UPDATE recruiter_offer_approvals_v2
       SET approval_status = ?, approver_notes = ?, decided_at = ?, updated_at = ?
       WHERE id = ?;`,
      [
        input.approvalStatus,
        input.approverNotes !== undefined
          ? sanitizePlainTextField(input.approverNotes, 2000)
          : offer.approver_notes,
        now,
        now,
        offerId,
      ]
    );

    if (input.approvalStatus === 'accepted') {
      this.moveCandidateStage(principal, offer.candidate_id, {
        toStage: 'hired',
        rationale: 'Offer accepted via offer approval workflow',
      });
    } else if (input.approvalStatus === 'extended') {
      this.moveCandidateStage(principal, offer.candidate_id, {
        toStage: 'offer',
        rationale: 'Formal offer extended to candidate',
      });
    }

    return this.db.get<OfferApprovalRow>(
      'SELECT * FROM recruiter_offer_approvals_v2 WHERE id = ?;',
      [offerId]
    );
  }

  getRequisitionAnalytics(principal: AuthPrincipal, requisitionId: string) {
    const reqRow = this.getRequisitionOrThrow(principal, requisitionId);
    const candidates = this.db.all<PipelineCandidateRow>(
      'SELECT * FROM recruiter_pipeline_candidates_v2 WHERE requisition_id = ?;',
      [requisitionId]
    );
    const scorecards = this.db.all<PanelScorecardRow>(
      'SELECT * FROM recruiter_interview_panels_v2 WHERE requisition_id = ?;',
      [requisitionId]
    );
    const transitions = this.db.all<{ from_stage: PipelineStage; hours_in_previous_stage: number }>(
      'SELECT from_stage, hours_in_previous_stage FROM recruiter_stage_transitions_v2 WHERE requisition_id = ?;',
      [requisitionId]
    );

    const scorecardsByCand = new Map<string, PanelScorecardRow[]>();
    for (const sc of scorecards) {
      const arr = scorecardsByCand.get(sc.candidate_id) ?? [];
      arr.push(sc);
      scorecardsByCand.set(sc.candidate_id, arr);
    }

    const dwellByStage = new Map<PipelineStage, number[]>();
    for (const tr of transitions) {
      const arr = dwellByStage.get(tr.from_stage) ?? [];
      arr.push(tr.hours_in_previous_stage);
      dwellByStage.set(tr.from_stage, arr);
    }

    const now = nowIso();
    return {
      requisition: this.formatRequisition(reqRow),
      shortlist: rankCandidateShortlist(candidates, scorecardsByCand, reqRow),
      funnel: computeFunnelMetrics(candidates, dwellByStage),
      sourceRoi: computeSourceChannelRoi(candidates),
      forecast: forecastRequisitionCompletion(reqRow, candidates, now),
    };
  }

  exportRequisitionCsv(principal: AuthPrincipal, requisitionId: string): string {
    const analytics = this.getRequisitionAnalytics(principal, requisitionId);
    const candidates = this.listPipelineCandidates(principal, requisitionId);
    const headers = [
      'ReqCode',
      'CandidateName',
      'CandidateEmail',
      'Stage',
      'SourceChannel',
      'MatchScore',
      'ExpectedComp',
      'NoticeDays',
      'SlaDeadlineAt',
    ];
    const lines = [headers.join(',')];
    for (const c of candidates) {
      const row = [
        analytics.requisition.reqCode,
        `"${c.candidateName.replaceAll('"', '""')}"`,
        c.candidateEmail,
        c.stage,
        c.sourceChannel,
        String(c.matchScore),
        c.expectedComp !== null ? String(c.expectedComp) : '',
        String(c.noticePeriodDays),
        c.slaDeadlineAt,
      ];
      lines.push(row.join(','));
    }
    return lines.join('\n');
  }
}
