import { generateSortableId, NotFoundError, nowIso, ValidationError } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { CareerProgressEngine } from './career-progress.engine.js';
import type {
  CareerActivityRow,
  CareerCheckinRow,
  CareerCompetencyRow,
  CareerMilestoneRow,
  CareerSnapshotRow,
  CareerTrackRow,
  CreateCheckinBody,
  CreateMilestoneBody,
  CreateTrackBody,
  LogActivityBody,
  UpdateMilestoneBody,
  UpdateTrackBody,
  UpsertCompetencyBody,
} from './career-progress.types.js';

export class CareerProgressService {
  private readonly engine = new CareerProgressEngine();

  constructor(private readonly db: DatabaseConnection) {}

  listTracks(principal: AuthPrincipal) {
    const rows = this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_career_track_summary_v2 WHERE user_id = ? ORDER BY updated_at DESC`,
      [principal.userId]
    );
    return rows;
  }

  createTrack(principal: AuthPrincipal, body: CreateTrackBody) {
    const id = generateSortableId('rmp');
    const now = nowIso();
    const cleanTitle = sanitizePlainTextField(body.title, 120);
    const cleanRole = sanitizePlainTextField(body.targetRoleTitle, 120);

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO career_tracks_v2 (
           id, user_id, title, discipline, current_level, target_level, target_role_title,
           target_comp_usd, target_date, status, weekly_hours_budget, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
        [
          id,
          principal.userId,
          cleanTitle,
          body.discipline,
          body.currentLevel,
          body.targetLevel,
          cleanRole,
          body.targetCompUsd ?? null,
          body.targetDate ?? null,
          body.weeklyHoursBudget,
          now,
          now,
        ]
      );

      if (body.seedDefaultCompetencies) {
        const defaults = this.engine.buildDefaultCompetencies(body.targetLevel);
        for (const comp of defaults) {
          conn.run(
            `INSERT INTO career_competencies_v2 (
               id, track_id, user_id, competency_key, label, category,
               current_score, target_score, weight, last_assessed_at, notes
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '')`,
            [
              generateSortableId('skl'),
              id,
              principal.userId,
              comp.competencyKey,
              comp.label,
              comp.category,
              comp.currentScore,
              comp.targetScore,
              comp.weight,
              now,
            ]
          );
        }
      }
    });

    return this.getTrackDashboard(principal, id);
  }

  updateTrack(principal: AuthPrincipal, trackId: string, body: UpdateTrackBody) {
    const track = this.getOwnedTrackOrThrow(principal.userId, trackId);
    const now = nowIso();
    this.db.run(
      `UPDATE career_tracks_v2
       SET title = ?, target_level = ?, target_role_title = ?, target_comp_usd = ?,
           target_date = ?, status = ?, weekly_hours_budget = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        body.title !== undefined ? sanitizePlainTextField(body.title, 120) : track.title,
        body.targetLevel ?? track.target_level,
        body.targetRoleTitle !== undefined
          ? sanitizePlainTextField(body.targetRoleTitle, 120)
          : track.target_role_title,
        body.targetCompUsd !== undefined ? body.targetCompUsd : track.target_comp_usd,
        body.targetDate !== undefined ? body.targetDate : track.target_date,
        body.status ?? track.status,
        body.weeklyHoursBudget ?? track.weekly_hours_budget,
        now,
        trackId,
        principal.userId,
      ]
    );
    return this.getTrackDashboard(principal, trackId);
  }

  getTrackDashboard(principal: AuthPrincipal, trackId: string) {
    const track = this.getOwnedTrackOrThrow(principal.userId, trackId);
    const competencies = this.db.all<CareerCompetencyRow>(
      `SELECT * FROM career_competencies_v2 WHERE track_id = ? ORDER BY weight DESC, label ASC`,
      [trackId]
    );
    const milestones = this.db.all<CareerMilestoneRow>(
      `SELECT * FROM career_milestones_v2 WHERE track_id = ? ORDER BY due_date ASC, created_at DESC`,
      [trackId]
    );
    const activities = this.db.all<CareerActivityRow>(
      `SELECT * FROM career_activity_logs_v2 WHERE track_id = ? ORDER BY activity_date DESC, created_at DESC LIMIT 120`,
      [trackId]
    );
    const snapshots = this.db.all<CareerSnapshotRow>(
      `SELECT * FROM career_readiness_snapshots_v2 WHERE track_id = ? ORDER BY snapshot_date ASC LIMIT 60`,
      [trackId]
    );
    const checkins = this.db.all<CareerCheckinRow>(
      `SELECT * FROM career_mentor_checkins_v2 WHERE track_id = ? ORDER BY checkin_date DESC LIMIT 20`,
      [trackId]
    );
    const weeklyVelocity = this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_career_weekly_velocity_v2 WHERE track_id = ? ORDER BY iso_week DESC LIMIT 12`,
      [trackId]
    );

    const evaluation = this.engine.evaluateReadiness(track, competencies, milestones, activities);

    return {
      track,
      evaluation,
      competencies,
      milestones,
      recentActivities: activities.slice(0, 25),
      snapshots,
      checkins,
      weeklyVelocity,
    };
  }

  upsertCompetency(principal: AuthPrincipal, trackId: string, body: UpsertCompetencyBody) {
    this.getOwnedTrackOrThrow(principal.userId, trackId);
    const now = nowIso();
    const id = generateSortableId('skl');
    const cleanKey = sanitizePlainTextField(body.competencyKey, 60).toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const cleanLabel = sanitizePlainTextField(body.label, 120);
    const cleanNotes = sanitizePlainTextField(body.notes, 1000);

    this.db.run(
      `INSERT INTO career_competencies_v2 (
         id, track_id, user_id, competency_key, label, category,
         current_score, target_score, weight, last_assessed_at, notes
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(track_id, competency_key) DO UPDATE SET
         label = excluded.label,
         category = excluded.category,
         current_score = excluded.current_score,
         target_score = excluded.target_score,
         weight = excluded.weight,
         last_assessed_at = excluded.last_assessed_at,
         notes = excluded.notes`,
      [
        id,
        trackId,
        principal.userId,
        cleanKey,
        cleanLabel,
        body.category,
        body.currentScore,
        body.targetScore,
        body.weight,
        now,
        cleanNotes,
      ]
    );

    this.captureSnapshot(principal.userId, trackId);
    return this.db.get<CareerCompetencyRow>(
      `SELECT * FROM career_competencies_v2 WHERE track_id = ? AND competency_key = ?`,
      [trackId, cleanKey]
    );
  }

  createMilestone(principal: AuthPrincipal, trackId: string, body: CreateMilestoneBody) {
    this.getOwnedTrackOrThrow(principal.userId, trackId);
    if (body.dependsOnMilestoneId) {
      const dep = this.db.get<CareerMilestoneRow>(
        `SELECT * FROM career_milestones_v2 WHERE id = ? AND track_id = ?`,
        [body.dependsOnMilestoneId, trackId]
      );
      if (!dep) {
        throw new ValidationError('Dependency milestone does not belong to this career track');
      }
    }
    const id = generateSortableId('rmp');
    const now = nowIso();
    this.db.run(
      `INSERT INTO career_milestones_v2 (
         id, track_id, user_id, title, description, category, status, priority,
         progress_pct, xp_reward, estimated_hours, depends_on_milestone_id,
         due_date, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, 'not_started', ?, 0, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        trackId,
        principal.userId,
        sanitizePlainTextField(body.title, 140),
        sanitizePlainTextField(body.description, 2000),
        body.category,
        body.priority,
        body.xpReward,
        body.estimatedHours,
        body.dependsOnMilestoneId ?? null,
        body.dueDate ?? null,
        now,
        now,
      ]
    );
    return this.db.get<CareerMilestoneRow>(`SELECT * FROM career_milestones_v2 WHERE id = ?`, [id]);
  }

  updateMilestone(
    principal: AuthPrincipal,
    trackId: string,
    milestoneId: string,
    body: UpdateMilestoneBody
  ) {
    this.getOwnedTrackOrThrow(principal.userId, trackId);
    const existing = this.db.get<CareerMilestoneRow>(
      `SELECT * FROM career_milestones_v2 WHERE id = ? AND track_id = ?`,
      [milestoneId, trackId]
    );
    if (!existing) {
      throw new NotFoundError('Career milestone', milestoneId);
    }

    const nextStatus = body.status ?? existing.status;
    if (nextStatus === 'completed' && existing.depends_on_milestone_id) {
      const dep = this.db.get<CareerMilestoneRow>(
        `SELECT status FROM career_milestones_v2 WHERE id = ?`,
        [existing.depends_on_milestone_id]
      );
      if (dep && dep.status !== 'completed') {
        throw new ValidationError('Prerequisite dependency milestone must be completed first');
      }
    }

    const nextProgress =
      nextStatus === 'completed'
        ? 100
        : body.progressPct !== undefined
          ? body.progressPct
          : existing.progress_pct;
    const now = nowIso();

    this.db.run(
      `UPDATE career_milestones_v2
       SET title = ?, description = ?, status = ?, priority = ?, progress_pct = ?,
           evidence_url = ?, due_date = ?, updated_at = ?
       WHERE id = ? AND track_id = ?`,
      [
        body.title !== undefined ? sanitizePlainTextField(body.title, 140) : existing.title,
        body.description !== undefined
          ? sanitizePlainTextField(body.description, 2000)
          : existing.description,
        nextStatus,
        body.priority ?? existing.priority,
        nextProgress,
        body.evidenceUrl !== undefined ? body.evidenceUrl : existing.evidence_url,
        body.dueDate !== undefined ? body.dueDate : existing.due_date,
        now,
        milestoneId,
        trackId,
      ]
    );

    this.captureSnapshot(principal.userId, trackId);
    return this.db.get<CareerMilestoneRow>(`SELECT * FROM career_milestones_v2 WHERE id = ?`, [milestoneId]);
  }

  deleteMilestone(principal: AuthPrincipal, trackId: string, milestoneId: string): { deleted: boolean } {
    this.getOwnedTrackOrThrow(principal.userId, trackId);
    const res = this.db.run(
      `DELETE FROM career_milestones_v2 WHERE id = ? AND track_id = ?`,
      [milestoneId, trackId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('Career milestone', milestoneId);
    }
    return { deleted: true };
  }

  logActivity(principal: AuthPrincipal, trackId: string, body: LogActivityBody) {
    this.getOwnedTrackOrThrow(principal.userId, trackId);
    const priorActivities = this.db.all<CareerActivityRow>(
      `SELECT * FROM career_activity_logs_v2 WHERE track_id = ? ORDER BY activity_date DESC LIMIT 90`,
      [trackId]
    );
    const activityDate = body.activityDate ?? nowIso().slice(0, 10);
    const streak = this.engine.computeCurrentStreakDays(priorActivities, activityDate);
    const xp = this.engine.computeActivityXp(body.activityType, body.minutesSpent, streak);
    const id = generateSortableId('evt');
    const now = nowIso();

    this.db.run(
      `INSERT INTO career_activity_logs_v2 (
         id, track_id, user_id, activity_type, title, minutes_spent,
         base_xp, multiplier, awarded_xp, activity_date, notes, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        trackId,
        principal.userId,
        body.activityType,
        sanitizePlainTextField(body.title, 140),
        body.minutesSpent,
        xp.baseXp,
        xp.multiplier,
        xp.awardedXp,
        activityDate,
        sanitizePlainTextField(body.notes, 1000),
        now,
      ]
    );

    this.captureSnapshot(principal.userId, trackId);
    return this.db.get<CareerActivityRow>(`SELECT * FROM career_activity_logs_v2 WHERE id = ?`, [id]);
  }

  createCheckin(principal: AuthPrincipal, trackId: string, body: CreateCheckinBody) {
    this.getOwnedTrackOrThrow(principal.userId, trackId);
    const id = generateSortableId('nte');
    const now = nowIso();
    const date = body.checkinDate ?? now.slice(0, 10);

    this.db.run(
      `INSERT INTO career_mentor_checkins_v2 (
         id, track_id, user_id, mentor_name, confidence_rating,
         wins_summary, blockers_summary, next_sprint_focus, checkin_date, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        trackId,
        principal.userId,
        sanitizePlainTextField(body.mentorName, 100),
        body.confidenceRating,
        sanitizePlainTextField(body.winsSummary, 2000),
        sanitizePlainTextField(body.blockersSummary, 2000),
        sanitizePlainTextField(body.nextSprintFocus, 1000),
        date,
        now,
      ]
    );
    return this.db.get<CareerCheckinRow>(`SELECT * FROM career_mentor_checkins_v2 WHERE id = ?`, [id]);
  }

  exportTrackMarkdown(principal: AuthPrincipal, trackId: string): string {
    const dash = this.getTrackDashboard(principal, trackId);
    const lines = [
      `# Career Progress Report: ${dash.track.title}`,
      `- **Target Role**: ${dash.track.target_role_title} (${dash.track.current_level} -> ${dash.track.target_level})`,
      `- **Overall Readiness**: ${dash.evaluation.readinessScore}% (Competencies ${dash.evaluation.competencyScore}%, Milestones ${dash.evaluation.milestoneScore}%, Velocity ${dash.evaluation.velocityScore}%)`,
      `- **XP Level**: Level ${dash.evaluation.xpLevel.level} (${dash.evaluation.xpLevel.totalXp} XP · ${dash.evaluation.streakDays}-day streak)`,
      '',
      '## Top Competency Gaps',
      ...dash.evaluation.gapPriorities.map(
        (g) => `- ${g.label}: ${g.currentScore}/${g.targetScore} (-${g.gapPoints} pts)`
      ),
      '',
      '## Milestones',
      ...dash.milestones.map(
        (m) => `- [${m.status === 'completed' ? 'x' : ' '}] ${m.title} (${m.progress_pct}% · ${m.priority})`
      ),
    ];
    return lines.join('\n');
  }

  private captureSnapshot(userId: string, trackId: string): void {
    const track = this.db.get<CareerTrackRow>(
      `SELECT * FROM career_tracks_v2 WHERE id = ? AND user_id = ?`,
      [trackId, userId]
    );
    if (!track) return;
    const competencies = this.db.all<CareerCompetencyRow>(
      `SELECT * FROM career_competencies_v2 WHERE track_id = ?`,
      [trackId]
    );
    const milestones = this.db.all<CareerMilestoneRow>(
      `SELECT * FROM career_milestones_v2 WHERE track_id = ?`,
      [trackId]
    );
    const activities = this.db.all<CareerActivityRow>(
      `SELECT * FROM career_activity_logs_v2 WHERE track_id = ?`,
      [trackId]
    );
    const evalRes = this.engine.evaluateReadiness(track, competencies, milestones, activities);
    const now = nowIso();
    const today = now.slice(0, 10);

    this.db.run(
      `INSERT INTO career_readiness_snapshots_v2 (
         id, track_id, user_id, readiness_score, competency_score,
         milestone_score, velocity_score, total_xp, current_streak_days,
         snapshot_date, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateSortableId('evt'),
        trackId,
        userId,
        evalRes.readinessScore,
        evalRes.competencyScore,
        evalRes.milestoneScore,
        evalRes.velocityScore,
        evalRes.xpLevel.totalXp,
        evalRes.streakDays,
        today,
        now,
      ]
    );
  }

  private getOwnedTrackOrThrow(userId: string, trackId: string): CareerTrackRow {
    const row = this.db.get<CareerTrackRow>(
      `SELECT * FROM career_tracks_v2 WHERE id = ? AND user_id = ?`,
      [trackId, userId]
    );
    if (!row) {
      throw new NotFoundError('Career track', trackId);
    }
    return row;
  }
}
