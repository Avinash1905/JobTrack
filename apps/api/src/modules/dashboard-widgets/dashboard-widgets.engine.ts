import type { WidgetRow, WidgetType } from './dashboard-widgets.types.js';

export interface GridPlacement {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WidgetTemplateSpec {
  widgetType: WidgetType;
  title: string;
  w: number;
  h: number;
}

const TEMPLATE_PRESETS: Record<string, readonly WidgetTemplateSpec[]> = {
  active_job_seeker: [
    { widgetType: 'pipeline_funnel', title: 'Application Stage Funnel', w: 6, h: 3 },
    { widgetType: 'action_inbox', title: 'Next Best Actions', w: 6, h: 3 },
    { widgetType: 'weekly_velocity_spark', title: 'Weekly Application Velocity', w: 4, h: 2 },
    { widgetType: 'career_readiness_gauge', title: 'Role Readiness Score', w: 4, h: 2 },
    { widgetType: 'streak_xp_ring', title: 'Prep Streak & XP Level', w: 4, h: 2 },
  ],
  interview_sprint_war_room: [
    { widgetType: 'upcoming_interviews', title: 'Upcoming Interview Loops', w: 6, h: 3 },
    { widgetType: 'action_inbox', title: 'Prep & Follow-up Checklist', w: 6, h: 3 },
    { widgetType: 'company_watchlist_pulse', title: 'Target Company Scorecards', w: 6, h: 2 },
    { widgetType: 'offer_comp_radar', title: 'Offer Comp Benchmarks', w: 6, h: 2 },
  ],
  passive_benchmark_cockpit: [
    { widgetType: 'offer_comp_radar', title: 'Market Compensation Benchmarks', w: 6, h: 3 },
    { widgetType: 'company_watchlist_pulse', title: 'Watchlist Employer Pulse', w: 6, h: 3 },
    { widgetType: 'goal_pacing_meter', title: 'Skill Maintenance Pacing', w: 6, h: 2 },
    { widgetType: 'recent_notes_feed', title: 'Saved Notes & Reflections', w: 6, h: 2 },
  ],
};

export class DashboardWidgetsEngine {
  getTemplateWidgets(templateKey: string): readonly WidgetTemplateSpec[] {
    return TEMPLATE_PRESETS[templateKey] ?? TEMPLATE_PRESETS.active_job_seeker!;
  }

  autoPackGrid<T extends GridPlacement>(items: readonly T[], columnsCount = 12): T[] {
    const cols = Math.max(2, columnsCount);
    const placed: T[] = [];
    const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);

    for (const item of sorted) {
      const w = Math.min(cols, Math.max(1, item.w));
      const h = Math.max(1, item.h);
      let y = 0;
      let chosenX = 0;
      let ok = false;

      while (!ok && y < 200) {
        for (let x = 0; x <= cols - w; x += 1) {
          const candidate: GridPlacement = { id: item.id, x, y, w, h };
          if (!placed.some((p) => this.overlaps(candidate, p))) {
            chosenX = x;
            ok = true;
            break;
          }
        }
        if (!ok) y += 1;
      }

      placed.push({ ...item, x: chosenX, y, w, h });
    }
    return placed;
  }

  resolveSingleInsert(
    existing: readonly WidgetRow[],
    desired: { x: number; y: number; w: number; h: number },
    columnsCount = 12
  ): { x: number; y: number; w: number; h: number } {
    const cols = Math.max(2, columnsCount);
    const w = Math.min(cols, Math.max(2, desired.w));
    const h = Math.max(1, desired.h);
    const clampedX = Math.min(Math.max(0, desired.x), cols - w);
    const probe: GridPlacement = { id: '__new__', x: clampedX, y: Math.max(0, desired.y), w, h };
    const existingPlacements: GridPlacement[] = existing.map((e) => ({
      id: e.id,
      x: e.grid_x,
      y: e.grid_y,
      w: e.grid_w,
      h: e.grid_h,
    }));

    if (!existingPlacements.some((p) => this.overlaps(probe, p))) {
      return { x: probe.x, y: probe.y, w, h };
    }

    let y = 0;
    while (y < 200) {
      for (let x = 0; x <= cols - w; x += 1) {
        const candidate: GridPlacement = { id: '__new__', x, y, w, h };
        if (!existingPlacements.some((p) => this.overlaps(candidate, p))) {
          return { x, y, w, h };
        }
      }
      y += 1;
    }
    return { x: 0, y: existingPlacements.length * 3, w, h };
  }

