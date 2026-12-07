import { z } from 'zod';

export const WIDGET_TYPES_V2 = [
  'pipeline_funnel',
  'weekly_velocity_spark',
  'upcoming_interviews',
  'offer_comp_radar',
  'career_readiness_gauge',
  'company_watchlist_pulse',
  'action_inbox',
  'streak_xp_ring',
  'goal_pacing_meter',
  'recent_notes_feed',
] as const;
export type WidgetTypeV2 = (typeof WIDGET_TYPES_V2)[number];

export interface WidgetCatalogEntryV2 {
  widgetType: WidgetTypeV2;
  defaultTitle: string;
  description: string;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
  category: 'pipeline' | 'career' | 'actions' | 'analytics';
}

export const WIDGET_REGISTRY_CATALOG_V2: Record<WidgetTypeV2, WidgetCatalogEntryV2> = {
  pipeline_funnel: {
    widgetType: 'pipeline_funnel',
    defaultTitle: 'Application Stage Funnel',
    description: 'Live stage breakdown from applied to screen, onsite, and offer.',
    defaultW: 6,
    defaultH: 3,
    minW: 4,
    minH: 2,
    category: 'pipeline',
  },
  weekly_velocity_spark: {
    widgetType: 'weekly_velocity_spark',
    defaultTitle: 'Weekly Application Velocity',
    description: '8-week sparkline comparing outreach volume against target pacing.',
    defaultW: 4,
    defaultH: 2,
    minW: 3,
    minH: 2,
    category: 'analytics',
  },
  upcoming_interviews: {
    widgetType: 'upcoming_interviews',
    defaultTitle: 'Upcoming Interview Loops',
    description: 'Chronological interview countdowns with prep readiness indicators.',
    defaultW: 4,
    defaultH: 3,
    minW: 3,
    minH: 2,
    category: 'pipeline',
  },
  offer_comp_radar: {
    widgetType: 'offer_comp_radar',
    defaultTitle: 'Compensation & Offer Benchmarks',
    description: 'Compares active offer bands against target percentile.',
    defaultW: 4,
    defaultH: 2,
    minW: 3,
    minH: 2,
    category: 'analytics',
  },
  career_readiness_gauge: {
    widgetType: 'career_readiness_gauge',
    defaultTitle: 'Role Readiness Score',
    description: 'Weighted gauge across competencies, milestones, and prep hours.',
    defaultW: 4,
    defaultH: 2,
    minW: 3,
    minH: 2,
    category: 'career',
  },
  company_watchlist_pulse: {
    widgetType: 'company_watchlist_pulse',
    defaultTitle: 'Target Company Watchlist',
    description: 'Bayesian scores and sentiment shifts across bookmarked employers.',
    defaultW: 6,
    defaultH: 3,
    minW: 4,
    minH: 2,
    category: 'analytics',
  },
  action_inbox: {
    widgetType: 'action_inbox',
    defaultTitle: 'Next Best Actions',
    description: 'Urgency-ranked follow-ups, interview prep tasks, and deadlines.',
    defaultW: 6,
    defaultH: 3,
    minW: 4,
    minH: 2,
    category: 'actions',
  },
  streak_xp_ring: {
    widgetType: 'streak_xp_ring',
    defaultTitle: 'Prep Streak & XP Level',
    description: 'Daily preparation streak multiplier and current XP progress ring.',
    defaultW: 3,
    defaultH: 2,
    minW: 2,
    minH: 2,
    category: 'career',
  },
  goal_pacing_meter: {
    widgetType: 'goal_pacing_meter',
    defaultTitle: 'Weekly Goal Pacing',
    description: 'Tracks weekly applications, mocks, and outreach against targets.',
    defaultW: 3,
    defaultH: 2,
    minW: 2,
    minH: 2,
    category: 'career',
  },
  recent_notes_feed: {
    widgetType: 'recent_notes_feed',
    defaultTitle: 'Recent Interview & Mentor Notes',
    description: 'Latest structured reflections and action items.',
    defaultW: 4,
    defaultH: 2,
    minW: 3,
    minH: 2,
    category: 'actions',
  },
};

