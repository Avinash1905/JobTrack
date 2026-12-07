import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  analyzePanelConsensus,
  applyBlindRedactionIfNeeded,
  buildConsensusPacketMarkdown,
  computeInterviewerCalibrationMatrix,
  computeWeightedOverallScore,
  lintScorecardEvidence,
} from './interview-feedback.engine.js';
import type {
  CalibrationSessionRow,
  CompetencyRatingRow,
  ConsensusDecisionRow,
  CreateCalibrationSessionInput,
  CreateRubricTemplateInput,
  CreateScorecardPacketInput,
  FinalizeConsensusDecisionInput,
  ListPacketsQuery,
  RubricTemplateRow,
  ScorecardPacketRecord,
  ScorecardPacketRow,
  UpdateScorecardPacketInput,
} from './interview-feedback.types.js';

function mapPacketRow(
  row: ScorecardPacketRow,
  ratings: readonly CompetencyRatingRow[]
): ScorecardPacketRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    applicationId: row.application_id,
    interviewId: row.interview_id,
    rubricTemplateId: row.rubric_template_id,
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    roleTitle: row.role_title,
    companyName: row.company_name,
    interviewRound: row.interview_round,
    interviewerName: row.interviewer_name,
    interviewerRole: row.interviewer_role,
    recommendation: row.recommendation,
    confidenceLevel: row.confidence_level,
    overallScore: row.overall_score,
    blindLocked: row.blind_locked === 1,
    blindRedactedForViewer: false,
    strengthsSummary: row.strengths_summary,
    concernsSummary: row.concerns_summary,
    followUpProbes: JSON.parse(row.follow_up_probes_json || '[]') as string[],
    evidenceQuotes: JSON.parse(row.evidence_quotes_json || '[]') as string[],
    linterScore: row.linter_score,
    linterFlags: JSON.parse(row.linter_flags_json || '[]') as ScorecardPacketRecord['linterFlags'],
    ratings: ratings.map((r) => ({
      competencyKey: r.competency_key,
      competencyLabel: r.competency_label,
      weight: r.weight,
      score: r.score,
      signalType: r.signal_type,
      evidenceNote: r.evidence_note,
    })),
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class InterviewFeedbackService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  private requirePacketRow(principal: AuthPrincipal, id: string): ScorecardPacketRow {
    const row = this.db.get<ScorecardPacketRow>(
      'SELECT * FROM interview_scorecard_packets_v2 WHERE id = ?;',
      [id]
    );
    if (!row || (principal.role !== 'admin' && row.owner_user_id !== principal.userId)) {
      throw new NotFoundError('ScorecardPacket', id);
    }
    return row;
  }

  private loadRatingsForPackets(packetIds: readonly string[]): Map<string, CompetencyRatingRow[]> {
    const map = new Map<string, CompetencyRatingRow[]>();
    if (packetIds.length === 0) return map;
    const placeholders = packetIds.map(() => '?').join(', ');
    const rows = this.db.all<CompetencyRatingRow>(
      `SELECT * FROM interview_competency_ratings_v2 WHERE packet_id IN (${placeholders}) ORDER BY created_at ASC;`,
      packetIds
    );
    for (const r of rows) {
      const list = map.get(r.packet_id) ?? [];
      list.push(r);
      map.set(r.packet_id, list);
    }
    return map;
  }

  createRubricTemplate(principal: AuthPrincipal, input: CreateRubricTemplateInput) {
    const now = nowIso();
    const id = generateSortableId('stg');
    this.db.run(
      `INSERT INTO interview_rubric_templates_v2 (
        id, owner_user_id, organization_id, name, role_family, seniority,
        interview_round, competencies_json, passing_threshold, require_evidence_quotes,
        is_default, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        principal.organizationId ?? null,
        sanitizePlainTextField(input.name, 160),
        sanitizePlainTextField(input.roleFamily, 80),
        sanitizePlainTextField(input.seniority, 60),
        sanitizePlainTextField(input.interviewRound, 100),
        JSON.stringify(input.competencies),
        input.passingThreshold,
        input.requireEvidenceQuotes ? 1 : 0,
        input.isDefault ? 1 : 0,
        now,
        now,
      ]
    );
    return this.db.get<RubricTemplateRow>(
      'SELECT * FROM interview_rubric_templates_v2 WHERE id = ?;',
      [id]
    );
  }

  listRubricTemplates(principal: AuthPrincipal) {
    const rows =
      principal.role === 'admin'
        ? this.db.all<RubricTemplateRow>('SELECT * FROM interview_rubric_templates_v2 ORDER BY created_at DESC;')
        : this.db.all<RubricTemplateRow>(
            'SELECT * FROM interview_rubric_templates_v2 WHERE owner_user_id = ? ORDER BY created_at DESC;',
            [principal.userId]
          );
    return rows.map((r) => ({
      id: r.id,
      ownerUserId: r.owner_user_id,
      name: r.name,
      roleFamily: r.role_family,
      seniority: r.seniority,
      interviewRound: r.interview_round,
      competencies: JSON.parse(r.competencies_json || '[]') as Array<Record<string, unknown>>,
      passingThreshold: r.passing_threshold,
      requireEvidenceQuotes: r.require_evidence_quotes === 1,
      isDefault: r.is_default === 1,
      createdAt: r.created_at,
    }));
  }

  submitScorecardPacket(principal: AuthPrincipal, input: CreateScorecardPacketInput): ScorecardPacketRecord {
    const now = nowIso();
    const packetId = generateSortableId('int');
    const overallScore = computeWeightedOverallScore(input.ratings);
    const strengths = sanitizePlainTextField(input.strengthsSummary, 6000);
    const concerns = sanitizePlainTextField(input.concernsSummary, 6000);
    const probes = input.followUpProbes.map((p) => sanitizePlainTextField(p, 500));
    const quotes = input.evidenceQuotes.map((q) => sanitizePlainTextField(q, 1000));

    const lint = lintScorecardEvidence({
      strengthsSummary: strengths,
      concernsSummary: concerns,
      evidenceQuotes: quotes,
      overallScore,
      recommendation: input.recommendation,
      ratings: input.ratings,
    });

    this.db.withTransaction((tx) => {
      tx.run(
        `INSERT INTO interview_scorecard_packets_v2 (
          id, owner_user_id, application_id, interview_id, rubric_template_id,
          candidate_name, candidate_email, role_title, company_name, interview_round,
          interviewer_name, interviewer_role, recommendation, confidence_level,
          overall_score, blind_locked, strengths_summary, concerns_summary,
          follow_up_probes_json, evidence_quotes_json, linter_score, linter_flags_json,
          submitted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          packetId,
          principal.userId,
          input.applicationId ?? null,
          input.interviewId ?? null,
          input.rubricTemplateId ?? null,
          sanitizePlainTextField(input.candidateName, 140),
          input.candidateEmail ?? null,
          sanitizePlainTextField(input.roleTitle, 160),
          sanitizePlainTextField(input.companyName, 160),
          sanitizePlainTextField(input.interviewRound, 100),
          sanitizePlainTextField(input.interviewerName, 140),
          sanitizePlainTextField(input.interviewerRole, 100),
          input.recommendation,
          input.confidenceLevel,
          overallScore,
          input.blindLocked ? 1 : 0,
          strengths,
          concerns,
          JSON.stringify(probes),
          JSON.stringify(quotes),
          lint.linterScore,
          JSON.stringify(lint.findings),
          now,
          now,
          now,
        ]
      );

      for (const rating of input.ratings) {
        tx.run(
          `INSERT INTO interview_competency_ratings_v2 (
            id, packet_id, competency_key, competency_label, weight, score,
            signal_type, evidence_note, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            generateSortableId('nte'),
            packetId,
            sanitizePlainTextField(rating.competencyKey, 60),
            sanitizePlainTextField(rating.competencyLabel, 120),
            rating.weight,
            rating.score,
            rating.signalType,
            sanitizePlainTextField(rating.evidenceNote, 2000),
            now,
          ]
        );
      }

      for (const finding of lint.findings) {
        tx.run(
          `INSERT INTO interview_bias_audit_logs_v2 (
            id, packet_id, owner_user_id, rule_code, severity, matched_phrase,
            suggestion, acknowledged, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?);`,
          [
            generateSortableId('aud'),
            packetId,
            principal.userId,
            finding.ruleCode,
            finding.severity,
            finding.matchedPhrase,
            finding.suggestion,
            now,
          ]
        );
      }
    });

    const row = this.requirePacketRow(principal, packetId);
    const ratings = this.loadRatingsForPackets([packetId]).get(packetId) ?? [];
    return mapPacketRow(row, ratings);
  }

  listScorecardPackets(principal: AuthPrincipal, query: ListPacketsQuery) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];

    if (principal.role !== 'admin') {
      clauses.push('owner_user_id = ?');
      params.push(principal.userId);
    }
    if (query.candidateName) {
      clauses.push('LOWER(candidate_name) LIKE LOWER(?)');
      params.push(`%${query.candidateName}%`);
    }
    if (query.roleTitle) {
      clauses.push('LOWER(role_title) LIKE LOWER(?)');
      params.push(`%${query.roleTitle}%`);
    }
    if (query.recommendation) {
      clauses.push('recommendation = ?');
      params.push(query.recommendation);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM interview_scorecard_packets_v2 ${whereSql};`,
      params
    );
    const pagination = buildPaginationMeta(query.page, query.pageSize, Number(countRow?.cnt ?? 0));
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<ScorecardPacketRow>(
      `SELECT * FROM interview_scorecard_packets_v2 ${whereSql} ORDER BY submitted_at DESC LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );

    const ratingsMap = this.loadRatingsForPackets(rows.map((r) => r.id));
    const mapped = rows.map((r) => mapPacketRow(r, ratingsMap.get(r.id) ?? []));
    const items = applyBlindRedactionIfNeeded(mapped, query.viewerInterviewer);

    return { items, pagination };
  }

  updateScorecardPacket(
    principal: AuthPrincipal,
    id: string,
    input: UpdateScorecardPacketInput
  ): ScorecardPacketRecord {
    const existing = this.requirePacketRow(principal, id);
    const now = nowIso();

    const strengths =
      input.strengthsSummary !== undefined
        ? sanitizePlainTextField(input.strengthsSummary, 6000)
        : existing.strengths_summary;
    const concerns =
      input.concernsSummary !== undefined
        ? sanitizePlainTextField(input.concernsSummary, 6000)
        : existing.concerns_summary;
    const rec = input.recommendation ?? existing.recommendation;
    const quotes =
      input.evidenceQuotes !== undefined
        ? input.evidenceQuotes
        : (JSON.parse(existing.evidence_quotes_json || '[]') as string[]);

    const existingRatings = this.loadRatingsForPackets([id]).get(id) ?? [];
    const effectiveRatings =
      input.ratings ??
      existingRatings.map((r) => ({
        competencyKey: r.competency_key,
        competencyLabel: r.competency_label,
        weight: r.weight,
        score: r.score,
        signalType: r.signal_type,
        evidenceNote: r.evidence_note,
      }));
    const overallScore = computeWeightedOverallScore(effectiveRatings);
    const lint = lintScorecardEvidence({
      strengthsSummary: strengths,
      concernsSummary: concerns,
      evidenceQuotes: quotes,
      overallScore,
      recommendation: rec,
      ratings: effectiveRatings,
    });

    this.db.withTransaction((tx) => {
      tx.run(
        `UPDATE interview_scorecard_packets_v2 SET
          recommendation = ?,
          confidence_level = ?,
          overall_score = ?,
          blind_locked = ?,
          strengths_summary = ?,
          concerns_summary = ?,
          evidence_quotes_json = ?,
          linter_score = ?,
          linter_flags_json = ?,
          updated_at = ?
        WHERE id = ?;`,
        [
          rec,
          input.confidenceLevel ?? existing.confidence_level,
          overallScore,
          input.blindLocked !== undefined ? (input.blindLocked ? 1 : 0) : existing.blind_locked,
          strengths,
          concerns,
          JSON.stringify(quotes),
          lint.linterScore,
          JSON.stringify(lint.findings),
          now,
          id,
        ]
      );

      if (input.ratings) {
        tx.run('DELETE FROM interview_competency_ratings_v2 WHERE packet_id = ?;', [id]);
        for (const r of input.ratings) {
          tx.run(
            `INSERT INTO interview_competency_ratings_v2 (
              id, packet_id, competency_key, competency_label, weight, score,
              signal_type, evidence_note, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              generateSortableId('nte'),
              id,
              r.competencyKey,
              r.competencyLabel,
              r.weight,
              r.score,
              r.signalType,
              sanitizePlainTextField(r.evidenceNote, 2000),
              now,
            ]
          );
        }
      }
    });

    const updated = this.requirePacketRow(principal, id);
    return mapPacketRow(updated, this.loadRatingsForPackets([id]).get(id) ?? []);
  }

  deleteScorecardPacket(principal: AuthPrincipal, id: string): void {
    this.requirePacketRow(principal, id);
    this.db.run('DELETE FROM interview_scorecard_packets_v2 WHERE id = ?;', [id]);
  }

  getCandidateConsensus(principal: AuthPrincipal, candidateName: string, roleTitle?: string) {
    const clauses = ['LOWER(candidate_name) = LOWER(?)'];
    const params: SqlParam[] = [candidateName.trim()];
    if (principal.role !== 'admin') {
      clauses.push('owner_user_id = ?');
      params.push(principal.userId);
    }
    if (roleTitle && roleTitle.trim()) {
      clauses.push('LOWER(role_title) = LOWER(?)');
      params.push(roleTitle.trim());
    }

    const rows = this.db.all<ScorecardPacketRow>(
      `SELECT * FROM interview_scorecard_packets_v2 WHERE ${clauses.join(' AND ')} ORDER BY submitted_at ASC;`,
      params
    );
    if (rows.length === 0) {
      throw new NotFoundError('CandidateScorecardLoop', candidateName);
    }
    const ratingsMap = this.loadRatingsForPackets(rows.map((r) => r.id));
    const consensus = analyzePanelConsensus(rows, ratingsMap);
    const packets = rows.map((r) => mapPacketRow(r, ratingsMap.get(r.id) ?? []));
    const debriefMarkdown = buildConsensusPacketMarkdown(consensus, packets);

    return {
      consensus,
      packets,
      debriefMarkdown,
    };
  }

  finalizeConsensusDecision(
    principal: AuthPrincipal,
    input: FinalizeConsensusDecisionInput
  ) {
    const bundle = this.getCandidateConsensus(principal, input.candidateName, input.roleTitle);
    const now = nowIso();
    const id = generateSortableId('stg');

    this.db.run(
      `INSERT INTO interview_consensus_decisions_v2 (
        id, owner_user_id, application_id, candidate_name, role_title,
        final_decision, weighted_panel_score, agreement_index, split_panel_detected,
        decided_by, rationale_markdown, packet_ids_json, decided_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        input.applicationId ?? null,
        sanitizePlainTextField(input.candidateName, 140),
        sanitizePlainTextField(input.roleTitle, 160),
        input.finalDecision,
        bundle.consensus.weightedPanelScore,
        bundle.consensus.agreementIndex,
        bundle.consensus.splitPanelDetected ? 1 : 0,
        sanitizePlainTextField(input.decidedBy, 140),
        sanitizePlainTextField(input.rationaleMarkdown, 10000),
        JSON.stringify(bundle.packets.map((p) => p.id)),
        now,
        now,
      ]
    );

    return this.db.get<ConsensusDecisionRow>(
      'SELECT * FROM interview_consensus_decisions_v2 WHERE id = ?;',
      [id]
    );
  }

  getCalibrationAnalytics(principal: AuthPrincipal) {
    const rows =
      principal.role === 'admin'
        ? this.db.all<ScorecardPacketRow>('SELECT * FROM interview_scorecard_packets_v2;')
        : this.db.all<ScorecardPacketRow>(
            'SELECT * FROM interview_scorecard_packets_v2 WHERE owner_user_id = ?;',
            [principal.userId]
          );
    const matrix = computeInterviewerCalibrationMatrix(rows);
    const sessions =
      principal.role === 'admin'
        ? this.db.all<CalibrationSessionRow>('SELECT * FROM interview_calibration_sessions_v2 ORDER BY scheduled_at DESC;')
        : this.db.all<CalibrationSessionRow>(
            'SELECT * FROM interview_calibration_sessions_v2 WHERE owner_user_id = ? ORDER BY scheduled_at DESC;',
            [principal.userId]
          );
    return {
      ...matrix,
      totalPacketsAnalyzed: rows.length,
      sessions,
    };
  }

  createCalibrationSession(principal: AuthPrincipal, input: CreateCalibrationSessionInput) {
    const now = nowIso();
    const id = generateSortableId('stg');
    const matrix = this.getCalibrationAnalytics(principal);
    const flaggedInterviewers = matrix.interviewers
      .filter((i) => i.calibrationBand !== 'calibrated')
      .map((i) => ({
        interviewerName: i.interviewerName,
        band: i.calibrationBand,
        harshnessZScore: i.harshnessZScore,
      }));

    this.db.run(
      `INSERT INTO interview_calibration_sessions_v2 (
        id, owner_user_id, title, role_family, facilitator_name,
        participant_count, baseline_mean_score, variance_threshold,
        findings_json, action_items_json, status, scheduled_at, completed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'scheduled', ?, NULL, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.title, 160),
        sanitizePlainTextField(input.roleFamily, 80),
        sanitizePlainTextField(input.facilitatorName, 120),
        input.participantCount,
        input.baselineMeanScore,
        input.varianceThreshold,
        JSON.stringify(flaggedInterviewers),
        input.scheduledAt,
        now,
      ]
    );
    return this.db.get<CalibrationSessionRow>(
      'SELECT * FROM interview_calibration_sessions_v2 WHERE id = ?;',
      [id]
    );
  }

  lintDraftFeedback(input: {
    strengthsSummary: string;
    concernsSummary: string;
    evidenceQuotes: string[];
    recommendation: CreateScorecardPacketInput['recommendation'];
    ratings: CreateScorecardPacketInput['ratings'];
  }) {
    const overallScore = computeWeightedOverallScore(input.ratings);
    const lint = lintScorecardEvidence({
      strengthsSummary: input.strengthsSummary,
      concernsSummary: input.concernsSummary,
      evidenceQuotes: input.evidenceQuotes,
      overallScore,
      recommendation: input.recommendation,
      ratings: input.ratings,
    });
    return { overallScore, ...lint };
  }

  exportScorecardsCsv(principal: AuthPrincipal): string {
    const rows =
      principal.role === 'admin'
        ? this.db.all<ScorecardPacketRow>('SELECT * FROM interview_scorecard_packets_v2 ORDER BY submitted_at DESC;')
        : this.db.all<ScorecardPacketRow>(
            'SELECT * FROM interview_scorecard_packets_v2 WHERE owner_user_id = ? ORDER BY submitted_at DESC;',
            [principal.userId]
          );

    const header =
      'packet_id,candidate_name,role_title,company_name,interview_round,interviewer_name,recommendation,overall_score,confidence_level,linter_score,submitted_at';
    const esc = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') ? `"${s.replaceAll('"', '""')}"` : s;
    };
    const lines = rows.map((r) =>
      [
        r.id,
        r.candidate_name,
        r.role_title,
        r.company_name,
        r.interview_round,
        r.interviewer_name,
        r.recommendation,
        r.overall_score,
        r.confidence_level,
        r.linter_score,
        r.submitted_at,
      ]
        .map(esc)
        .join(',')
    );
    return [header, ...lines].join('\n');
  }
}
