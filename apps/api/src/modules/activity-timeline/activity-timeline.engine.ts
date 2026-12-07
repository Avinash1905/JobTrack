import type {
  ActivityAnnotationRow,
  ActivityCategory,
  ActivityDailyRollupRow,
  ActivityHeatmapCell,
  ActivityTimelineEventDto,
  ActivityTimelineEventRow,
  ActivityVelocitySummary,
} from './activity-timeline.types.js';

const DEFAULT_IMPACT_BY_CATEGORY: Record<ActivityCategory, { impact: number; xp: number }> = {
  application: { impact: 65, xp: 40 },
  interview: { impact: 82, xp: 65 },
  resume: { impact: 55, xp: 30 },
  skill_prep: { impact: 70, xp: 50 },
  outreach: { impact: 62, xp: 35 },
  search: { impact: 25, xp: 10 },
  offer: { impact: 98, xp: 180 },
  system: { impact: 20, xp: 10 },
};

export function resolveDefaultScores(category: ActivityCategory): { impact: number; xp: number } {
  return DEFAULT_IMPACT_BY_CATEGORY[category];
}

export function safeParseMetadata(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function mapActivityRow(
  row: ActivityTimelineEventRow,
  annotations: readonly ActivityAnnotationRow[] = []
): ActivityTimelineEventDto {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category,
    actionCode: row.action_code,
    title: row.title,
    description: row.description,
    entityType: row.entity_type,
    entityId: row.entity_id,
    entityLabel: row.entity_label,
    impactScore: row.impact_score,
    xpAwarded: row.xp_awarded,
    durationMinutes: row.duration_minutes,
    visibility: row.visibility,
    isMilestone: row.is_milestone === 1,
    isPinned: row.is_pinned === 1,
    correlationId: row.correlation_id,
    metadata: safeParseMetadata(row.metadata_json),
    occurredAt: row.occurred_at,
    occurredDate: row.occurred_date,
    annotations: [...annotations],
  };
}

export function computeIntensityLevel(events: number, xp: number): 0 | 1 | 2 | 3 | 4 {
  if (events <= 0 && xp <= 0) return 0;
  if (events >= 6 || xp >= 180) return 4;
  if (events >= 4 || xp >= 110) return 3;
  if (events >= 2 || xp >= 50) return 2;
  return 1;
}

export function computeStreaksFromDates(
  activeDates: readonly string[],
  nowIsoStr: string
): { currentStreakDays: number; longestStreakDays: number; activeDaysLast30: number } {
  const uniqueDates = new Set(activeDates);
  const todayStr = nowIsoStr.slice(0, 10);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  if (!Number.isFinite(todayMs)) {
    return { currentStreakDays: 0, longestStreakDays: 0, activeDaysLast30: 0 };
  }

  let currentStreakDays = 0;
  for (let i = 0; i < 365; i += 1) {
    const day = new Date(todayMs - i * 86_400_000).toISOString().slice(0, 10);
    if (uniqueDates.has(day)) {
      currentStreakDays += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }

  const sortedAsc = [...uniqueDates].sort();
  let longestStreakDays = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const d of sortedAsc) {
    const ms = Date.parse(`${d}T00:00:00Z`);
    if (!Number.isFinite(ms)) continue;
    if (prevMs !== null && Math.round((ms - prevMs) / 86_400_000) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreakDays) longestStreakDays = run;
    prevMs = ms;
  }

  let activeDaysLast30 = 0;
  for (let i = 0; i < 30; i += 1) {
    const day = new Date(todayMs - i * 86_400_000).toISOString().slice(0, 10);
    if (uniqueDates.has(day)) activeDaysLast30 += 1;
  }

  return { currentStreakDays, longestStreakDays, activeDaysLast30 };
}