export interface GridWidgetPlacementV2 {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function widgetsCollideV2(a: GridWidgetPlacementV2, b: GridWidgetPlacementV2): boolean {
  if (a.id === b.id) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function autoPackWidgetsV2<T extends GridWidgetPlacementV2>(
  widgets: readonly T[],
  columnsCount = 12
): T[] {
  const cols = Math.max(2, columnsCount);
  const placed: T[] = [];
  const sorted = [...widgets].sort((a, b) => a.y - b.y || a.x - b.x);

  for (const widget of sorted) {
    const w = Math.min(cols, Math.max(1, widget.w));
    const h = Math.max(1, widget.h);
    let candidateY = 0;
    let placedX = 0;
    let found = false;

    while (!found && candidateY < 200) {
      for (let x = 0; x <= cols - w; x += 1) {
        const probe: GridWidgetPlacementV2 = { id: widget.id, x, y: candidateY, w, h };
        const hitsExisting = placed.some((p) => widgetsCollideV2(probe, p));
        if (!hitsExisting) {
          placedX = x;
          found = true;
          break;
        }
      }
      if (!found) {
        candidateY += 1;
      }
    }

    placed.push({
      ...widget,
      x: placedX,
      y: candidateY,
      w,
      h,
    });
  }

  return placed;
}

export function scoreActionUrgencyV2(input: {
  category: 'interview_prep' | 'follow_up' | 'offer_deadline' | 'skill_gap' | 'profile_hygiene';
  hoursUntilDue: number | null;
}): number {
  const baseByCat: Record<string, number> = {
    offer_deadline: 85,
    interview_prep: 75,
    follow_up: 60,
    skill_gap: 45,
    profile_hygiene: 30,
  };
  let score = baseByCat[input.category] ?? 50;
  if (input.hoursUntilDue !== null) {
    if (input.hoursUntilDue <= 24) score += 20;
    else if (input.hoursUntilDue <= 72) score += 12;
    else if (input.hoursUntilDue <= 168) score += 5;
  }
  return Math.max(0, Math.min(100, score));
}

export const CreateWorkspaceSchemaV2 = z.object({
  name: z.string().min(2).max(80),
  templateKey: z
    .enum(['active_job_seeker', 'interview_sprint_war_room', 'passive_benchmark_cockpit', 'custom'])
    .default('active_job_seeker'),
  columnsCount: z.union([z.literal(4), z.literal(6), z.literal(12)]).default(12),
  density: z.enum(['compact', 'comfortable', 'spacious']).default('comfortable'),
});
export type CreateWorkspaceInputV2 = z.infer<typeof CreateWorkspaceSchemaV2>;

export type ViewportBreakpointV2 = 'desktop_12' | 'tablet_6' | 'mobile_4';

export function adaptLayoutToBreakpointV2<T extends GridWidgetPlacementV2>(
  widgets: readonly T[],
  breakpoint: ViewportBreakpointV2
): T[] {
  const targetCols = breakpoint === 'desktop_12' ? 12 : breakpoint === 'tablet_6' ? 6 : 4;
  const scaled = widgets.map((w) => {
    const nextW =
      breakpoint === 'mobile_4'
        ? 4
        : breakpoint === 'tablet_6'
          ? Math.min(6, Math.max(3, Math.ceil(w.w / 2)))
          : Math.min(12, Math.max(2, w.w));
    return {
      ...w,
      x: Math.min(w.x, Math.max(0, targetCols - nextW)),
      w: nextW,
    };
  });
  return autoPackWidgetsV2(scaled, targetCols);
}

export interface WidgetRecommendationV2 {
  widgetType: WidgetTypeV2;
  reason: string;
  priorityScore: number;
}

export function recommendWidgetsForContextV2(context: {
  activeWidgets: readonly WidgetTypeV2[];
  upcomingInterviewCount: number;
  activeOfferCount: number;
  currentStreakDays: number;
}): WidgetRecommendationV2[] {
  const activeSet = new Set(context.activeWidgets);
  const recs: WidgetRecommendationV2[] = [];

  if (context.upcomingInterviewCount > 0 && !activeSet.has('upcoming_interviews')) {
    recs.push({
      widgetType: 'upcoming_interviews',
      reason: `You have ${context.upcomingInterviewCount} scheduled interview(s) approaching.`,
      priorityScore: 95,
    });
  }
  if (context.activeOfferCount > 0 && !activeSet.has('offer_comp_radar')) {
    recs.push({
      widgetType: 'offer_comp_radar',
      reason: `Compare ${context.activeOfferCount} active offer(s) against market percentiles.`,
      priorityScore: 90,
    });
  }
  if (context.currentStreakDays >= 3 && !activeSet.has('streak_xp_ring')) {
    recs.push({
      widgetType: 'streak_xp_ring',
      reason: `Surface your ${context.currentStreakDays}-day streak multiplier on the main cockpit.`,
      priorityScore: 78,
    });
  }
  if (!activeSet.has('company_watchlist_pulse')) {
    recs.push({
      widgetType: 'company_watchlist_pulse',
      reason: 'Track Bayesian review shifts for your bookmarked target companies.',
      priorityScore: 70,
    });
  }
  if (!activeSet.has('goal_pacing_meter')) {
    recs.push({
      widgetType: 'goal_pacing_meter',
      reason: 'Monitor weekly application and mock interview targets at a glance.',
      priorityScore: 65,
    });
  }

  return recs.sort((a, b) => b.priorityScore - a.priorityScore);
}

export function evaluateWidgetPerformanceV2(
  events: readonly { widgetType: WidgetTypeV2; eventType: string; renderMs: number }[]
): Array<{
  widgetType: WidgetTypeV2;
  impressions: number;
  clicks: number;
  ctrPct: number;
  avgRenderMs: number;
  slaHealthy: boolean;
}> {
  const buckets = new Map<
    WidgetTypeV2,
    { impressions: number; clicks: number; renderSum: number; count: number }
  >();
  for (const ev of events) {
    const cur = buckets.get(ev.widgetType) ?? { impressions: 0, clicks: 0, renderSum: 0, count: 0 };
    if (ev.eventType === 'impression') cur.impressions += 1;
    if (ev.eventType === 'click' || ev.eventType === 'expand') cur.clicks += 1;
    cur.renderSum += ev.renderMs;
    cur.count += 1;
    buckets.set(ev.widgetType, cur);
  }

  const out: Array<{
    widgetType: WidgetTypeV2;
    impressions: number;
    clicks: number;
    ctrPct: number;
    avgRenderMs: number;
    slaHealthy: boolean;
  }> = [];
  for (const [widgetType, stats] of buckets.entries()) {
    const avgRenderMs = stats.count > 0 ? Number((stats.renderSum / stats.count).toFixed(1)) : 0;
    const ctrPct =
      stats.impressions > 0 ? Number(((stats.clicks / stats.impressions) * 100).toFixed(1)) : 0;
    out.push({
      widgetType,
      impressions: stats.impressions,
      clicks: stats.clicks,
      ctrPct,
      avgRenderMs,
      slaHealthy: avgRenderMs <= 50,
    });
  }
  return out.sort((a, b) => b.ctrPct - a.ctrPct);
}