  computeActionUrgency(category: string, dueAt: string | null, nowMs = Date.now()): number {
    const baseMap: Record<string, number> = {
      offer_deadline: 85,
      interview_prep: 75,
      follow_up: 60,
      skill_gap: 45,
      profile_hygiene: 30,
    };
    let score = baseMap[category] ?? 50;
    if (dueAt) {
      const hours = (new Date(dueAt).getTime() - nowMs) / 3600_000;
      if (hours <= 24) score += 20;
      else if (hours <= 72) score += 12;
      else if (hours <= 168) score += 5;
    }
    return Math.max(0, Math.min(100, score));
  }

  private overlaps(a: GridPlacement, b: GridPlacement): boolean {
    if (a.id === b.id) return false;
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  adaptToBreakpoint(widgets: readonly WidgetRow[], breakpoint: 'desktop_12' | 'tablet_6' | 'mobile_4') {
    const targetCols = breakpoint === 'desktop_12' ? 12 : breakpoint === 'tablet_6' ? 6 : 4;
    const mapped = widgets.map((w) => {
      const nextW =
        breakpoint === 'mobile_4'
          ? 4
          : breakpoint === 'tablet_6'
            ? Math.min(6, Math.max(3, Math.ceil(w.grid_w / 2)))
            : Math.min(12, Math.max(2, w.grid_w));
      return {
        id: w.id,
        widgetType: w.widget_type,
        title: w.title,
        x: Math.min(w.grid_x, Math.max(0, targetCols - nextW)),
        y: w.grid_y,
        w: nextW,
        h: w.grid_h,
      };
    });
    return {
      breakpoint,
      columnsCount: targetCols,
      placements: this.autoPackGrid(mapped, targetCols),
    };
  }

  recommendWidgets(input: {
    activeWidgetTypes: readonly WidgetType[];
    upcomingInterviewsCount: number;
    openActionsCount: number;
    totalXp: number;
  }) {
    const active = new Set(input.activeWidgetTypes);
    const recommendations: Array<{ widgetType: WidgetType; reason: string; priorityScore: number }> = [];

    if (input.upcomingInterviewsCount > 0 && !active.has('upcoming_interviews')) {
      recommendations.push({
        widgetType: 'upcoming_interviews',
        reason: `${input.upcomingInterviewsCount} upcoming interview round(s) scheduled.`,
        priorityScore: 95,
      });
    }
    if (input.openActionsCount > 0 && !active.has('action_inbox')) {
      recommendations.push({
        widgetType: 'action_inbox',
        reason: `${input.openActionsCount} open high-urgency action item(s) waiting.`,
        priorityScore: 90,
      });
    }
    if (input.totalXp > 0 && !active.has('streak_xp_ring')) {
      recommendations.push({
        widgetType: 'streak_xp_ring',
        reason: 'Track your active preparation streak and XP multiplier.',
        priorityScore: 76,
      });
    }
    if (!active.has('company_watchlist_pulse')) {
      recommendations.push({
        widgetType: 'company_watchlist_pulse',
        reason: 'Monitor Bayesian employer scorecards for target companies.',
        priorityScore: 70,
      });
    }
    if (!active.has('offer_comp_radar')) {
      recommendations.push({
        widgetType: 'offer_comp_radar',
        reason: 'Benchmark active offer compensation bands against market medians.',
        priorityScore: 68,
      });
    }
    return recommendations.sort((a, b) => b.priorityScore - a.priorityScore);
  }
}
