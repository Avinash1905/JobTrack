import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  classifyPlacementTier,
  computeConflictFreeInterviewSlots,
  computeCycleAnalytics,
  evaluateCampaignEligibility,
  serializeCycleSummaryToCsv,
} from './placement-drives.engine.js';
import type {
  CycleAnalyticsSummary,
  PlacementCampaignRow,
  PlacementCycleRow,
  PlacementOfferRow,
  PlacementRegistrationRow,
  PlacementRoomRow,
  PlacementRoundRow,
  PlacementRoundType,
  SlotAssignmentPlan,
} from './placement-drives.types.js';

export class PlacementDrivesService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  listCycles(principal: AuthPrincipal): PlacementCycleRow[] {
    return this.db.all<PlacementCycleRow>(
      `SELECT * FROM placement_v2_cycles WHERE owner_user_id = ? ORDER BY created_at DESC`,
      [principal.userId]
    );
  }

  createCycle(
    principal: AuthPrincipal,
    input: {
      name: string;
      academicYear: string;
      campusName: string;
      targetPlacementPct: number;
      dreamTierThreshold: number;
      superDreamThreshold: number;
      maxOffersPerStudent: number;
    }
  ): PlacementCycleRow {
    if (input.superDreamThreshold < input.dreamTierThreshold) {
      throw new ValidationError('superDreamThreshold must be >= dreamTierThreshold');
    }
    const id = generateSortableId('drv');
    const ts = nowIso();
    this.db.run(
      `INSERT INTO placement_v2_cycles (
        id, owner_user_id, name, academic_year, campus_name, target_placement_pct,
        dream_tier_threshold, super_dream_threshold, max_offers_per_student, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.name, 120),
        sanitizePlainTextField(input.academicYear, 30),
        sanitizePlainTextField(input.campusName, 120),
        input.targetPlacementPct,
        input.dreamTierThreshold,
        input.superDreamThreshold,
        input.maxOffersPerStudent,
        ts,
        ts,
      ]
    );
    const created = this.db.get<PlacementCycleRow>(`SELECT * FROM placement_v2_cycles WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Placement cycle not found');
    return created;
  }

  listCampaigns(principal: AuthPrincipal, cycleId?: string, page = 1, pageSize = 20) {
    const where = cycleId ? 'owner_user_id = ? AND cycle_id = ?' : 'owner_user_id = ?';
    const params = cycleId ? [principal.userId, cycleId] : [principal.userId];
    const totalRow = this.db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM placement_v2_campaigns WHERE ${where}`, params);
    const pagination = buildPaginationMeta(page, pageSize, totalRow?.cnt ?? 0);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const rows = this.db.all<PlacementCampaignRow>(
      `SELECT * FROM placement_v2_campaigns WHERE ${where} ORDER BY drive_date ASC LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );
    return { rows, pagination };
  }

  createCampaign(
    principal: AuthPrincipal,
    input: {
      cycleId: string;
      companyName: string;
      roleTitle: string;
      ctcAnnual: number;
      baseSalaryAnnual: number;
      joiningBonus: number;
      equityAnnual: number;
      currency: string;
      minCgpa: number;
      maxActiveBacklogs: number;
      allowedBranches: string[];
      minTenthPct: number;
      minTwelfthPct: number;
      allowAlreadyPlacedUpgrade: boolean;
      intakeCapacity: number;
      driveDate: string;
      registrationDeadline: string;
      venue: string;
      isInternshipPpo: boolean;
    }
  ): PlacementCampaignRow {
    const cycle = this.db.get<PlacementCycleRow>(
      `SELECT * FROM placement_v2_cycles WHERE id = ? AND owner_user_id = ?`,
      [input.cycleId, principal.userId]
    );
    if (!cycle) throw new NotFoundError(`Placement cycle '${input.cycleId}' not found`);

    const id = generateSortableId('drv');
    const ts = nowIso();
    const tier = classifyPlacementTier(
      input.ctcAnnual,
      cycle.dream_tier_threshold,
      cycle.super_dream_threshold,
      input.isInternshipPpo
    );

    this.db.run(
      `INSERT INTO placement_v2_campaigns (
        id, cycle_id, owner_user_id, company_name, role_title, tier, ctc_annual,
        base_salary_annual, joining_bonus, equity_annual, currency, min_cgpa, max_active_backlogs,
        allowed_branches_json, min_tenth_pct, min_twelfth_pct, allow_already_placed_upgrade,
        intake_capacity, drive_date, registration_deadline, venue, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      [
        id,
        cycle.id,
        principal.userId,
        sanitizePlainTextField(input.companyName, 120),
        sanitizePlainTextField(input.roleTitle, 120),
        tier,
        input.ctcAnnual,
        input.baseSalaryAnnual,
        input.joiningBonus,
        input.equityAnnual,
        sanitizePlainTextField(input.currency, 8),
        input.minCgpa,
        input.maxActiveBacklogs,
        JSON.stringify(input.allowedBranches.map((b) => sanitizePlainTextField(b, 20).toUpperCase())),
        input.minTenthPct,
        input.minTwelfthPct,
        input.allowAlreadyPlacedUpgrade ? 1 : 0,
        input.intakeCapacity,
        input.driveDate,
        input.registrationDeadline,
        sanitizePlainTextField(input.venue, 140),
        ts,
        ts,
      ]
    );

    this.logCompliance(cycle.id, principal.userId, 'campaign_created', id, `Created ${input.companyName} (${tier})`);
    const created = this.db.get<PlacementCampaignRow>(`SELECT * FROM placement_v2_campaigns WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Campaign not found');
    return created;
  }

  addCampaignRound(
    principal: AuthPrincipal,
    campaignId: string,
    input: {
      roundOrder: number;
      roundName: string;
      roundType: PlacementRoundType;
      durationMinutes: number;
      cutoffScore: number;
      eliminationRateEst: number;
    }
  ): PlacementRoundRow {
    const campaign = this.requireCampaign(principal, campaignId);
    const id = generateSortableId('stg');
    const ts = nowIso();
    this.db.run(
      `INSERT INTO placement_v2_rounds (
        id, campaign_id, round_order, round_name, round_type, duration_minutes, cutoff_score, elimination_rate_est, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        id,
        campaign.id,
        input.roundOrder,
        sanitizePlainTextField(input.roundName, 100),
        input.roundType,
        input.durationMinutes,
        input.cutoffScore,
        input.eliminationRateEst,
        ts,
      ]
    );
    const created = this.db.get<PlacementRoundRow>(`SELECT * FROM placement_v2_rounds WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Round not found');
    return created;
  }

  listCampaignRounds(principal: AuthPrincipal, campaignId: string): PlacementRoundRow[] {
    this.requireCampaign(principal, campaignId);
    return this.db.all<PlacementRoundRow>(
      `SELECT * FROM placement_v2_rounds WHERE campaign_id = ? ORDER BY round_order ASC`,
      [campaignId]
    );
  }

  createRoom(
    principal: AuthPrincipal,
    cycleId: string,
    input: {
      roomCode: string;
      building: string;
      capacity: number;
      panelLead: string;
      mode: 'in_person' | 'virtual' | 'hybrid';
      meetingUrl?: string;
    }
  ): PlacementRoomRow {
    const cycle = this.db.get<PlacementCycleRow>(
      `SELECT * FROM placement_v2_cycles WHERE id = ? AND owner_user_id = ?`,
      [cycleId, principal.userId]
    );
    if (!cycle) throw new NotFoundError(`Cycle '${cycleId}' not found`);
    const id = generateSortableId('sch');
    const ts = nowIso();
    this.db.run(
      `INSERT INTO placement_v2_rooms (
        id, cycle_id, room_code, building, capacity, panel_lead, mode, meeting_url, is_available, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        id,
        cycle.id,
        sanitizePlainTextField(input.roomCode, 40),
        sanitizePlainTextField(input.building, 80),
        input.capacity,
        sanitizePlainTextField(input.panelLead, 100),
        input.mode,
        input.meetingUrl ? sanitizePlainTextField(input.meetingUrl, 240) : null,
        ts,
      ]
    );
    const created = this.db.get<PlacementRoomRow>(`SELECT * FROM placement_v2_rooms WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Room not found');
    return created;
  }

  listRooms(principal: AuthPrincipal, cycleId: string): PlacementRoomRow[] {
    const cycle = this.db.get<PlacementCycleRow>(
      `SELECT * FROM placement_v2_cycles WHERE id = ? AND owner_user_id = ?`,
      [cycleId, principal.userId]
    );
    if (!cycle) throw new NotFoundError(`Cycle '${cycleId}' not found`);
    return this.db.all<PlacementRoomRow>(
      `SELECT * FROM placement_v2_rooms WHERE cycle_id = ? ORDER BY room_code ASC`,
      [cycleId]
    );
  }

  registerStudent(
    principal: AuthPrincipal,
    campaignId: string,
    input: {
      studentUserId?: string;
      studentName: string;
      rollNumber: string;
      branch: string;
      cgpa: number;
      activeBacklogs: number;
      tenthPct: number;
      twelfthPct: number;
      priorOffersCount: number;
      priorHighestCtc: number;
    }
  ): PlacementRegistrationRow {
    const campaign = this.requireCampaign(principal, campaignId);
    const cycle = this.db.get<PlacementCycleRow>(`SELECT * FROM placement_v2_cycles WHERE id = ?`, [campaign.cycle_id]);
    if (!cycle) throw new NotFoundError('Parent cycle not found');

    const evalResult = evaluateCampaignEligibility(input, campaign, cycle.max_offers_per_student);
    const id = generateSortableId('app');
    const ts = nowIso();
    const studentUid = input.studentUserId ?? principal.userId;

    this.db.run(
      `INSERT INTO placement_v2_registrations (
        id, campaign_id, student_user_id, student_name, roll_number, branch, cgpa, active_backlogs,
        tenth_pct, twelfth_pct, prior_offers_count, prior_highest_ctc, eligibility_passed,
        eligibility_reasons_json, current_round_order, stage, registered_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        id,
        campaign.id,
        studentUid,
        sanitizePlainTextField(input.studentName, 120),
        sanitizePlainTextField(input.rollNumber, 40),
        sanitizePlainTextField(input.branch, 20).toUpperCase(),
        input.cgpa,
        input.activeBacklogs,
        input.tenthPct,
        input.twelfthPct,
        input.priorOffersCount,
        input.priorHighestCtc,
        evalResult.passed ? 1 : 0,
        JSON.stringify(evalResult.reasons),
        evalResult.passed ? 'registered' : 'rejected',
        ts,
        ts,
      ]
    );

    const created = this.db.get<PlacementRegistrationRow>(
      `SELECT * FROM placement_v2_registrations WHERE id = ?`,
      [id]
    );
    if (!created) throw new NotFoundError('Registration not found');
    return created;
  }

  listRegistrations(principal: AuthPrincipal, campaignId: string): PlacementRegistrationRow[] {
    this.requireCampaign(principal, campaignId);
    return this.db.all<PlacementRegistrationRow>(
      `SELECT * FROM placement_v2_registrations WHERE campaign_id = ? ORDER BY cgpa DESC, registered_at ASC`,
      [campaignId]
    );
  }

  autoScheduleInterviewSlots(
    principal: AuthPrincipal,
    campaignId: string,
    input: { startIso: string; slotDurationMinutes: number; bufferMinutes: number }
  ): SlotAssignmentPlan[] {
    const campaign = this.requireCampaign(principal, campaignId);
    const registrations = this.listRegistrations(principal, campaignId);
    const rooms = this.listRooms(principal, campaign.cycle_id);
    const plans = computeConflictFreeInterviewSlots({
      registrations,
      rooms,
      startIso: input.startIso,
      slotDurationMinutes: input.slotDurationMinutes,
      bufferMinutes: input.bufferMinutes,
    });
    if (plans.length === 0) {
      throw new ValidationError('No available interview rooms or eligible students found to schedule');
    }

    const ts = nowIso();
    this.db.withTransaction((conn) => {
      for (const p of plans) {
        conn.run(
          `UPDATE placement_v2_registrations
           SET assigned_room_id = ?, slot_start_iso = ?, slot_end_iso = ?, stage = 'interviewing', updated_at = ?
           WHERE id = ? AND campaign_id = ?`,
          [p.roomId, p.slotStartIso, p.slotEndIso, ts, p.registrationId, campaign.id]
        );
      }
      conn.run(`UPDATE placement_v2_campaigns SET status = 'interviewing', updated_at = ? WHERE id = ?`, [
        ts,
        campaign.id,
      ]);
    });

    this.logCompliance(
      campaign.cycle_id,
      principal.userId,
      'slots_scheduled',
      campaign.id,
      `Scheduled ${plans.length} conflict-free interview slots`
    );
    return plans;
  }

  issueOffer(
    principal: AuthPrincipal,
    campaignId: string,
    input: { registrationId: string; offeredCtc: number; isPpo: boolean; decisionDeadline: string }
  ): PlacementOfferRow {
    const campaign = this.requireCampaign(principal, campaignId);
    const cycle = this.db.get<PlacementCycleRow>(`SELECT * FROM placement_v2_cycles WHERE id = ?`, [campaign.cycle_id]);
    if (!cycle) throw new NotFoundError('Cycle not found');
    const reg = this.db.get<PlacementRegistrationRow>(
      `SELECT * FROM placement_v2_registrations WHERE id = ? AND campaign_id = ?`,
      [input.registrationId, campaign.id]
    );
    if (!reg) throw new NotFoundError(`Registration '${input.registrationId}' not found`);

    const id = generateSortableId('evt');
    const ts = nowIso();
    const tier = classifyPlacementTier(
      input.offeredCtc,
      cycle.dream_tier_threshold,
      cycle.super_dream_threshold,
      input.isPpo
    );

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO placement_v2_offers (
          id, cycle_id, campaign_id, registration_id, student_user_id, company_name, role_title,
          tier, offered_ctc, is_ppo, offer_status, decision_deadline, issued_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'extended', ?, ?)`,
        [
          id,
          cycle.id,
          campaign.id,
          reg.id,
          reg.student_user_id,
          campaign.company_name,
          campaign.role_title,
          tier,
          input.offeredCtc,
          input.isPpo ? 1 : 0,
          input.decisionDeadline,
          ts,
        ]
      );
      conn.run(`UPDATE placement_v2_registrations SET stage = 'offered', updated_at = ? WHERE id = ?`, [ts, reg.id]);
    });

    this.logCompliance(
      cycle.id,
      principal.userId,
      'offer_issued',
      id,
      `Extended ${tier} offer (${input.offeredCtc}) to ${reg.student_name}`
    );
    const created = this.db.get<PlacementOfferRow>(`SELECT * FROM placement_v2_offers WHERE id = ?`, [id]);
    if (!created) throw new NotFoundError('Offer not found');
    return created;
  }

  respondToOffer(
    principal: AuthPrincipal,
    offerId: string,
    status: 'accepted' | 'declined' | 'revoked'
  ): PlacementOfferRow {
    const offer = this.db.get<PlacementOfferRow>(`SELECT * FROM placement_v2_offers WHERE id = ?`, [offerId]);
    if (!offer) throw new NotFoundError(`Offer '${offerId}' not found`);
    const cycle = this.db.get<PlacementCycleRow>(
      `SELECT * FROM placement_v2_cycles WHERE id = ? AND owner_user_id = ?`,
      [offer.cycle_id, principal.userId]
    );
    if (!cycle && offer.student_user_id !== principal.userId) {
      throw new NotFoundError(`Offer '${offerId}' not accessible`);
    }

    const ts = nowIso();
    this.db.run(`UPDATE placement_v2_offers SET offer_status = ?, responded_at = ? WHERE id = ?`, [status, ts, offerId]);
    const updated = this.db.get<PlacementOfferRow>(`SELECT * FROM placement_v2_offers WHERE id = ?`, [offerId]);
    if (!updated) throw new NotFoundError('Offer not found');
    return updated;
  }

  getCycleAnalytics(principal: AuthPrincipal, cycleId: string): CycleAnalyticsSummary {
    const cycle = this.db.get<PlacementCycleRow>(
      `SELECT * FROM placement_v2_cycles WHERE id = ? AND owner_user_id = ?`,
      [cycleId, principal.userId]
    );
    if (!cycle) throw new NotFoundError(`Cycle '${cycleId}' not found`);

    const campaigns = this.db.all<PlacementCampaignRow>(
      `SELECT * FROM placement_v2_campaigns WHERE cycle_id = ?`,
      [cycleId]
    );
    const registrations = this.db.all<PlacementRegistrationRow>(
      `SELECT r.* FROM placement_v2_registrations r
       JOIN placement_v2_campaigns c ON c.id = r.campaign_id
       WHERE c.cycle_id = ?`,
      [cycleId]
    );
    const offers = this.db.all<PlacementOfferRow>(`SELECT * FROM placement_v2_offers WHERE cycle_id = ?`, [cycleId]);

    return computeCycleAnalytics({ cycle, campaigns, registrations, offers });
  }

  exportCycleAnalytics(principal: AuthPrincipal, cycleId: string, format: 'json' | 'csv') {
    const summary = this.getCycleAnalytics(principal, cycleId);
    if (format === 'csv') {
      return {
        contentType: 'text/csv; charset=utf-8',
        filename: `placement-cycle-${cycleId}.csv`,
        body: serializeCycleSummaryToCsv(summary),
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      filename: `placement-cycle-${cycleId}.json`,
      body: JSON.stringify(summary, null, 2),
    };
  }

  private requireCampaign(principal: AuthPrincipal, campaignId: string): PlacementCampaignRow {
    const row = this.db.get<PlacementCampaignRow>(
      `SELECT * FROM placement_v2_campaigns WHERE id = ? AND owner_user_id = ?`,
      [campaignId, principal.userId]
    );
    if (!row) throw new NotFoundError(`Placement campaign '${campaignId}' not found`);
    return row;
  }

  private logCompliance(cycleId: string, actorUserId: string, actionType: string, subjectId: string, summary: string) {
    this.db.run(
      `INSERT INTO placement_v2_compliance_logs (
        id, cycle_id, actor_user_id, action_type, subject_id, summary, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, '{}', ?)`,
      [generateSortableId('aud'), cycleId, actorUserId, actionType, subjectId, summary, nowIso()]
    );
  }
}
