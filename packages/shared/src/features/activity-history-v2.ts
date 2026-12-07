import { z } from 'zod';

export const ACTIVITY_CATEGORIES = [
  'application',
  'interview',
  'resume',
  'skill_prep',
  'outreach',
  'search',
  'offer',
  'system',
] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const ACTIVITY_ENTITY_TYPES = [
  'job',
  'application',
  'interview',
  'resume',
  'skill',
  'company',
  'preset',
  'offer',
] as const;
export type ActivityEntityType = (typeof ACTIVITY_ENTITY_TYPES)[number];

export const ACTIVITY_VISIBILITIES = ['private', 'mentor_shared', 'team_shared'] as const;
export type ActivityVisibility = (typeof ACTIVITY_VISIBILITIES)[number];

export const CreateActivityEventSchema = z.object({
  category: z.enum(ACTIVITY_CATEGORIES),
  actionCode: z.string().trim().min(2).max(64),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).default(''),
  entityType: z.enum(ACTIVITY_ENTITY_TYPES).nullable().optional(),
  entityId: z.string().min(2).max(64).nullable().optional(),
  entityLabel: z.string().trim().max(140).nullable().optional(),
  impactScore: z.number().int().min(0).max(100).optional(),
  xpAwarded: z.number().int().min(0).max(500).optional(),
  durationMinutes: z.number().int().min(0).max(600).default(0),
  visibility: z.enum(ACTIVITY_VISIBILITIES).default('private'),
  isMilestone: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  correlationId: z.string().max(64).nullable().optional(),
  metadata: z.record(z.unknown()).default({}),
  occurredAt: z.string().optional(),
});
export type CreateActivityEventInput = z.infer<typeof CreateActivityEventSchema>;

export interface ActivityActionTaxonomyEntry {
  actionCode: string;
  category: ActivityCategory;
  label: string;
  defaultImpactScore: number;
  defaultXp: number;
  defaultDurationMins: number;
  milestoneEligible: boolean;
}

export const ACTIVITY_ACTION_TAXONOMY: readonly ActivityActionTaxonomyEntry[] = [
  {
    actionCode: 'application.submitted',
    category: 'application',
    label: 'Application Submitted',
    defaultImpactScore: 65,
    defaultXp: 40,
    defaultDurationMins: 30,
    milestoneEligible: false,
  },
  {
    actionCode: 'application.referral_secured',
    category: 'outreach',
    label: 'Employee Referral Secured',
    defaultImpactScore: 85,
    defaultXp: 65,
    defaultDurationMins: 20,
    milestoneEligible: true,
  },
  {
    actionCode: 'interview.phone_screen_completed',
    category: 'interview',
    label: 'Recruiter / Tech Screen Completed',
    defaultImpactScore: 78,
    defaultXp: 55,
    defaultDurationMins: 45,
    milestoneEligible: false,
  },
  {
    actionCode: 'interview.onsite_loop_completed',
    category: 'interview',
    label: 'Full Onsite / Virtual Loop Completed',
    defaultImpactScore: 95,
    defaultXp: 120,
    defaultDurationMins: 240,
    milestoneEligible: true,
  },
  {
    actionCode: 'resume.tailored_version',
    category: 'resume',
    label: 'Resume Tailored for Target Role',
    defaultImpactScore: 55,
    defaultXp: 30,
    defaultDurationMins: 35,
    milestoneEligible: false,
  },
  {
    actionCode: 'skill.mock_practice',
    category: 'skill_prep',
    label: 'Coding / System Design Mock Session',
    defaultImpactScore: 72,
    defaultXp: 50,
    defaultDurationMins: 60,
    milestoneEligible: false,
  },
  {
    actionCode: 'outreach.hiring_manager_note',
    category: 'outreach',
    label: 'Hiring Manager Cold Outreach Sent',
    defaultImpactScore: 60,
    defaultXp: 35,
    defaultDurationMins: 15,
    milestoneEligible: false,
  },
  {
    actionCode: 'offer.received',
    category: 'offer',
    label: 'Written Offer Received',
    defaultImpactScore: 100,
    defaultXp: 200,
    defaultDurationMins: 30,
    milestoneEligible: true,
  },
  {
    actionCode: 'offer.negotiated_comp',
    category: 'offer',
    label: 'Compensation Counter-Offer Submitted',
    defaultImpactScore: 92,
    defaultXp: 90,
    defaultDurationMins: 40,
    milestoneEligible: true,
  },
  {
    actionCode: 'search.preset_executed',
    category: 'search',
    label: 'Faceted Search Preset Executed',
    defaultImpactScore: 25,
    defaultXp: 10,
    defaultDurationMins: 10,
    milestoneEligible: false,
  },
];

