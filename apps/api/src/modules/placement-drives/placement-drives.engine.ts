import type {
  CycleAnalyticsSummary,
  PlacementCampaignRow,
  PlacementCycleRow,
  PlacementOfferRow,
  PlacementRegistrationRow,
  PlacementRoomRow,
  PlacementTier,
  SlotAssignmentPlan,
} from './placement-drives.types.js';

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

export function classifyPlacementTier(
  ctcAnnual: number,
  dreamThreshold: number,
  superDreamThreshold: number,
  isInternshipPpo: boolean
): PlacementTier {
  if (isInternshipPpo) return 'internship_ppo';
  if (ctcAnnual >= superDreamThreshold) return 'super_dream';
  if (ctcAnnual >= dreamThreshold) return 'dream';
  return 'standard';
}

export function evaluateCampaignEligibility(
  candidate: {
    branch: string;
    cgpa: number;
    activeBacklogs: number;
    tenthPct: number;
    twelfthPct: number;
    priorOffersCount: number;
    priorHighestCtc: number;
  },
  campaign: PlacementCampaignRow,
  maxOffersPerStudent: number
): { passed: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const allowedBranches = parseStringArray(campaign.allowed_branches_json);

  if (candidate.cgpa < campaign.min_cgpa) {
    reasons.push(`CGPA ${candidate.cgpa.toFixed(2)} below cutoff ${campaign.min_cgpa.toFixed(2)}`);
  }
  if (candidate.activeBacklogs > campaign.max_active_backlogs) {
    reasons.push(`Backlogs (${candidate.activeBacklogs}) exceed max (${campaign.max_active_backlogs})`);
  }
  if (
    allowedBranches.length > 0 &&
    !allowedBranches.some((b) => b.toUpperCase() === candidate.branch.toUpperCase())
  ) {
    reasons.push(`Branch ${candidate.branch} not in [${allowedBranches.join(', ')}]`);
  }
  if (candidate.tenthPct < campaign.min_tenth_pct) {
    reasons.push(`10th % (${candidate.tenthPct}) below ${campaign.min_tenth_pct}%`);
  }
  if (candidate.twelfthPct < campaign.min_twelfth_pct) {
    reasons.push(`12th % (${candidate.twelfthPct}) below ${campaign.min_twelfth_pct}%`);
  }
  if (candidate.priorOffersCount >= maxOffersPerStudent) {
    reasons.push(`Offer cap (${maxOffersPerStudent}) reached`);
  } else if (candidate.priorOffersCount > 0) {
    if (!campaign.allow_already_placed_upgrade) {
      reasons.push('Drive restricted to unplaced candidates');
    } else if (campaign.ctc_annual < candidate.priorHighestCtc * 1.3) {
      reasons.push(`Upgrade rule requires >=1.3x prior CTC (${Math.round(candidate.priorHighestCtc * 1.3)})`);
    }
  }

  return { passed: reasons.length === 0, reasons };
}

export function computeConflictFreeInterviewSlots(params: {
  registrations: readonly PlacementRegistrationRow[];
  rooms: readonly PlacementRoomRow[];
  startIso: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
}): SlotAssignmentPlan[] {
  const { registrations, rooms, startIso, slotDurationMinutes, bufferMinutes } = params;
  const availableRooms = rooms.filter((r) => r.is_available === 1);
  if (availableRooms.length === 0) return [];

  const eligibleCandidates = [...registrations]
    .filter((r) => r.eligibility_passed === 1 && r.stage !== 'rejected' && r.stage !== 'withdrawn')
    .sort((a, b) => b.cgpa - a.cgpa || a.roll_number.localeCompare(b.roll_number));

  const baseMs = Date.parse(startIso);
  const anchorMs = Number.isNaN(baseMs) ? Date.now() : baseMs;
  const stepMs = (slotDurationMinutes + bufferMinutes) * 60_000;
  const durationMs = slotDurationMinutes * 60_000;

  const plans: SlotAssignmentPlan[] = [];
  for (let i = 0; i < eligibleCandidates.length; i += 1) {
    const candidate = eligibleCandidates[i]!;
    const roomIdx = i % availableRooms.length;
    const waveIdx = Math.floor(i / availableRooms.length);
    const room = availableRooms[roomIdx]!;
    const start = new Date(anchorMs + waveIdx * stepMs);
    const end = new Date(start.getTime() + durationMs);

    plans.push({
      registrationId: candidate.id,
      studentName: candidate.student_name,
      rollNumber: candidate.roll_number,
      roomId: room.id,
      roomCode: room.room_code,
      panelLead: room.panel_lead,
      slotStartIso: start.toISOString(),
      slotEndIso: end.toISOString(),
    });
  }
  return plans;
}

