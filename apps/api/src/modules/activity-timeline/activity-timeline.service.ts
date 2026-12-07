import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildActivityVelocitySummary,
  buildEntityCorrelationChains,
  buildWeeklyActivityDigest,
  computeIntensityLevel,
  mapActivityRow,
  resolveDefaultScores,
} from './activity-timeline.engine.js';
import type {
  ActivityAnnotationRow,
  ActivityDailyRollupRow,
  ActivityTimelineEventDto,
  ActivityTimelineEventRow,
  ActivityVelocitySummary,
  AnnotateEventBody,
  CreateActivityEventBody,
  UpdateActivityEventBody,
  UpdateCadenceTargetsBody,
} from './activity-timeline.types.js';

export class ActivityTimelineService {
  constructor(private readonly db: DatabaseConnection) {}

  private recomputeDailyRollup(userId: string, activityDate: string): void {
    const agg = this.db.get<{
      totalEvents: number;
      totalXp: number;
      totalMinutes: number;
      applicationsCount: number;
      interviewsCount: number;
      outreachCount: number;
      prepCount: number;
    }>(
      `SELECT
         COUNT(*) AS totalEvents,
         COALESCE(SUM(xp_awarded), 0) AS totalXp,
         COALESCE(SUM(duration_minutes), 0) AS totalMinutes,
         COALESCE(SUM(CASE WHEN category = 'application' THEN 1 ELSE 0 END), 0) AS applicationsCount,
         COALESCE(SUM(CASE WHEN category = 'interview' THEN 1 ELSE 0 END), 0) AS interviewsCount,
         COALESCE(SUM(CASE WHEN category = 'outreach' THEN 1 ELSE 0 END), 0) AS outreachCount,
         COALESCE(SUM(CASE WHEN category IN ('skill_prep', 'resume') THEN 1 ELSE 0 END), 0) AS prepCount
       FROM activity_timeline_events
       WHERE user_id = ? AND occurred_date = ?`,
      [userId, activityDate]
    );

    const totalEvents = agg?.totalEvents ?? 0;
    const totalXp = agg?.totalXp ?? 0;
    const totalMinutes = agg?.totalMinutes ?? 0;
    const intensity = computeIntensityLevel(totalEvents, totalXp);

    this.db.run(
      `INSERT INTO activity_daily_rollups (
        user_id, activity_date, total_events, total_xp, total_minutes,
        applications_count, interviews_count, outreach_count, prep_count,
        intensity_level, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, activity_date) DO UPDATE SET
        total_events = excluded.total_events,
        total_xp = excluded.total_xp,
        total_minutes = excluded.total_minutes,
        applications_count = excluded.applications_count,
        interviews_count = excluded.interviews_count,
        outreach_count = excluded.outreach_count,
        prep_count = excluded.prep_count,
        intensity_level = excluded.intensity_level,
        updated_at = excluded.updated_at`,
      [
        userId,
        activityDate,
        totalEvents,
        totalXp,
        totalMinutes,
        agg?.applicationsCount ?? 0,
        agg?.interviewsCount ?? 0,
        agg?.outreachCount ?? 0,
        agg?.prepCount ?? 0,
        intensity,
        nowIso(),
      ]
    );
  }

