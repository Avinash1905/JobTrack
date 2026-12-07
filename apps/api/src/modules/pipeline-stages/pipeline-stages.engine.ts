import type {
  ApplicationBoardRow,
  PipelineStageConfigRow,
  PipelineStageKey,
  PipelineVelocityReport,
  StageHealthSnapshot,
  StageTransitionRow,
} from './pipeline-stages.types.js';

export const DEFAULT_STAGE_TEMPLATES: ReadonlyArray<{
  stageKey: PipelineStageKey;
  label: string;
  sortOrder: number;
  wipLimit: number | null;
  slaDays: number;
  colorHex: string;
  isTerminal: boolean;
  exitCriteria: readonly string[];
}> = [
  { stageKey: 'saved', label: 'Saved', sortOrder: 1, wipLimit: 40, slaDays: 5, colorHex: '#64748b', isTerminal: false, exitCriteria: ['Verify skill match >= 65%'] },
  { stageKey: 'applied', label: 'Applied', sortOrder: 2, wipLimit: 25, slaDays: 10, colorHex: '#2563eb', isTerminal: false, exitCriteria: ['Log outreach contact'] },
  { stageKey: 'recruiter_screen', label: 'Recruiter Screen', sortOrder: 3, wipLimit: 12, slaDays: 7, colorHex: '#7c3aed', isTerminal: false, exitCriteria: ['Align on comp range'] },
  { stageKey: 'technical_screen', label: 'Technical Screen', sortOrder: 4, wipLimit: 8, slaDays: 7, colorHex: '#0891b2', isTerminal: false, exitCriteria: ['Review core stack & coding drills'] },
  { stageKey: 'onsite_loop', label: 'Onsite Loop', sortOrder: 5, wipLimit: 5, slaDays: 10, colorHex: '#d97706', isTerminal: false, exitCriteria: ['Prepare STAR stories & system design'] },
  { stageKey: 'offer_received', label: 'Offer Received', sortOrder: 6, wipLimit: 4, slaDays: 7, colorHex: '#059669', isTerminal: false, exitCriteria: ['Run COLA & equity EV comparison'] },
  { stageKey: 'offer_accepted', label: 'Offer Accepted', sortOrder: 7, wipLimit: null, slaDays: 30, colorHex: '#10b981', isTerminal: true, exitCriteria: ['Confirm start date'] },
  { stageKey: 'rejected', label: 'Rejected', sortOrder: 8, wipLimit: null, slaDays: 30, colorHex: '#dc2626', isTerminal: true, exitCriteria: ['Record post-mortem'] },
  { stageKey: 'withdrawn', label: 'Withdrawn', sortOrder: 9, wipLimit: null, slaDays: 30, colorHex: '#9ca3af', isTerminal: true, exitCriteria: ['Document reason'] },
];

const ALLOWED_TRANSITIONS: Record<PipelineStageKey, readonly PipelineStageKey[]> = {
  saved: ['applied', 'recruiter_screen', 'rejected', 'withdrawn'],
  applied: ['recruiter_screen', 'technical_screen', 'rejected', 'withdrawn'],
  recruiter_screen: ['technical_screen', 'onsite_loop', 'rejected', 'withdrawn'],
  technical_screen: ['onsite_loop', 'offer_received', 'rejected', 'withdrawn'],
  onsite_loop: ['offer_received', 'rejected', 'withdrawn'],
  offer_received: ['offer_accepted', 'rejected', 'withdrawn'],
  offer_accepted: [],
  rejected: ['saved', 'applied'],
  withdrawn: ['saved'],
};

export function parseJsonList(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return [];
  }
}

export function normalizeStageKey(raw: string): PipelineStageKey {
  const lower = raw.trim().toLowerCase();
  const known: readonly PipelineStageKey[] = [
    'saved',
    'applied',
    'recruiter_screen',
    'technical_screen',
    'onsite_loop',
    'offer_received',
    'offer_accepted',
    'rejected',
    'withdrawn',
  ];
  const matched = known.find((k) => k === lower);
  if (matched) return matched;
  if (lower.includes('screen') && lower.includes('tech')) return 'technical_screen';
  if (lower.includes('screen')) return 'recruiter_screen';
  if (lower.includes('interview') || lower.includes('onsite')) return 'onsite_loop';
  if (lower.includes('offer') && lower.includes('accept')) return 'offer_accepted';
  if (lower.includes('offer')) return 'offer_received';
  if (lower.includes('reject')) return 'rejected';
  if (lower.includes('withdraw')) return 'withdrawn';
  if (lower.includes('appl')) return 'applied';
  return 'saved';
}