export function resolveActivityDefaults(actionCode: string): ActivityActionTaxonomyEntry {
  const found = ACTIVITY_ACTION_TAXONOMY.find((item) => item.actionCode === actionCode);
  if (found) return found;
  return {
    actionCode,
    category: 'system',
    label: actionCode,
    defaultImpactScore: 20,
    defaultXp: 15,
    defaultDurationMins: 10,
    milestoneEligible: false,
  };
}

export function classifyHeatmapIntensity(eventCount: number, totalXp: number): 0 | 1 | 2 | 3 | 4 {
  if (eventCount <= 0 && totalXp <= 0) return 0;
  if (eventCount >= 6 || totalXp >= 180) return 4;
  if (eventCount >= 4 || totalXp >= 110) return 3;
  if (eventCount >= 2 || totalXp >= 50) return 2;
  return 1;
}

export function computeDateStreak(activeDatesDesc: readonly string[], referenceDateIso: string): {
  currentStreakDays: number;
  longestStreakDays: number;
  activeDaysLast30: number;
} {
  const dateSet = new Set(activeDatesDesc);
  const refDay = referenceDateIso.slice(0, 10);
  const refMs = Date.parse(`${refDay}T00:00:00Z`);
  if (!Number.isFinite(refMs)) {
    return { currentStreakDays: 0, longestStreakDays: 0, activeDaysLast30: 0 };
  }

  let currentStreakDays = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const dayStr = new Date(refMs - offset * 86_400_000).toISOString().slice(0, 10);
    if (dateSet.has(dayStr)) {
      currentStreakDays += 1;
    } else if (offset === 0) {
      // Allow yesterday to continue streak if today has no activity yet
      continue;
    } else {
      break;
    }
  }

  const sortedAsc = [...dateSet].sort();
  let longestStreakDays = 0;
  let running = 0;
  let prevMs: number | null = null;
  for (const d of sortedAsc) {
    const ms = Date.parse(`${d}T00:00:00Z`);
    if (!Number.isFinite(ms)) continue;
    if (prevMs !== null && Math.round((ms - prevMs) / 86_400_000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreakDays) longestStreakDays = running;
    prevMs = ms;
  }

  let activeDaysLast30 = 0;
  for (let offset = 0; offset < 30; offset += 1) {
    const dayStr = new Date(refMs - offset * 86_400_000).toISOString().slice(0, 10);
    if (dateSet.has(dayStr)) activeDaysLast30 += 1;
  }

  return { currentStreakDays, longestStreakDays, activeDaysLast30 };
}

export function groupEventsByDay<T extends { occurredDate: string }>(
  events: readonly T[]
): Array<{ date: string; items: T[] }> {
  const buckets = new Map<string, T[]>();
  for (const ev of events) {
    const list = buckets.get(ev.occurredDate) ?? [];
    list.push(ev);
    buckets.set(ev.occurredDate, list);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({ date, items }));
}

export interface WorkflowChainDefinition {
  chainKey: string;
  label: string;
  expectedSteps: readonly string[];
  bonusXp: number;
}

export const ACTIVITY_WORKFLOW_CHAINS: readonly WorkflowChainDefinition[] = [
  {
    chainKey: 'referral_application_loop',
    label: 'High-Conviction Referral Application',
    expectedSteps: ['resume.tailored_version', 'application.referral_secured', 'application.submitted'],
    bonusXp: 75,
  },
  {
    chainKey: 'full_interview_cycle',
    label: 'End-to-End Interview Progression',
    expectedSteps: [
      'application.submitted',
      'interview.phone_screen_completed',
      'interview.onsite_loop_completed',
    ],
    bonusXp: 150,
  },
  {
    chainKey: 'offer_conversion_cycle',
    label: 'Loop to Negotiated Offer',
    expectedSteps: ['interview.onsite_loop_completed', 'offer.received', 'offer.negotiated_comp'],
    bonusXp: 200,
  },
];

export interface CadenceAnomalyAlert {
  code: 'activity_drought' | 'overwork_spike' | 'outreach_deficit' | 'prep_imbalance';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  recommendation: string;
}

