import type {
  CareerActivityRow,
  CareerCompetencyRow,
  CareerMilestoneRow,
  CareerTrackRow,
} from './career-progress.types.js';

export interface ReadinessEvaluation {
  readinessScore: number;
  competencyScore: number;
  milestoneScore: number;
  velocityScore: number;
  xpLevel: {
    level: number;
    totalXp: number;
    currentLevelXp: number;
    nextLevelXp: number;
    progressPct: number;
  };
  streakDays: number;
  streakMultiplier: number;
  gapPriorities: Array<{
    competencyKey: string;
    label: string;
    category: string;
    currentScore: number;
    targetScore: number;
    gapPoints: number;
    weightedImpact: number;
  }>;
  estimatedWeeksToTarget: number | null;
  recommendedActions: string[];
}

const DEFAULT_TARGET_BY_LEVEL: Record<string, Record<string, number>> = {
  junior: {
    technical_depth: 68,
    system_architecture: 50,
    execution_delivery: 70,
    leadership_influence: 40,
    communication: 68,
    domain_craft: 62,
  },
  mid: {
    technical_depth: 78,
    system_architecture: 68,
    execution_delivery: 80,
    leadership_influence: 58,
    communication: 75,
    domain_craft: 74,
  },
  senior: {
    technical_depth: 86,
    system_architecture: 84,
    execution_delivery: 86,
    leadership_influence: 76,
    communication: 84,
    domain_craft: 82,
  },
  staff: {
    technical_depth: 90,
    system_architecture: 92,
    execution_delivery: 88,
    leadership_influence: 88,
    communication: 90,
    domain_craft: 88,
  },
  principal: {
    technical_depth: 94,
    system_architecture: 96,
    execution_delivery: 90,
    leadership_influence: 94,
    communication: 94,
    domain_craft: 92,
  },
  director: {
    technical_depth: 78,
    system_architecture: 84,
    execution_delivery: 92,
    leadership_influence: 95,
    communication: 95,
    domain_craft: 86,
  },
  vp: {
    technical_depth: 72,
    system_architecture: 80,
    execution_delivery: 94,
    leadership_influence: 98,
    communication: 98,
    domain_craft: 90,
  },
};

const ACTIVITY_BASE_RATE: Record<string, number> = {
  mock_interview: 120,
  system_design_drill: 110,
  coding_practice: 90,
  portfolio_build: 100,
  mentorship_session: 85,
  application_batch: 70,
  certification_study: 80,
};

export class CareerProgressEngine {
  buildDefaultCompetencies(targetLevel: string): Array<{
    competencyKey: string;
    label: string;
    category: string;
    currentScore: number;
    targetScore: number;
    weight: number;
  }> {
    const targets = DEFAULT_TARGET_BY_LEVEL[targetLevel] ?? DEFAULT_TARGET_BY_LEVEL.senior!;
    return [
      {
        competencyKey: 'core_algorithms_lang',
        label: 'Core Language & Problem Solving',
        category: 'technical_depth',
        currentScore: 62,
        targetScore: targets.technical_depth ?? 85,
        weight: 1.4,
      },
      {
        competencyKey: 'distributed_architecture',
        label: 'System Design & Scalability',
        category: 'system_architecture',
        currentScore: 55,
        targetScore: targets.system_architecture ?? 84,
        weight: 1.5,
      },
      {
        competencyKey: 'delivery_reliability',
        label: 'Execution, Testing & Production Ops',
        category: 'execution_delivery',
        currentScore: 66,
        targetScore: targets.execution_delivery ?? 85,
        weight: 1.2,
      },
      {
        competencyKey: 'cross_team_influence',
        label: 'Technical Leadership & Mentoring',
        category: 'leadership_influence',
        currentScore: 48,
        targetScore: targets.leadership_influence ?? 76,
        weight: 1.3,
      },
      {
        competencyKey: 'executive_storytelling',
        label: 'Behavioral & Executive Communication',
        category: 'communication',
        currentScore: 60,
        targetScore: targets.communication ?? 84,
        weight: 1.1,
      },
      {
        competencyKey: 'product_domain_sense',
        label: 'Product & Domain Ownership',
        category: 'domain_craft',
        currentScore: 58,
        targetScore: targets.domain_craft ?? 82,
        weight: 1.0,
      },
    ];
  }

  computeActivityXp(activityType: string, minutesSpent: number, streakDays: number): {
    baseXp: number;
    multiplier: number;
    awardedXp: number;
  } {
    const hourly = ACTIVITY_BASE_RATE[activityType] ?? 80;
    const baseXp = Math.max(15, Math.round((hourly * minutesSpent) / 60));
    const multiplier = Number((1 + Math.min(0.5, Math.max(0, streakDays) * 0.02)).toFixed(2));
    const awardedXp = Math.round(baseXp * multiplier);
    return { baseXp, multiplier, awardedXp };
  }

