import {
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  addMinutesIso,
  InterviewSchedulerEngine,
  parseJsonStrings,
} from './interview-scheduler.engine.js';
import type {
  AvailabilityWindowRow,
  BlackoutBlockRow,
  CandidateSlotSuggestion,
  CreateAvailabilityBody,
  CreateBlackoutBody,
  CreateLoopBody,
  CreateSessionBody,
  DebriefLogRow,
  FindSlotsBody,
  InterviewLoopRow,
  LoopSessionRow,
  PrepTaskRow,
  UpdateSessionBody,
  UpsertDebriefBody,
} from './interview-scheduler.types.js';

export class InterviewSchedulerService {
  private readonly db: DatabaseConnection;
  private readonly engine = new InterviewSchedulerEngine();

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  listAvailability(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<AvailabilityWindowRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_availability_windows
       WHERE user_id = ?
       ORDER BY day_of_week ASC, start_minute_utc ASC;`,
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      dayOfWeek: r.day_of_week,
      startMinuteUtc: r.start_minute_utc,
      endMinuteUtc: r.end_minute_utc,
      timezone: r.timezone,
      bufferMinutes: r.buffer_minutes,
      maxDailySessions: r.max_daily_sessions,
      isActive: r.is_active === 1,
    }));
  }

  createAvailability(principal: AuthPrincipal, body: CreateAvailabilityBody): Record<string, unknown> {
    if (body.endMinuteUtc <= body.startMinuteUtc) {
      throw new ValidationError('endMinuteUtc must be strictly greater than startMinuteUtc');
    }

    const id = generateSortableId('sch');
    const now = nowIso();
    this.db.run(
      `INSERT INTO interview_availability_windows (
         id, user_id, day_of_week, start_minute_utc, end_minute_utc,
         timezone, buffer_minutes, max_daily_sessions, is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?);`,
      [
        id,
        principal.userId,
        body.dayOfWeek,
        body.startMinuteUtc,
        body.endMinuteUtc,
        sanitizePlainTextField(body.timezone, 60),
        body.bufferMinutes,
        body.maxDailySessions,
        now,
        now,
      ]
    );

    return {
      id,
      dayOfWeek: body.dayOfWeek,
      startMinuteUtc: body.startMinuteUtc,
      endMinuteUtc: body.endMinuteUtc,
      timezone: body.timezone,
      bufferMinutes: body.bufferMinutes,
      maxDailySessions: body.maxDailySessions,
      isActive: true,
    };
  }

  listBlackouts(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<BlackoutBlockRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_blackout_blocks WHERE user_id = ? ORDER BY start_iso ASC;`,
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      startIso: r.start_iso,
      endIso: r.end_iso,
      reason: r.reason,
    }));
  }

  createBlackout(principal: AuthPrincipal, body: CreateBlackoutBody): Record<string, unknown> {
    if (Date.parse(body.endIso) <= Date.parse(body.startIso)) {
      throw new ValidationError('endIso must be after startIso');
    }

    const id = generateSortableId('sch');
    const now = nowIso();
    this.db.run(
      `INSERT INTO interview_blackout_blocks (id, user_id, title, start_iso, end_iso, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.title, 120),
        body.startIso,
        body.endIso,
        sanitizePlainTextField(body.reason, 200),
        now,
      ]
    );

    return {
      id,
      title: body.title,
      startIso: body.startIso,
      endIso: body.endIso,
      reason: body.reason,
    };
  }

  listLoops(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const loops = this.db.all<InterviewLoopRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_loops WHERE user_id = ? ORDER BY updated_at DESC;`,
      [principal.userId]
    );
    const sessions = this.db.all<LoopSessionRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_loop_sessions WHERE user_id = ? ORDER BY start_iso ASC;`,
      [principal.userId]
    );

    return loops.map((loop) => ({
      id: loop.id,
      applicationId: loop.application_id,
      companyName: loop.company_name,
      roleTitle: loop.role_title,
      loopStage: loop.loop_stage,
      coordinatorName: loop.coordinator_name,
      coordinatorEmail: loop.coordinator_email,
      candidateTimezone: loop.candidate_timezone,
      status: loop.status,
      notes: loop.notes,
      sessions: sessions
        .filter((s) => s.loop_id === loop.id)
        .map((s) => this.mapSession(s)),
      createdAt: loop.created_at,
    }));
  }

  createLoop(principal: AuthPrincipal, body: CreateLoopBody): Record<string, unknown> {
    const id = generateSortableId('int');
    const now = nowIso();
    this.db.run(
      `INSERT INTO interview_loops (
         id, user_id, application_id, company_name, role_title, loop_stage,
         coordinator_name, coordinator_email, candidate_timezone, status, notes,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduling', ?, ?, ?);`,
      [
        id,
        principal.userId,
        body.applicationId ?? null,
        sanitizePlainTextField(body.companyName, 120),
        sanitizePlainTextField(body.roleTitle, 140),
        body.loopStage,
        body.coordinatorName ? sanitizePlainTextField(body.coordinatorName, 100) : null,
        body.coordinatorEmail ?? null,
        sanitizePlainTextField(body.candidateTimezone, 60),
        sanitizePlainTextField(body.notes, 2000),
        now,
        now,
      ]
    );

    return {
      id,
      applicationId: body.applicationId ?? null,
      companyName: body.companyName,
      roleTitle: body.roleTitle,
      loopStage: body.loopStage,
      status: 'scheduling',
      sessions: [],
      createdAt: now,
    };
  }

  createSession(principal: AuthPrincipal, body: CreateSessionBody): Record<string, unknown> {
    const loop = this.db.get<InterviewLoopRow>(
      `SELECT * FROM interview_loops WHERE id = ? AND user_id = ?;`,
      [body.loopId, principal.userId]
    );
    if (!loop) throw new NotFoundError('InterviewLoop', body.loopId);

    const endIso = addMinutesIso(body.startIso, body.durationMinutes);
    const existingSessions = this.db.all<LoopSessionRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_loop_sessions WHERE user_id = ?;`,
      [principal.userId]
    );
    const blackouts = this.db.all<BlackoutBlockRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_blackout_blocks WHERE user_id = ?;`,
      [principal.userId]
    );
    const windows = this.db.all<AvailabilityWindowRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_availability_windows WHERE user_id = ? AND is_active = 1;`,
      [principal.userId]
    );

    const firstWin = windows[0];
    const bufferMinutes = firstWin?.buffer_minutes ?? 15;
    const maxDaily = firstWin?.max_daily_sessions ?? 3;

    const conflict = this.engine.detectSessionConflicts({
      candidateStartIso: body.startIso,
      candidateEndIso: endIso,
      existingSessions,
      blackouts,
      bufferMinutes,
      maxDailySessions: maxDaily,
    });

    if (body.enforceConflictCheck && conflict.hasHardConflict) {
      throw new ValidationError(conflict.warnings.join('; '));
    }

    const sessionId = generateSortableId('int');
    const now = nowIso();
    const warningText = conflict.warnings.length > 0 ? conflict.warnings.join(' | ') : null;

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO interview_loop_sessions (
           id, loop_id, user_id, round_title, session_type, start_iso, end_iso,
           duration_minutes, meeting_url, panelists_json, status, conflict_warning,
           confidence_rating, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, NULL, ?, ?);`,
        [
          sessionId,
          body.loopId,
          principal.userId,
          sanitizePlainTextField(body.roundTitle, 140),
          body.sessionType,
          body.startIso,
          endIso,
          body.durationMinutes,
          body.meetingUrl ?? null,
          JSON.stringify(body.panelists),
          warningText,
          now,
          now,
        ]
      );

      if (body.autoGeneratePrep) {
        const tasks = this.engine.generatePrepTasksForSession(body.sessionType, body.startIso);
        for (const t of tasks) {
          conn.run(
            `INSERT INTO interview_prep_tasks (
               id, session_id, user_id, title, category, due_iso,
               estimated_minutes, is_completed, completed_at, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?);`,
            [
              generateSortableId('rem'),
              sessionId,
              principal.userId,
              t.title,
              t.category,
              t.dueIso,
              t.estimatedMinutes,
              now,
            ]
          );
        }
      }
    });

    const created = this.db.get<LoopSessionRow>(
      `SELECT * FROM interview_loop_sessions WHERE id = ? AND user_id = ?;`,
      [sessionId, principal.userId]
    );
    if (!created) throw new NotFoundError('InterviewLoopSession', sessionId);
    return this.mapSession(created);
  }

  updateSession(
    principal: AuthPrincipal,
    sessionId: string,
    patch: UpdateSessionBody
  ): Record<string, unknown> {
    const existing = this.db.get<LoopSessionRow>(
      `SELECT * FROM interview_loop_sessions WHERE id = ? AND user_id = ?;`,
      [sessionId, principal.userId]
    );
    if (!existing) throw new NotFoundError('InterviewLoopSession', sessionId);

    const nextStart = patch.startIso ?? existing.start_iso;
    const nextDuration = patch.durationMinutes ?? existing.duration_minutes;
    const nextEnd = addMinutesIso(nextStart, nextDuration);
    const now = nowIso();

    this.db.run(
      `UPDATE interview_loop_sessions
       SET status = ?, start_iso = ?, end_iso = ?, duration_minutes = ?,
           meeting_url = ?, confidence_rating = ?, updated_at = ?
       WHERE id = ? AND user_id = ?;`,
      [
        patch.status ?? existing.status,
        nextStart,
        nextEnd,
        nextDuration,
        patch.meetingUrl !== undefined ? patch.meetingUrl : existing.meeting_url,
        patch.confidenceRating !== undefined ? patch.confidenceRating : existing.confidence_rating,
        now,
        sessionId,
        principal.userId,
      ]
    );

    const updated = this.db.get<LoopSessionRow>(
      `SELECT * FROM interview_loop_sessions WHERE id = ? AND user_id = ?;`,
      [sessionId, principal.userId]
    );
    if (!updated) throw new NotFoundError('InterviewLoopSession', sessionId);
    return this.mapSession(updated);
  }

  findSlots(principal: AuthPrincipal, body: FindSlotsBody): CandidateSlotSuggestion[] {
    const windows = this.db.all<AvailabilityWindowRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_availability_windows WHERE user_id = ? AND is_active = 1;`,
      [principal.userId]
    );
    const sessions = this.db.all<LoopSessionRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_loop_sessions WHERE user_id = ?;`,
      [principal.userId]
    );
    const blackouts = this.db.all<BlackoutBlockRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_blackout_blocks WHERE user_id = ?;`,
      [principal.userId]
    );

    return this.engine.findOptimalSlots({
      rangeStartIso: body.rangeStartIso,
      rangeEndIso: body.rangeEndIso,
      durationMinutes: body.durationMinutes,
      stepMinutes: body.stepMinutes,
      maxResults: body.maxResults,
      windows,
      existingSessions: sessions,
      blackouts,
    });
  }

  listPrepTasks(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<PrepTaskRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_prep_tasks WHERE user_id = ? ORDER BY is_completed ASC, due_iso ASC;`,
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      title: r.title,
      category: r.category,
      dueIso: r.due_iso,
      estimatedMinutes: r.estimated_minutes,
      isCompleted: r.is_completed === 1,
      completedAt: r.completed_at,
    }));
  }

  togglePrepTask(
    principal: AuthPrincipal,
    taskId: string,
    isCompleted: boolean
  ): Record<string, unknown> {
    const existing = this.db.get<PrepTaskRow>(
      `SELECT * FROM interview_prep_tasks WHERE id = ? AND user_id = ?;`,
      [taskId, principal.userId]
    );
    if (!existing) throw new NotFoundError('InterviewPrepTask', taskId);

    const completedAt = isCompleted ? nowIso() : null;
    this.db.run(
      `UPDATE interview_prep_tasks SET is_completed = ?, completed_at = ? WHERE id = ? AND user_id = ?;`,
      [isCompleted ? 1 : 0, completedAt, taskId, principal.userId]
    );

    return {
      id: existing.id,
      isCompleted,
      completedAt,
    };
  }

  upsertDebrief(
    principal: AuthPrincipal,
    sessionId: string,
    body: UpsertDebriefBody
  ): Record<string, unknown> {
    const sess = this.db.get<LoopSessionRow>(
      `SELECT * FROM interview_loop_sessions WHERE id = ? AND user_id = ?;`,
      [sessionId, principal.userId]
    );
    if (!sess) throw new NotFoundError('InterviewLoopSession', sessionId);

    const id = generateSortableId('nte');
    const now = nowIso();
    this.db.run(
      `INSERT INTO interview_debrief_logs (
         id, session_id, user_id, self_rating, perceived_signal, questions_asked_json,
         went_well, gaps_noticed, follow_up_sent, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(session_id) DO UPDATE SET
         self_rating = excluded.self_rating,
         perceived_signal = excluded.perceived_signal,
         questions_asked_json = excluded.questions_asked_json,
         went_well = excluded.went_well,
         gaps_noticed = excluded.gaps_noticed,
         follow_up_sent = excluded.follow_up_sent;`,
      [
        id,
        sessionId,
        principal.userId,
        body.selfRating,
        body.perceivedSignal,
        JSON.stringify(body.questionsAsked),
        sanitizePlainTextField(body.wentWell, 2000),
        sanitizePlainTextField(body.gapsNoticed, 2000),
        body.followUpSent ? 1 : 0,
        now,
      ]
    );

    const row = this.db.get<DebriefLogRow>(
      `SELECT * FROM interview_debrief_logs WHERE session_id = ? AND user_id = ?;`,
      [sessionId, principal.userId]
    );
    if (!row) throw new NotFoundError('InterviewDebriefLog', sessionId);
    return {
      id: row.id,
      sessionId: row.session_id,
      selfRating: row.self_rating,
      perceivedSignal: row.perceived_signal,
      questionsAsked: parseJsonStrings(row.questions_asked_json),
      wentWell: row.went_well,
      gapsNoticed: row.gaps_noticed,
      followUpSent: row.follow_up_sent === 1,
      createdAt: row.created_at,
    };
  }

  getAnalytics(principal: AuthPrincipal): Record<string, unknown> {
    const loadRows = this.db.all<
      { session_date: string; session_count: number; total_minutes: number } & Record<string, SqlParam>
    >(
      `SELECT session_date, session_count, total_minutes
       FROM v_interview_upcoming_load
       WHERE user_id = ?
       ORDER BY session_date ASC
       LIMIT 30;`,
      [principal.userId]
    );
    const outcomeRows = this.db.all<
      {
        session_type: string;
        total_sessions: number;
        avg_self_rating: number | null;
        positive_signal_count: number;
      } & Record<string, SqlParam>
    >(
      `SELECT session_type, total_sessions, avg_self_rating, positive_signal_count
       FROM v_interview_outcome_stats
       WHERE user_id = ?;`,
      [principal.userId]
    );

    return {
      dailyLoad: loadRows.map((r) => ({
        date: r.session_date,
        sessionCount: Number(r.session_count),
        totalMinutes: Number(r.total_minutes),
      })),
      outcomeByType: outcomeRows.map((r) => ({
        sessionType: r.session_type,
        totalSessions: Number(r.total_sessions),
        avgSelfRating: r.avg_self_rating,
        positiveSignalCount: Number(r.positive_signal_count),
      })),
    };
  }

  exportIcsFeed(principal: AuthPrincipal): string {
    const rows = this.db.all<
      LoopSessionRow & { company_name: string; role_title: string } & Record<string, SqlParam>
    >(
      `SELECT s.*, l.company_name, l.role_title
       FROM interview_loop_sessions s
       JOIN interview_loops l ON l.id = s.loop_id
       WHERE s.user_id = ?
       ORDER BY s.start_iso ASC;`,
      [principal.userId]
    );
    return this.engine.buildIcsCalendarFeed(rows);
  }

  getLoopDetail(principal: AuthPrincipal, loopId: string): Record<string, unknown> {
    const loop = this.db.get<InterviewLoopRow>(
      `SELECT * FROM interview_loops WHERE id = ? AND user_id = ?;`,
      [loopId, principal.userId]
    );
    if (!loop) throw new NotFoundError('InterviewLoop', loopId);

    const sessions = this.db.all<LoopSessionRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_loop_sessions WHERE loop_id = ? AND user_id = ? ORDER BY start_iso ASC;`,
      [loopId, principal.userId]
    );
    const sessionIds = sessions.map((s) => s.id);

    const debriefs =
      sessionIds.length > 0
        ? this.db.all<DebriefLogRow & Record<string, SqlParam>>(
            `SELECT * FROM interview_debrief_logs WHERE user_id = ?;`,
            [principal.userId]
          ).filter((d) => sessionIds.includes(d.session_id))
        : [];

    const prepTasks =
      sessionIds.length > 0
        ? this.db.all<PrepTaskRow & Record<string, SqlParam>>(
            `SELECT * FROM interview_prep_tasks WHERE user_id = ?;`,
            [principal.userId]
          ).filter((t) => sessionIds.includes(t.session_id))
        : [];

    const completedPrep = prepTasks.filter((t) => t.is_completed === 1).length;
    const avgSelfRating =
      debriefs.length > 0
        ? Math.round((debriefs.reduce((s, d) => s + d.self_rating, 0) / debriefs.length) * 100) / 100
        : null;

    return {
      id: loop.id,
      companyName: loop.company_name,
      roleTitle: loop.role_title,
      loopStage: loop.loop_stage,
      status: loop.status,
      candidateTimezone: loop.candidate_timezone,
      sessions: sessions.map((s) => this.mapSession(s)),
      prepCompletionPct:
        prepTasks.length > 0 ? Math.round((completedPrep / prepTasks.length) * 100) : 100,
      debriefCount: debriefs.length,
      avgSelfRating,
    };
  }

  deleteAvailability(principal: AuthPrincipal, windowId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM interview_availability_windows WHERE id = ? AND user_id = ?;`,
      [windowId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('InterviewAvailabilityWindow', windowId);
    return { deleted: true, id: windowId };
  }

  deleteBlackout(principal: AuthPrincipal, blackoutId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM interview_blackout_blocks WHERE id = ? AND user_id = ?;`,
      [blackoutId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('InterviewBlackoutBlock', blackoutId);
    return { deleted: true, id: blackoutId };
  }

  suggestCrossTimezoneOverlap(params: {
    candidateOffsetHours: number;
    interviewerOffsetHours: number;
    workStartHour?: number;
    workEndHour?: number;
  }): Record<string, unknown> {
    const overlap = this.engine.computeCrossTimezoneOverlap(params);
    if (!overlap) {
      return {
        hasOverlap: false,
        overlapMinutes: 0,
        message: 'No standard 9-to-5 working hours overlap between these timezones.',
      };
    }
    const fmt = (min: number) =>
      `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')} UTC`;
    return {
      hasOverlap: true,
      overlapMinutes: overlap.overlapMinutes,
      utcWindow: `${fmt(overlap.overlapStartUtcMinute)} - ${fmt(overlap.overlapEndUtcMinute)}`,
      overlapStartUtcMinute: overlap.overlapStartUtcMinute,
      overlapEndUtcMinute: overlap.overlapEndUtcMinute,
    };
  }

  getUpcomingReadinessDigest(principal: AuthPrincipal): Record<string, unknown> {
    const now = nowIso();
    const upcomingSessions = this.db.all<
      LoopSessionRow & { company_name: string; role_title: string } & Record<string, SqlParam>
    >(
      `SELECT s.*, l.company_name, l.role_title
       FROM interview_loop_sessions s
       JOIN interview_loops l ON l.id = s.loop_id
       WHERE s.user_id = ? AND s.status IN ('scheduled', 'confirmed') AND s.start_iso >= ?
       ORDER BY s.start_iso ASC
       LIMIT 20;`,
      [principal.userId, now]
    );
    const openPrep = this.db.all<PrepTaskRow & Record<string, SqlParam>>(
      `SELECT * FROM interview_prep_tasks
       WHERE user_id = ? AND is_completed = 0
       ORDER BY due_iso ASC
       LIMIT 30;`,
      [principal.userId]
    );

    const totalPrepMinutes = openPrep.reduce((acc, p) => acc + p.estimated_minutes, 0);
    return {
      generatedAt: now,
      upcomingSessionCount: upcomingSessions.length,
      openPrepTaskCount: openPrep.length,
      estimatedPrepHoursRemaining: Math.round((totalPrepMinutes / 60) * 10) / 10,
      nextSession: upcomingSessions[0]
        ? {
            id: upcomingSessions[0].id,
            companyName: upcomingSessions[0].company_name,
            roundTitle: upcomingSessions[0].round_title,
            startIso: upcomingSessions[0].start_iso,
          }
        : null,
      openPrepTasks: openPrep.map((t) => ({
        id: t.id,
        sessionId: t.session_id,
        title: t.title,
        category: t.category,
        dueIso: t.due_iso,
        estimatedMinutes: t.estimated_minutes,
      })),
    };
  }

  private mapSession(row: LoopSessionRow): Record<string, unknown> {
    return {
      id: row.id,
      loopId: row.loop_id,
      roundTitle: row.round_title,
      sessionType: row.session_type,
      startIso: row.start_iso,
      endIso: row.end_iso,
      durationMinutes: row.duration_minutes,
      meetingUrl: row.meeting_url,
      panelists: parseJsonStrings(row.panelists_json),
      status: row.status,
      conflictWarning: row.conflict_warning,
      confidenceRating: row.confidence_rating,
      createdAt: row.created_at,
    };
  }
}