export function detectCadenceAnomalies(params: {
  dailyRollupsDesc: readonly { date: string; events: number; minutes: number }[];
  categoryCounts: Partial<Record<ActivityCategory, number>>;
  referenceDateIso: string;
}): CadenceAnomalyAlert[] {
  const alerts: CadenceAnomalyAlert[] = [];
  const refMs = Date.parse(`${params.referenceDateIso.slice(0, 10)}T00:00:00Z`);
  const dayMap = new Map(params.dailyRollupsDesc.map((d) => [d.date, d]));

  let inactiveStreak = 0;
  for (let i = 0; i < 14; i += 1) {
    const day = new Date(refMs - i * 86_400_000).toISOString().slice(0, 10);
    const entry = dayMap.get(day);
    if (!entry || entry.events === 0) {
      inactiveStreak += 1;
    } else {
      break;
    }
  }
  if (inactiveStreak >= 4) {
    alerts.push({
      code: 'activity_drought',
      severity: inactiveStreak >= 7 ? 'critical' : 'warning',
      title: `${inactiveStreak}-day career activity pause detected`,
      detail: 'Pipeline momentum decays rapidly when outbound applications and follow-ups stall for 4+ days.',
      recommendation: 'Log a 25-minute triage or outreach block today to restart cadence.',
    });
  }

  const burnoutDays = params.dailyRollupsDesc.filter((d) => d.minutes >= 360).length;
  if (burnoutDays >= 2) {
    alerts.push({
      code: 'overwork_spike',
      severity: 'info',
      title: `${burnoutDays} high-intensity days (6h+ logged)`,
      detail: 'Sustained 6+ hour job search sprints increase interview fatigue.',
      recommendation: 'Spread mock prep and applications across 90-minute daily blocks.',
    });
  }

  const apps = params.categoryCounts.application ?? 0;
  const outreach = params.categoryCounts.outreach ?? 0;
  if (apps >= 6 && outreach === 0) {
    alerts.push({
      code: 'outreach_deficit',
      severity: 'warning',
      title: 'Cold-apply skew without referral outreach',
      detail: `${apps} applications submitted with 0 warm outreach events recorded.`,
      recommendation: 'Pair every 2 applications with at least 1 alumni or hiring-manager note.',
    });
  }

  const interviews = params.categoryCounts.interview ?? 0;
  const prep = params.categoryCounts.skill_prep ?? 0;
  if (interviews >= 3 && prep === 0) {
    alerts.push({
      code: 'prep_imbalance',
      severity: 'warning',
      title: 'Active interview loops without logged mock prep',
      detail: `${interviews} interview rounds tracked without accompanying skill/system design practice.`,
      recommendation: 'Schedule a 45-minute mock session before your next technical round.',
    });
  }

  return alerts;
}

export function computeWorkflowCompletionChains(
  events: readonly { entityId: string | null; entityLabel: string | null; actionCode: string }[]
): Array<{
  entityKey: string;
  entityLabel: string;
  chainKey: string;
  chainLabel: string;
  completedSteps: string[];
  missingSteps: string[];
  completionPct: number;
}> {
  const byEntity = new Map<string, { label: string; actions: Set<string> }>();
  for (const ev of events) {
    const key = ev.entityId ?? ev.entityLabel;
    if (!key) continue;
    const entry = byEntity.get(key) ?? { label: ev.entityLabel ?? key, actions: new Set<string>() };
    entry.actions.add(ev.actionCode);
    byEntity.set(key, entry);
  }

  const results: Array<{
    entityKey: string;
    entityLabel: string;
    chainKey: string;
    chainLabel: string;
    completedSteps: string[];
    missingSteps: string[];
    completionPct: number;
  }> = [];

  for (const [entityKey, data] of byEntity.entries()) {
    for (const chain of ACTIVITY_WORKFLOW_CHAINS) {
      const completedSteps = chain.expectedSteps.filter((st) => data.actions.has(st));
      if (completedSteps.length === 0) continue;
      const missingSteps = chain.expectedSteps.filter((st) => !data.actions.has(st));
      results.push({
        entityKey,
        entityLabel: data.label,
        chainKey: chain.chainKey,
        chainLabel: chain.label,
        completedSteps,
        missingSteps,
        completionPct: Math.round((completedSteps.length / chain.expectedSteps.length) * 100),
      });
    }
  }

  return results.sort((a, b) => b.completionPct - a.completionPct);
}