export function computeCycleAnalytics(params: {
  cycle: PlacementCycleRow;
  campaigns: readonly PlacementCampaignRow[];
  registrations: readonly PlacementRegistrationRow[];
  offers: readonly PlacementOfferRow[];
}): CycleAnalyticsSummary {
  const { cycle, campaigns, registrations, offers } = params;

  const tierBreakdown: Record<PlacementTier, number> = {
    standard: 0,
    dream: 0,
    super_dream: 0,
    internship_ppo: 0,
  };
  const validOffers = offers.filter((o) => o.offer_status !== 'revoked' && o.offer_status !== 'declined');
  const acceptedOffers = offers.filter((o) => o.offer_status === 'accepted');

  for (const o of validOffers) {
    tierBreakdown[o.tier] += 1;
  }

  const ctcs = validOffers.map((o) => o.offered_ctc).sort((a, b) => a - b);
  const pkgStats = computeCtcStats(ctcs);

  const branchMap = new Map<
    string,
    { students: Set<string>; offers: number; accepted: number; ctcSum: number; maxCtc: number }
  >();
  for (const reg of registrations) {
    const entry = branchMap.get(reg.branch) ?? {
      students: new Set<string>(),
      offers: 0,
      accepted: 0,
      ctcSum: 0,
      maxCtc: 0,
    };
    entry.students.add(reg.student_user_id);
    branchMap.set(reg.branch, entry);
  }
  for (const off of validOffers) {
    const reg = registrations.find((r) => r.id === off.registration_id);
    const branch = reg?.branch ?? 'OTHER';
    const entry = branchMap.get(branch) ?? {
      students: new Set<string>(),
      offers: 0,
      accepted: 0,
      ctcSum: 0,
      maxCtc: 0,
    };
    entry.offers += 1;
    if (off.offer_status === 'accepted') entry.accepted += 1;
    entry.ctcSum += off.offered_ctc;
    if (off.offered_ctc > entry.maxCtc) entry.maxCtc = off.offered_ctc;
    branchMap.set(branch, entry);
  }

  const branchSummary = [...branchMap.entries()]
    .map(([branch, b]) => ({
      branch,
      participatingStudents: b.students.size,
      totalOffers: b.offers,
      acceptedOffers: b.accepted,
      avgCtc: b.offers > 0 ? Math.round(b.ctcSum / b.offers) : 0,
      maxCtc: b.maxCtc,
    }))
    .sort((a, b) => b.totalOffers - a.totalOffers || b.avgCtc - a.avgCtc);

  return {
    cycle,
    totalCampaigns: campaigns.length,
    openCampaigns: campaigns.filter((c) => c.status === 'open' || c.status === 'interviewing').length,
    totalRegistrations: registrations.length,
    eligibleRegistrations: registrations.filter((r) => r.eligibility_passed === 1).length,
    totalOffers: validOffers.length,
    acceptedOffers: acceptedOffers.length,
    tierBreakdown,
    packageStats: pkgStats,
    branchSummary,
  };
}

function computeCtcStats(sorted: readonly number[]) {
  if (sorted.length === 0) {
    return { min: 0, median: 0, mean: 0, p90: 0, max: 0, giniCoefficient: 0 };
  }
  const n = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const mid = Math.floor(n / 2);
  const median =
    n % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  const p90Idx = Math.min(n - 1, Math.floor(0.9 * (n - 1)));

  let absDiff = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      absDiff += Math.abs((sorted[i] ?? 0) - (sorted[j] ?? 0));
    }
  }
  const gini = mean > 0 ? Number((absDiff / (2 * n * n * mean)).toFixed(4)) : 0;

  return {
    min: sorted[0] ?? 0,
    median: Math.round(median),
    mean: Math.round(mean),
    p90: sorted[p90Idx] ?? 0,
    max: sorted[n - 1] ?? 0,
    giniCoefficient: gini,
  };
}