export function isTransitionPermitted(fromStage: string, toStage: PipelineStageKey): boolean {
  const fromNorm = normalizeStageKey(fromStage);
  if (fromNorm === toStage) return false;
  return ALLOWED_TRANSITIONS[fromNorm].includes(toStage);
}

export function computeDwellHours(enteredAtIso: string, referenceIso: string): number {
  const startMs = Date.parse(enteredAtIso);
  const endMs = Date.parse(referenceIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 0;
  return Math.max(0, Math.round(((endMs - startMs) / 3_600_000) * 10) / 10);
}

export function computeOfferValuation(input: {
  baseSalaryUsd: number;
  annualBonusUsd: number;
  equityAnnualUsd: number;
  signOnBonusUsd: number;
  colaIndex: number;
  growthProbability: number;
}): { effectiveTotalCompUsd: number; colaAdjustedCompUsd: number } {
  const weightedEquity = input.equityAnnualUsd * input.growthProbability;
  const effectiveTotalCompUsd = Math.round(
    input.baseSalaryUsd + input.annualBonusUsd + weightedEquity + input.signOnBonusUsd / 4
  );
  const colaAdjustedCompUsd = Math.round(
    effectiveTotalCompUsd / (input.colaIndex > 0 ? input.colaIndex : 1)
  );
  return { effectiveTotalCompUsd, colaAdjustedCompUsd };
}

export class PipelineStagesEngine {
  buildVelocityReport(params: {
    stages: readonly PipelineStageConfigRow[];
    applications: readonly ApplicationBoardRow[];
    transitions: readonly StageTransitionRow[];
    referenceIso: string;
  }): PipelineVelocityReport {
    const { stages, applications, transitions, referenceIso } = params;
    const activeApps = applications.filter((a) => a.archived_at === null);

    const stageBuckets = new Map<string, ApplicationBoardRow[]>();
    for (const app of activeApps) {
      const key = normalizeStageKey(app.stage_key);
      const list = stageBuckets.get(key) ?? [];
      list.push(app);
      stageBuckets.set(key, list);
    }

    const stageHealth: StageHealthSnapshot[] = [];
    let totalTerminal = 0;
    let totalActiveNonTerminal = 0;
    let totalSlaBreaches = 0;
    let bottleneckStage: string | null = null;
    let maxAvgDwell = -1;

    for (const cfg of stages) {
      const cards = stageBuckets.get(cfg.stage_key) ?? [];
      const cardCount = cards.length;
      const isTerminal = cfg.is_terminal === 1;
      if (isTerminal) {
        totalTerminal += cardCount;
      } else {
        totalActiveNonTerminal += cardCount;
      }

      let dwellSum = 0;
      let slaBreachedCards = 0;
      const slaHours = cfg.sla_days * 24;

      for (const card of cards) {
        const dwell = computeDwellHours(card.stage_entered_at, referenceIso);
        dwellSum += dwell;
        if (!isTerminal && dwell > slaHours) {
          slaBreachedCards += 1;
        }
      }

      totalSlaBreaches += slaBreachedCards;
      const avgDwellHours = cardCount > 0 ? Math.round((dwellSum / cardCount) * 10) / 10 : 0;
      if (!isTerminal && cardCount > 0 && avgDwellHours > maxAvgDwell) {
        maxAvgDwell = avgDwellHours;
        bottleneckStage = cfg.stage_key;
      }

      stageHealth.push({
        stageKey: cfg.stage_key,
        label: cfg.label,
        sortOrder: cfg.sort_order,
        wipLimit: cfg.wip_limit,
        slaDays: cfg.sla_days,
        colorHex: cfg.color_hex,
        isTerminal,
        cardCount,
        wipExceeded: cfg.wip_limit !== null && cardCount > cfg.wip_limit,
        slaBreachedCards,
        avgDwellHours,
      });
    }

    const totalApps = activeApps.length;
    const progressedBeyondApplied = activeApps.filter((a) => {
      const k = normalizeStageKey(a.stage_key);
      return (
        k === 'recruiter_screen' ||
        k === 'technical_screen' ||
        k === 'onsite_loop' ||
        k === 'offer_received' ||
        k === 'offer_accepted'
      );
    }).length;
    const offerCount = activeApps.filter((a) => {
      const k = normalizeStageKey(a.stage_key);
      return k === 'offer_received' || k === 'offer_accepted';
    }).length;

    const stageTransitionCounts = new Map<string, number>();
    for (const tr of transitions) {
      stageTransitionCounts.set(tr.to_stage, (stageTransitionCounts.get(tr.to_stage) ?? 0) + 1);
    }

    const funnelOrder: readonly PipelineStageKey[] = [
      'applied',
      'recruiter_screen',
      'technical_screen',
      'onsite_loop',
      'offer_received',
      'offer_accepted',
    ];
    const funnelConversions = funnelOrder.map((sk) => {
      const activeInOrPast = activeApps.filter((a) => {
        const norm = normalizeStageKey(a.stage_key);
        const idxNorm = funnelOrder.indexOf(norm);
        const idxTarget = funnelOrder.indexOf(sk);
        return idxNorm >= idxTarget && idxNorm !== -1;
      }).length;
      const count = Math.max(activeInOrPast, stageTransitionCounts.get(sk) ?? 0);
      return {
        stageKey: sk,
        count,
        pctOfTotal: totalApps > 0 ? Math.round((count / totalApps) * 1000) / 10 : 0,
      };
    });

    return {
      totalActiveApplications: totalActiveNonTerminal,
      totalTerminalApplications: totalTerminal,
      overallConversionRatePct:
        totalApps > 0 ? Math.round((progressedBeyondApplied / totalApps) * 1000) / 10 : 0,
      offerConversionRatePct:
        totalApps > 0 ? Math.round((offerCount / totalApps) * 1000) / 10 : 0,
      slaBreachCount: totalSlaBreaches,
      bottleneckStage,
      stageHealth,
      funnelConversions,
    };
  }

  forecastYield(
    applications: readonly ApplicationBoardRow[],
    referenceIso: string
  ): {
    expectedOffers: number;
    expectedWeightedSalaryUsd: number;
    staleCards: Array<{ applicationId: string; companyName: string; stageKey: string; dwellHours: number }>;
    byApplication: Array<{
      applicationId: string;
      companyName: string;
      jobTitle: string;
      stageKey: PipelineStageKey;
      probabilityToOffer: number;
      estimatedDaysRemaining: number;
    }>;
  } {
    const stageRates: Record<PipelineStageKey, number> = {
      saved: 0.55,
      applied: 0.24,
      recruiter_screen: 0.52,
      technical_screen: 0.45,
      onsite_loop: 0.38,
      offer_received: 0.85,
      offer_accepted: 1.0,
      rejected: 0,
      withdrawn: 0,
    };
    const stageDays: Record<PipelineStageKey, number> = {
      saved: 3,
      applied: 9,
      recruiter_screen: 5,
      technical_screen: 7,
      onsite_loop: 10,
      offer_received: 5,
      offer_accepted: 0,
      rejected: 0,
      withdrawn: 0,
    };
    const pathOrder: readonly PipelineStageKey[] = [
      'saved',
      'applied',
      'recruiter_screen',
      'technical_screen',
      'onsite_loop',
      'offer_received',
    ];

    let expectedOffers = 0;
    let expectedWeightedSalaryUsd = 0;
    const staleCards: Array<{ applicationId: string; companyName: string; stageKey: string; dwellHours: number }> = [];
    const byApplication: Array<{
      applicationId: string;
      companyName: string;
      jobTitle: string;
      stageKey: PipelineStageKey;
      probabilityToOffer: number;
      estimatedDaysRemaining: number;
    }> = [];

    for (const app of applications) {
      if (app.archived_at !== null) continue;
      const stage = normalizeStageKey(app.stage_key);
      const dwell = computeDwellHours(app.stage_entered_at, referenceIso);
      if (dwell > 168 && stage !== 'offer_accepted' && stage !== 'rejected' && stage !== 'withdrawn') {
        staleCards.push({
          applicationId: app.id,
          companyName: app.company_name,
          stageKey: stage,
          dwellHours: dwell,
        });
      }

      const startIdx = pathOrder.indexOf(stage);
      let prob = stage === 'offer_accepted' ? 1 : 0;
      let days = 0;
      if (startIdx !== -1) {
        prob = 1;
        for (let i = startIdx; i < pathOrder.length; i += 1) {
          const st = pathOrder[i];
          if (!st) continue;
          if (st !== 'offer_received') {
            prob *= stageRates[st];
          }
          days += stageDays[st];
        }
      }

      const roundedProb = Math.round(prob * 1000) / 1000;
      expectedOffers += roundedProb;
      expectedWeightedSalaryUsd += Math.round((app.offered_salary ?? app.expected_salary ?? 0) * roundedProb);
      byApplication.push({
        applicationId: app.id,
        companyName: app.company_name,
        jobTitle: app.job_title,
        stageKey: stage,
        probabilityToOffer: roundedProb,
        estimatedDaysRemaining: days,
      });
    }

    byApplication.sort((a, b) => b.probabilityToOffer - a.probabilityToOffer);
    return {
      expectedOffers: Math.round(expectedOffers * 100) / 100,
      expectedWeightedSalaryUsd,
      staleCards,
      byApplication,
    };
  }
}