export function buildActivityVelocitySummary(
  events: readonly ActivityTimelineEventRow[],
  rollups: readonly ActivityDailyRollupRow[],
  weeklyTargetXp: number,
  weeklyTargetMinutes: number,
  nowIsoStr: string
): ActivityVelocitySummary {
  const totalEvents = events.length;
  const totalXp = events.reduce((s, e) => s + e.xp_awarded, 0);
  const totalMinutes = events.reduce((s, e) => s + e.duration_minutes, 0);

  const catTotals = new Map<ActivityCategory, { events: number; xp: number; minutes: number }>();
  for (const ev of events) {
    const cur = catTotals.get(ev.category) ?? { events: 0, xp: 0, minutes: 0 };
    cur.events += 1;
    cur.xp += ev.xp_awarded;
    cur.minutes += ev.duration_minutes;
    catTotals.set(ev.category, cur);
  }

  const safeTotalEvents = Math.max(1, totalEvents);
  const categoryBreakdown = [...catTotals.entries()]
    .sort((a, b) => b[1].events - a[1].events)
    .map(([category, stats]) => ({
      category,
      events: stats.events,
      xp: stats.xp,
      minutes: stats.minutes,
      sharePct: Math.round((stats.events / safeTotalEvents) * 1000) / 10,
    }));

  const rollupMap = new Map<string, ActivityDailyRollupRow>();
  for (const r of rollups) {
    rollupMap.set(r.activity_date, r);
  }

  const todayMs = Date.parse(`${nowIsoStr.slice(0, 10)}T00:00:00Z`);
  const heatmapLast60Days: ActivityHeatmapCell[] = [];
  let last7Xp = 0;
  let last7Minutes = 0;
  let prev7Xp = 0;

  for (let offset = 59; offset >= 0; offset -= 1) {
    const day = new Date(todayMs - offset * 86_400_000).toISOString().slice(0, 10);
    const row = rollupMap.get(day);
    const dayEvents = row?.total_events ?? 0;
    const dayXp = row?.total_xp ?? 0;
    const dayMins = row?.total_minutes ?? 0;
    const intensity = computeIntensityLevel(dayEvents, dayXp);

    heatmapLast60Days.push({
      date: day,
      totalEvents: dayEvents,
      totalXp: dayXp,
      totalMinutes: dayMins,
      intensityLevel: intensity,
    });

    if (offset < 7) {
      last7Xp += dayXp;
      last7Minutes += dayMins;
    } else if (offset < 14) {
      prev7Xp += dayXp;
    }
  }

  const streaks = computeStreaksFromDates(
    rollups.filter((r) => r.total_events > 0).map((r) => r.activity_date),
    nowIsoStr
  );

  const weeklyXpProgressPct = Math.min(100, Math.round((last7Xp / Math.max(1, weeklyTargetXp)) * 100));
  const weeklyMinutesProgressPct = Math.min(
    100,
    Math.round((last7Minutes / Math.max(1, weeklyTargetMinutes)) * 100)
  );

  const momentumTrend: ActivityVelocitySummary['momentumTrend'] =
    last7Xp > prev7Xp * 1.15 ? 'accelerating' : last7Xp < prev7Xp * 0.8 ? 'cooling' : 'steady';

  const insights: string[] = [];
  if (streaks.currentStreakDays >= 5) {
    insights.push(`Strong consistency: ${streaks.currentStreakDays}-day active career search streak.`);
  } else if (streaks.currentStreakDays === 0) {
    insights.push('No activity logged today yet — log one application, outreach, or prep block to start a streak.');
  }
  if (momentumTrend === 'accelerating') {
    insights.push('Weekly XP velocity is trending upward (+15%+ vs prior 7 days).');
  } else if (momentumTrend === 'cooling') {
    insights.push('Weekly cadence dipped compared to the prior 7 days; schedule two 45-minute focus blocks.');
  }
  const outreachStats = catTotals.get('outreach');
  const appStats = catTotals.get('application');
  if ((appStats?.events ?? 0) >= 5 && (outreachStats?.events ?? 0) === 0) {
    insights.push('Zero outreach logged alongside applications — adding warm referrals improves callback odds.');
  }

  return {
    totalEvents,
    totalXp,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    currentStreakDays: streaks.currentStreakDays,
    longestStreakDays: streaks.longestStreakDays,
    activeDaysLast30: streaks.activeDaysLast30,
    weeklyXpProgressPct,
    weeklyMinutesProgressPct,
    momentumTrend,
    categoryBreakdown,
    heatmapLast60Days,
    insights,
  };
}

export interface EntityCorrelationChainReport {
  entityKey: string;
  entityLabel: string;
  eventCount: number;
  totalXp: number;
  totalMinutes: number;
  firstOccurredAt: string;
  lastOccurredAt: string;
  actionSequence: string[];
  stageProgressionScore: number;
}

export function buildEntityCorrelationChains(
  events: readonly ActivityTimelineEventRow[]
): EntityCorrelationChainReport[] {
  const grouped = new Map<string, ActivityTimelineEventRow[]>();
  for (const ev of events) {
    const key = ev.entity_id ?? ev.entity_label;
    if (!key) continue;
    const arr = grouped.get(key) ?? [];
    arr.push(ev);
    grouped.set(key, arr);
  }

  const chains: EntityCorrelationChainReport[] = [];
  for (const [entityKey, list] of grouped.entries()) {
    const ordered = [...list].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    if (!first || !last) continue;

    const actions = ordered.map((e) => e.action_code);
    const categories = new Set(ordered.map((e) => e.category));
    const stageProgressionScore = Math.min(
      100,
      categories.size * 22 + ordered.filter((e) => e.is_milestone === 1).length * 18
    );

    chains.push({
      entityKey,
      entityLabel: last.entity_label ?? entityKey,
      eventCount: ordered.length,
      totalXp: ordered.reduce((s, e) => s + e.xp_awarded, 0),
      totalMinutes: ordered.reduce((s, e) => s + e.duration_minutes, 0),
      firstOccurredAt: first.occurred_at,
      lastOccurredAt: last.occurred_at,
      actionSequence: actions,
      stageProgressionScore,
    });
  }

  return chains.sort((a, b) => b.stageProgressionScore - a.stageProgressionScore || b.eventCount - a.eventCount);
}