export function serializeCycleSummaryToCsv(summary: CycleAnalyticsSummary): string {
  const lines = ['branch,participating_students,total_offers,accepted_offers,avg_ctc,max_ctc'];
  for (const row of summary.branchSummary) {
    lines.push(
      [row.branch, row.participatingStudents, row.totalOffers, row.acceptedOffers, row.avgCtc, row.maxCtc].join(',')
    );
  }
  return lines.join('\n');
}

export interface RoundYieldProjection {
  roundOrder: number;
  roundName: string;
  roundType: string;
  expectedEntering: number;
  expectedAdvancing: number;
  actualInStage: number;
  eliminationRatePct: number;
}

export function buildRoundEliminationFunnel(params: {
  eligibleCount: number;
  rounds: ReadonlyArray<{
    round_order: number;
    round_name: string;
    round_type: string;
    elimination_rate_est: number;
  }>;
  registrations: readonly PlacementRegistrationRow[];
}): RoundYieldProjection[] {
  const sortedRounds = [...params.rounds].sort((a, b) => a.round_order - b.round_order);
  const out: RoundYieldProjection[] = [];
  let remaining = params.eligibleCount;

  for (const round of sortedRounds) {
    const elimRate = Math.max(0, Math.min(0.95, round.elimination_rate_est));
    const advancing = Math.max(0, Math.round(remaining * (1 - elimRate)));
    const actualInStage = params.registrations.filter(
      (r) => r.eligibility_passed === 1 && r.current_round_order >= round.round_order
    ).length;

    out.push({
      roundOrder: round.round_order,
      roundName: round.round_name,
      roundType: round.round_type,
      expectedEntering: remaining,
      expectedAdvancing: advancing,
      actualInStage,
      eliminationRatePct: Number((elimRate * 100).toFixed(1)),
    });
    remaining = advancing;
  }

  return out;
}

export interface RoomSlotConflict {
  roomId: string;
  firstRegistrationId: string;
  secondRegistrationId: string;
  overlapWindow: string;
}

export function detectRoomScheduleConflicts(
  registrations: readonly PlacementRegistrationRow[]
): RoomSlotConflict[] {
  const byRoom = new Map<string, PlacementRegistrationRow[]>();
  for (const reg of registrations) {
    if (!reg.assigned_room_id || !reg.slot_start_iso || !reg.slot_end_iso) continue;
    const list = byRoom.get(reg.assigned_room_id) ?? [];
    list.push(reg);
    byRoom.set(reg.assigned_room_id, list);
  }

  const conflicts: RoomSlotConflict[] = [];
  for (const [roomId, list] of byRoom.entries()) {
    const sorted = [...list].sort((a, b) => (a.slot_start_iso ?? '').localeCompare(b.slot_start_iso ?? ''));
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const cur = sorted[i]!;
      const next = sorted[i + 1]!;
      const curEnd = Date.parse(cur.slot_end_iso ?? '');
      const nextStart = Date.parse(next.slot_start_iso ?? '');
      if (!Number.isNaN(curEnd) && !Number.isNaN(nextStart) && curEnd > nextStart) {
        conflicts.push({
          roomId,
          firstRegistrationId: cur.id,
          secondRegistrationId: next.id,
          overlapWindow: `${next.slot_start_iso} vs ${cur.slot_end_iso}`,
        });
      }
    }
  }
  return conflicts;
}

export function serializeCampaignRosterToCsv(
  companyName: string,
  registrations: readonly PlacementRegistrationRow[]
): string {
  const lines = [
    'company,roll_number,student_name,branch,cgpa,active_backlogs,eligible,stage,room_id,slot_start,slot_end,panel_score',
  ];
  for (const r of registrations) {
    lines.push(
      [
        `"${companyName.replace(/"/g, '""')}"`,
        r.roll_number,
        `"${r.student_name.replace(/"/g, '""')}"`,
        r.branch,
        r.cgpa,
        r.active_backlogs,
        r.eligibility_passed ? 'yes' : 'no',
        r.stage,
        r.assigned_room_id ?? '',
        r.slot_start_iso ?? '',
        r.slot_end_iso ?? '',
        r.panel_score ?? '',
      ].join(',')
    );
  }
  return lines.join('\n');
}