  private getOwnedEventRow(principal: AuthPrincipal, eventId: string): ActivityTimelineEventRow {
    const row = this.db.get<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events WHERE id = ? AND user_id = ?`,
      [eventId, principal.userId]
    );
    if (!row) throw new NotFoundError('ActivityTimelineEvent', eventId);
    return row;
  }

  private loadAnnotationsForEvents(eventIds: readonly string[]): Map<string, ActivityAnnotationRow[]> {
    const map = new Map<string, ActivityAnnotationRow[]>();
    if (eventIds.length === 0) return map;
    const placeholders = eventIds.map(() => '?').join(',');
    const rows = this.db.all<ActivityAnnotationRow>(
      `SELECT * FROM activity_bookmarks_annotations WHERE event_id IN (${placeholders}) ORDER BY created_at ASC`,
      eventIds
    );
    for (const row of rows) {
      const list = map.get(row.event_id) ?? [];
      list.push(row);
      map.set(row.event_id, list);
    }
    return map;
  }

  recordEvent(principal: AuthPrincipal, input: CreateActivityEventBody): ActivityTimelineEventDto {
    const id = generateSortableId('evt');
    const now = nowIso();
    const occurredAt = input.occurredAt ?? now;
    const occurredDate = occurredAt.slice(0, 10);
    const defaults = resolveDefaultScores(input.category);

    const impactScore = input.impactScore ?? defaults.impact;
    const xpAwarded = input.xpAwarded ?? defaults.xp;

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO activity_timeline_events (
          id, user_id, organization_id, category, action_code, title, description,
          entity_type, entity_id, entity_label, impact_score, xp_awarded,
          duration_minutes, visibility, is_milestone, is_pinned, correlation_id,
          metadata_json, occurred_at, occurred_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          principal.userId,
          principal.organizationId ?? null,
          input.category,
          sanitizePlainTextField(input.actionCode, 64),
          sanitizePlainTextField(input.title, 160),
          sanitizePlainTextField(input.description, 1500),
          input.entityType ?? null,
          input.entityId ?? null,
          input.entityLabel ? sanitizePlainTextField(input.entityLabel, 140) : null,
          impactScore,
          xpAwarded,
          input.durationMinutes,
          input.visibility,
          input.isMilestone ? 1 : 0,
          input.isPinned ? 1 : 0,
          input.correlationId ?? null,
          JSON.stringify(input.metadata),
          occurredAt,
          occurredDate,
          now,
        ]
      );
      this.recomputeDailyRollup(principal.userId, occurredDate);
    });

    const row = this.getOwnedEventRow(principal, id);
    return mapActivityRow(row, []);
  }

  listEvents(
    principal: AuthPrincipal,
    query: {
      page: number;
      pageSize: number;
      category?: string;
      entityType?: string;
      entityId?: string;
      milestonesOnly?: boolean;
      pinnedOnly?: boolean;
      fromDate?: string;
      toDate?: string;
      search?: string;
    }
  ): { items: ActivityTimelineEventDto[]; pagination: PaginationMeta } {
    const conditions: string[] = ['user_id = ?'];
    const params: SqlParam[] = [principal.userId];

    if (query.category) {
      conditions.push('category = ?');
      params.push(query.category);
    }
    if (query.entityType) {
      conditions.push('entity_type = ?');
      params.push(query.entityType);
    }
    if (query.entityId) {
      conditions.push('entity_id = ?');
      params.push(query.entityId);
    }
    if (query.milestonesOnly) {
      conditions.push('is_milestone = 1');
    }
    if (query.pinnedOnly) {
      conditions.push('is_pinned = 1');
    }
    if (query.fromDate) {
      conditions.push('occurred_date >= ?');
      params.push(query.fromDate.slice(0, 10));
    }
    if (query.toDate) {
      conditions.push('occurred_date <= ?');
      params.push(query.toDate.slice(0, 10));
    }
    if (query.search && query.search.trim().length > 0) {
      conditions.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(COALESCE(entity_label, \'\')) LIKE ?)');
      const term = `%${query.search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    }

    const whereSql = conditions.join(' AND ');
    const countRow = this.db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM activity_timeline_events WHERE ${whereSql}`,
      params
    );
    const pagination = buildPaginationMeta(query.page, query.pageSize, countRow?.total ?? 0);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events
       WHERE ${whereSql}
       ORDER BY occurred_at DESC, created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );

    const annotationsMap = this.loadAnnotationsForEvents(rows.map((r) => r.id));
    return {
      items: rows.map((row) => mapActivityRow(row, annotationsMap.get(row.id) ?? [])),
      pagination,
    };
  }

  getEvent(principal: AuthPrincipal, eventId: string): ActivityTimelineEventDto {
    const row = this.getOwnedEventRow(principal, eventId);
    const annotations = this.loadAnnotationsForEvents([eventId]).get(eventId) ?? [];
    return mapActivityRow(row, annotations);
  }

  updateEvent(
    principal: AuthPrincipal,
    eventId: string,
    patch: UpdateActivityEventBody
  ): ActivityTimelineEventDto {
    const existing = this.getOwnedEventRow(principal, eventId);
    this.db.run(
      `UPDATE activity_timeline_events
       SET title = ?, description = ?, visibility = ?, is_milestone = ?, is_pinned = ?
       WHERE id = ? AND user_id = ?`,
      [
        patch.title !== undefined ? sanitizePlainTextField(patch.title, 160) : existing.title,
        patch.description !== undefined
          ? sanitizePlainTextField(patch.description, 1500)
          : existing.description,
        patch.visibility ?? existing.visibility,
        patch.isMilestone !== undefined ? (patch.isMilestone ? 1 : 0) : existing.is_milestone,
        patch.isPinned !== undefined ? (patch.isPinned ? 1 : 0) : existing.is_pinned,
        eventId,
        principal.userId,
      ]
    );
    return this.getEvent(principal, eventId);
  }

  deleteEvent(principal: AuthPrincipal, eventId: string): { deleted: boolean; eventId: string } {
    const existing = this.getOwnedEventRow(principal, eventId);
    this.db.withTransaction((conn) => {
      conn.run(`DELETE FROM activity_timeline_events WHERE id = ? AND user_id = ?`, [
        eventId,
        principal.userId,
      ]);
      this.recomputeDailyRollup(principal.userId, existing.occurred_date);
    });
    return { deleted: true, eventId };
  }

  addAnnotation(
    principal: AuthPrincipal,
    eventId: string,
    body: AnnotateEventBody
  ): ActivityAnnotationRow {
    this.getOwnedEventRow(principal, eventId);
    const id = generateSortableId('nte');
    const now = nowIso();
    this.db.run(
      `INSERT INTO activity_bookmarks_annotations (id, event_id, user_id, note_text, sentiment, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, eventId, principal.userId, sanitizePlainTextField(body.noteText, 1000), body.sentiment, now, now]
    );
    const row = this.db.get<ActivityAnnotationRow>(
      `SELECT * FROM activity_bookmarks_annotations WHERE id = ?`,
      [id]
    );
    if (!row) throw new NotFoundError('ActivityAnnotation', id);
    return row;
  }

  getCadenceTargets(principal: AuthPrincipal): {
    dailyMinEvents: number;
    weeklyTargetXp: number;
    weeklyTargetMinutes: number;
    focusCategories: string[];
    digestEnabled: boolean;
  } {
    const row = this.db.get<{
      daily_min_events: number;
      weekly_target_xp: number;
      weekly_target_minutes: number;
      focus_categories_json: string;
      digest_enabled: number;
    }>(`SELECT * FROM activity_cadence_targets WHERE user_id = ?`, [principal.userId]);

    if (!row) {
      return {
        dailyMinEvents: 3,
        weeklyTargetXp: 350,
        weeklyTargetMinutes: 420,
        focusCategories: ['application', 'interview', 'skill_prep'],
        digestEnabled: true,
      };
    }

    let cats: string[] = ['application', 'interview', 'skill_prep'];
    try {
      const parsed: unknown = JSON.parse(row.focus_categories_json || '[]');
      if (Array.isArray(parsed)) {
        cats = parsed.filter((c): c is string => typeof c === 'string');
      }
    } catch {
      cats = ['application', 'interview', 'skill_prep'];
    }

    return {
      dailyMinEvents: row.daily_min_events,
      weeklyTargetXp: row.weekly_target_xp,
      weeklyTargetMinutes: row.weekly_target_minutes,
      focusCategories: cats,
      digestEnabled: row.digest_enabled === 1,
    };
  }

  updateCadenceTargets(principal: AuthPrincipal, body: UpdateCadenceTargetsBody) {
    const now = nowIso();
    this.db.run(
      `INSERT INTO activity_cadence_targets (
        user_id, daily_min_events, weekly_target_xp, weekly_target_minutes, focus_categories_json, digest_enabled, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        daily_min_events = excluded.daily_min_events,
        weekly_target_xp = excluded.weekly_target_xp,
        weekly_target_minutes = excluded.weekly_target_minutes,
        focus_categories_json = excluded.focus_categories_json,
        digest_enabled = excluded.digest_enabled,
        updated_at = excluded.updated_at`,
      [
        principal.userId,
        body.dailyMinEvents,
        body.weeklyTargetXp,
        body.weeklyTargetMinutes,
        JSON.stringify(body.focusCategories),
        body.digestEnabled ? 1 : 0,
        now,
      ]
    );
    return this.getCadenceTargets(principal);
  }

  getVelocitySummary(principal: AuthPrincipal): ActivityVelocitySummary {
    const events = this.db.all<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events WHERE user_id = ? ORDER BY occurred_at DESC LIMIT 1000`,
      [principal.userId]
    );
    const rollups = this.db.all<ActivityDailyRollupRow>(
      `SELECT * FROM activity_daily_rollups WHERE user_id = ? ORDER BY activity_date DESC LIMIT 180`,
      [principal.userId]
    );
    const targets = this.getCadenceTargets(principal);
    return buildActivityVelocitySummary(
      events,
      rollups,
      targets.weeklyTargetXp,
      targets.weeklyTargetMinutes,
      nowIso()
    );
  }

  getCorrelationChains(principal: AuthPrincipal) {
    const events = this.db.all<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events WHERE user_id = ? ORDER BY occurred_at DESC LIMIT 1000`,
      [principal.userId]
    );
    return buildEntityCorrelationChains(events);
  }

  getWeeklyDigest(principal: AuthPrincipal) {
    const events = this.db.all<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events WHERE user_id = ? ORDER BY occurred_at DESC LIMIT 1000`,
      [principal.userId]
    );
    const rollups = this.db.all<ActivityDailyRollupRow>(
      `SELECT * FROM activity_daily_rollups WHERE user_id = ? ORDER BY activity_date DESC LIMIT 60`,
      [principal.userId]
    );
    return buildWeeklyActivityDigest(events, rollups, nowIso());
  }

  bulkPinEvents(
    principal: AuthPrincipal,
    eventIds: readonly string[],
    isPinned: boolean
  ): { updatedCount: number } {
    let updatedCount = 0;
    this.db.withTransaction((conn) => {
      for (const id of eventIds) {
        const res = conn.run(
          `UPDATE activity_timeline_events SET is_pinned = ? WHERE id = ? AND user_id = ?`,
          [isPinned ? 1 : 0, id, principal.userId]
        );
        updatedCount += Number(res.changes);
      }
    });
    return { updatedCount };
  }

  getEntityTimeline(
    principal: AuthPrincipal,
    entityType: string,
    entityId: string
  ): {
    entityType: string;
    entityId: string;
    totalEvents: number;
    totalXp: number;
    totalMinutes: number;
    events: ActivityTimelineEventDto[];
  } {
    const rows = this.db.all<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events
       WHERE user_id = ? AND entity_type = ? AND entity_id = ?
       ORDER BY occurred_at ASC`,
      [principal.userId, entityType, entityId]
    );
    const annotationsMap = this.loadAnnotationsForEvents(rows.map((r) => r.id));
    const events = rows.map((row) => mapActivityRow(row, annotationsMap.get(row.id) ?? []));
    return {
      entityType,
      entityId,
      totalEvents: events.length,
      totalXp: events.reduce((s, e) => s + e.xpAwarded, 0),
      totalMinutes: events.reduce((s, e) => s + e.durationMinutes, 0),
      events,
    };
  }

  exportTimeline(
    principal: AuthPrincipal,
    format: 'json' | 'csv' | 'markdown'
  ): { mimeType: string; filename: string; content: string } {
    const rows = this.db.all<ActivityTimelineEventRow>(
      `SELECT * FROM activity_timeline_events WHERE user_id = ? ORDER BY occurred_at DESC LIMIT 1000`,
      [principal.userId]
    );
    const dateSlug = nowIso().slice(0, 10);

    if (format === 'json') {
      return {
        mimeType: 'application/json',
        filename: `activity-history-${dateSlug}.json`,
        content: JSON.stringify({ exportedAt: nowIso(), count: rows.length, events: rows }, null, 2),
      };
    }

    if (format === 'markdown') {
      const lines = [
        `# Career Activity Log (${dateSlug})`,
        '',
        ...rows.map(
          (r) =>
            `- **${r.occurred_date}** [${r.category}] ${r.title} (+${r.xp_awarded} XP, ${r.duration_minutes}m)${r.entity_label ? ` — _${r.entity_label}_` : ''}`
        ),
      ];
      return {
        mimeType: 'text/markdown',
        filename: `activity-history-${dateSlug}.md`,
        content: lines.join('\n'),
      };
    }

    const header = 'id,occurredAt,category,actionCode,title,entityLabel,impactScore,xpAwarded,durationMinutes,isMilestone';
    const csvLines = rows.map((r) =>
      [
        r.id,
        r.occurred_at,
        r.category,
        r.action_code,
        `"${r.title.replaceAll('"', '""')}"`,
        `"${(r.entity_label ?? '').replaceAll('"', '""')}"`,
        String(r.impact_score),
        String(r.xp_awarded),
        String(r.duration_minutes),
        String(r.is_milestone === 1),
      ].join(',')
    );
    return {
      mimeType: 'text/csv',
      filename: `activity-history-${dateSlug}.csv`,
      content: [header, ...csvLines].join('\n'),
    };
  }
}