export interface WeeklyDigestPayload {
  windowStart: string;
  windowEnd: string;
  currentWeekEvents: number;
  previousWeekEvents: number;
  eventDeltaPct: number;
  currentWeekXp: number;
  previousWeekXp: number;
  xpDeltaPct: number;
  currentWeekHours: number;
  topMilestones: Array<{ id: string; title: string; entityLabel: string | null; occurredAt: string }>;
  anomalies: Array<{ code: string; severity: string; title: string; recommendation: string }>;
  markdownDigest: string;
}

export function buildWeeklyActivityDigest(
  events: readonly ActivityTimelineEventRow[],
  rollups: readonly ActivityDailyRollupRow[],
  nowIsoStr: string
): WeeklyDigestPayload {
  const nowMs = Date.parse(nowIsoStr);
  const weekMs = 7 * 86_400_000;
  const curStartMs = nowMs - weekMs;
  const prevStartMs = nowMs - 2 * weekMs;

  const curEvents = events.filter((e) => {
    const t = Date.parse(e.occurred_at);
    return Number.isFinite(t) && t >= curStartMs && t <= nowMs;
  });
  const prevEvents = events.filter((e) => {
    const t = Date.parse(e.occurred_at);
    return Number.isFinite(t) && t >= prevStartMs && t < curStartMs;
  });

  const curXp = curEvents.reduce((s, e) => s + e.xp_awarded, 0);
  const prevXp = prevEvents.reduce((s, e) => s + e.xp_awarded, 0);
  const curMins = curEvents.reduce((s, e) => s + e.duration_minutes, 0);

  const calcDelta = (cur: number, prev: number) =>
    prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur > 0 ? 100 : 0;

  const anomalies: WeeklyDigestPayload['anomalies'] = [];
  const activeDaysInWeek = new Set(curEvents.map((e) => e.occurred_date)).size;
  if (activeDaysInWeek <= 2) {
    anomalies.push({
      code: 'low_weekly_spread',
      severity: 'warning',
      title: `Activity concentrated in only ${activeDaysInWeek} day(s) this week`,
      recommendation: 'Aim for 4+ distributed sessions per week to keep recruiter follow-ups timely.',
    });
  }
  const appCount = curEvents.filter((e) => e.category === 'application').length;
  const outreachCount = curEvents.filter((e) => e.category === 'outreach').length;
  if (appCount >= 5 && outreachCount === 0) {
    anomalies.push({
      code: 'zero_outreach_pairing',
      severity: 'warning',
      title: 'Applications submitted without referral outreach',
      recommendation: 'Send at least 2 warm outreach notes for your top priority roles.',
    });
  }

  const topMilestones = curEvents
    .filter((e) => e.is_milestone === 1 || e.impact_score >= 80)
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      title: e.title,
      entityLabel: e.entity_label,
      occurredAt: e.occurred_at,
    }));

  const windowStart = new Date(curStartMs).toISOString().slice(0, 10);
  const windowEnd = nowIsoStr.slice(0, 10);
  const hours = Math.round((curMins / 60) * 10) / 10;

  const markdownDigest = [
    `# Weekly Career Activity Digest (${windowStart} to ${windowEnd})`,
    `- **Events Logged**: ${curEvents.length} (${calcDelta(curEvents.length, prevEvents.length)}% vs prior week)`,
    `- **XP Earned**: ${curXp} (${calcDelta(curXp, prevXp)}% vs prior week)`,
    `- **Focus Hours**: ${hours}h across ${activeDaysInWeek} active days (tracked rollups: ${rollups.length})`,
    '',
    '## Key Highlights',
    ...(topMilestones.length > 0
      ? topMilestones.map((m) => `- **${m.title}**${m.entityLabel ? ` (${m.entityLabel})` : ''}`)
      : ['- No high-impact milestones flagged this week.']),
  ].join('\n');

  return {
    windowStart,
    windowEnd,
    currentWeekEvents: curEvents.length,
    previousWeekEvents: prevEvents.length,
    eventDeltaPct: calcDelta(curEvents.length, prevEvents.length),
    currentWeekXp: curXp,
    previousWeekXp: prevXp,
    xpDeltaPct: calcDelta(curXp, prevXp),
    currentWeekHours: hours,
    topMilestones,
    anomalies,
    markdownDigest,
  };
}