  computeCurrentStreakDays(activities: readonly CareerActivityRow[], todayDateStr = new Date().toISOString().slice(0, 10)): number {
    if (activities.length === 0) return 0;
    const dateSet = new Set(activities.map((a) => a.activity_date));
    let cursor = new Date(`${todayDateStr}T00:00:00Z`);
    if (!dateSet.has(todayDateStr)) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      if (!dateSet.has(cursor.toISOString().slice(0, 10))) {
        return 0;
      }
    }
    let streak = 0;
    while (dateSet.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return streak;
  }

  evaluateReadiness(
    track: CareerTrackRow,
    competencies: readonly CareerCompetencyRow[],
    milestones: readonly CareerMilestoneRow[],
    activities: readonly CareerActivityRow[],
    now = new Date()
  ): ReadinessEvaluation {
    let compWeighted = 0;
    let compTotalW = 0;
    const gapPriorities: ReadinessEvaluation['gapPriorities'] = [];

    for (const c of competencies) {
      const ratio = c.target_score > 0 ? Math.min(1, c.current_score / c.target_score) : 1;
      compWeighted += ratio * 100 * c.weight;
      compTotalW += c.weight;
      const gap = Math.max(0, c.target_score - c.current_score);
      if (gap > 0) {
        gapPriorities.push({
          competencyKey: c.competency_key,
          label: c.label,
          category: c.category,
          currentScore: c.current_score,
          targetScore: c.target_score,
          gapPoints: gap,
          weightedImpact: Number((gap * c.weight).toFixed(1)),
        });
      }
    }
    gapPriorities.sort((a, b) => b.weightedImpact - a.weightedImpact);
    const competencyScore = compTotalW > 0 ? Number((compWeighted / compTotalW).toFixed(1)) : 50;

    const priorityW: Record<string, number> = { low: 1, medium: 1.5, high: 2.2, critical: 3 };
    let milWeighted = 0;
    let milTotalW = 0;
    for (const m of milestones) {
      const pw = priorityW[m.priority] ?? 1.5;
      milWeighted += m.progress_pct * pw;
      milTotalW += pw;
    }
    const milestoneScore = milTotalW > 0 ? Number((milWeighted / milTotalW).toFixed(1)) : 0;

    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400_000).toISOString().slice(0, 10);
    let weeklyMinutes = 0;
    let totalXp = 0;
    for (const a of activities) {
      totalXp += a.awarded_xp;
      if (a.activity_date >= sevenDaysAgo) {
        weeklyMinutes += a.minutes_spent;
      }
    }
    const budgetMins = Math.max(60, track.weekly_hours_budget * 60);
    const velocityScore = Number(Math.min(100, (weeklyMinutes / budgetMins) * 100).toFixed(1));

    const readinessScore = Number(
      (competencyScore * 0.5 + milestoneScore * 0.3 + velocityScore * 0.2).toFixed(1)
    );

    const todayStr = now.toISOString().slice(0, 10);
    const streakDays = this.computeCurrentStreakDays(activities, todayStr);
    const streakMultiplier = Number((1 + Math.min(0.5, streakDays * 0.02)).toFixed(2));

    const level = Math.floor(Math.sqrt(totalXp / 120)) + 1;
    const floorXp = 120 * (level - 1) * (level - 1);
    const ceilXp = 120 * level * level;
    const progressPct = Math.min(100, Math.round(((totalXp - floorXp) / Math.max(1, ceilXp - floorXp)) * 100));

    let remainingHours = 0;
    for (const m of milestones) {
      if (m.status !== 'completed') {
        remainingHours += m.estimated_hours * ((100 - m.progress_pct) / 100);
      }
    }
    const effectiveWeeklyHours = Math.max(1, weeklyMinutes / 60 || track.weekly_hours_budget * 0.5);
    const estimatedWeeksToTarget =
      readinessScore >= 90 ? 0 : Math.max(1, Math.ceil(remainingHours / effectiveWeeklyHours));

    const recommendedActions: string[] = [];
    const topGap = gapPriorities[0];
    if (topGap) {
      recommendedActions.push(
        `Close ${topGap.gapPoints}-pt gap in '${topGap.label}' (highest weighted readiness lift).`
      );
    }
    const blocked = milestones.filter((m) => m.status === 'blocked');
    if (blocked.length > 0 && blocked[0]) {
      recommendedActions.push(`Unblock milestone '${blocked[0].title}' to restore critical-path momentum.`);
    }
    if (velocityScore < 60) {
      recommendedActions.push(
        `Weekly logged effort is ${Math.round(weeklyMinutes / 60)}h of ${track.weekly_hours_budget}h goal; schedule two 45m focus blocks.`
      );
    }
    if (recommendedActions.length === 0) {
      recommendedActions.push('On track — convert recent skill gains into live mock interviews and applications.');
    }

    return {
      readinessScore,
      competencyScore,
      milestoneScore,
      velocityScore,
      xpLevel: {
        level,
        totalXp,
        currentLevelXp: totalXp - floorXp,
        nextLevelXp: ceilXp - floorXp,
        progressPct,
      },
      streakDays,
      streakMultiplier,
      gapPriorities,
      estimatedWeeksToTarget,
      recommendedActions,
    };
  }
}
