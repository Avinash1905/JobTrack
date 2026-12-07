import {
  addDays,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  analyzeCriticalPath,
  computeTrackHealth,
  getTemplateNodesForKey,
  simulateWhatIfHoursCurve,
} from './career-roadmap.engine.js';
import type {
  AddRoadmapNodeInputSchema,
  CreateArtifactInputSchema,
  CreateTrackInputSchema,
  LogWeeklyCheckinInputSchema,
  RoadmapArtifactRow,
  RoadmapCheckinRow,
  RoadmapNodeRow,
  RoadmapTrackRow,
  UpdateRoadmapNodeInputSchema,
  UpdateTrackInputSchema,
} from './career-roadmap.types.js';
import type { z } from 'zod';

function parseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

export class CareerRoadmapService {
  constructor(private readonly db: DatabaseConnection) {}

  private getTrackOrThrow(principal: AuthPrincipal, trackId: string): RoadmapTrackRow {
    const row = this.db.get<RoadmapTrackRow>(
      'SELECT * FROM career_roadmap_tracks_v2 WHERE id = ?;',
      [trackId]
    );
    if (!row) {
      throw new NotFoundError('CareerRoadmapTrack', trackId);
    }
    if (principal.role !== 'admin' && row.user_id !== principal.userId) {
      throw new NotFoundError('CareerRoadmapTrack', trackId);
    }
    return row;
  }

  private getNodeOrThrow(principal: AuthPrincipal, nodeId: string): RoadmapNodeRow {
    const row = this.db.get<RoadmapNodeRow>(
      'SELECT * FROM career_roadmap_nodes_v2 WHERE id = ?;',
      [nodeId]
    );
    if (!row) {
      throw new NotFoundError('RoadmapNode', nodeId);
    }
    this.getTrackOrThrow(principal, row.track_id);
    return row;
  }

  private refreshTrackTelemetry(principal: AuthPrincipal, trackId: string) {
    const track = this.getTrackOrThrow(principal, trackId);
    const nodes = this.db.all<RoadmapNodeRow>(
      'SELECT * FROM career_roadmap_nodes_v2 WHERE track_id = ?;',
      [trackId]
    );
    const checkins = this.db.all<RoadmapCheckinRow>(
      'SELECT * FROM career_roadmap_checkins_v2 WHERE track_id = ?;',
      [trackId]
    );
    const artifacts = this.db.all<RoadmapArtifactRow>(
      'SELECT * FROM career_roadmap_artifacts_v2 WHERE track_id = ?;',
      [trackId]
    );

    const now = nowIso();
    const health = computeTrackHealth(track, nodes, checkins, artifacts, now);
    this.db.run(
      `UPDATE career_roadmap_tracks_v2
       SET readiness_score = ?, pace_status = ?, updated_at = ?
       WHERE id = ?;`,
      [health.readinessScore, health.paceStatus, now, trackId]
    );
    return health;
  }

  private formatTrack(row: RoadmapTrackRow) {
    return {
      id: row.id,
      title: row.title,
      currentRole: row.current_role,
      targetRole: row.target_role,
      targetLevel: row.target_level,
      weeklyHoursBudget: row.weekly_hours_budget,
      targetWeeks: row.target_weeks,
      status: row.status,
      readinessScore: row.readiness_score,
      paceStatus: row.pace_status,
      startedAt: row.started_at,
      targetCompletionAt: row.target_completion_at,
      updatedAt: row.updated_at,
    };
  }

  private formatNode(row: RoadmapNodeRow) {
    return {
      id: row.id,
      trackId: row.track_id,
      nodeCode: row.node_code,
      title: row.title,
      category: row.category,
      weekNumber: row.week_number,
      estimatedHours: row.estimated_hours,
      loggedHours: row.logged_hours,
      prerequisiteCodes: parseArray(row.prerequisite_codes_json),
      skillTags: parseArray(row.skill_tags_json),
      deliverables: parseArray(row.deliverables_json),
      priorityScore: row.priority_score,
      status: row.status,
      notes: row.notes,
      completedAt: row.completed_at,
    };
  }

  createTrack(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateTrackInputSchema>
  ) {
    const id = generateSortableId('rmp');
    const now = nowIso();
    const targetCompletion = addDays(now, input.targetWeeks * 7);
    const templateNodes = getTemplateNodesForKey(input.templateKey);

    this.db.withTransaction((tx) => {
      tx.run(
        `INSERT INTO career_roadmap_tracks_v2 (
          id, user_id, title, current_role, target_role, target_level,
          weekly_hours_budget, target_weeks, status, readiness_score, pace_status,
          started_at, target_completion_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, 'on_track', ?, ?, ?, ?);`,
        [
          id,
          principal.userId,
          sanitizePlainTextField(input.title, 160),
          sanitizePlainTextField(input.currentRole, 120),
          sanitizePlainTextField(input.targetRole, 120),
          sanitizePlainTextField(input.targetLevel, 24),
          input.weeklyHoursBudget,
          input.targetWeeks,
          now,
          targetCompletion,
          now,
          now,
        ]
      );

      for (const seed of templateNodes) {
        tx.run(
          `INSERT INTO career_roadmap_nodes_v2 (
            id, track_id, user_id, node_code, title, category, week_number,
            estimated_hours, logged_hours, prerequisite_codes_json, skill_tags_json,
            deliverables_json, priority_score, status, notes, completed_at,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'pending', '', NULL, ?, ?);`,
          [
            generateSortableId('rmp'),
            id,
            principal.userId,
            seed.nodeCode,
            seed.title,
            seed.category,
            Math.min(input.targetWeeks, seed.weekNumber),
            seed.estimatedHours,
            JSON.stringify(seed.prerequisites),
            JSON.stringify(seed.skillTags),
            JSON.stringify(seed.deliverables),
            seed.priorityScore,
            now,
            now,
          ]
        );
      }
    });

    this.refreshTrackTelemetry(principal, id);
    return this.getTrackWorkspace(principal, id);
  }

  listTracks(principal: AuthPrincipal) {
    const rows = this.db.all<RoadmapTrackRow>(
      'SELECT * FROM career_roadmap_tracks_v2 WHERE user_id = ? ORDER BY updated_at DESC;',
      [principal.userId]
    );
    return rows.map((r) => this.formatTrack(r));
  }

  updateTrack(
    principal: AuthPrincipal,
    trackId: string,
    input: z.infer<typeof UpdateTrackInputSchema>
  ) {
    const existing = this.getTrackOrThrow(principal, trackId);
    const now = nowIso();
    const nextWeeks = input.targetWeeks ?? existing.target_weeks;
    const nextCompletion =
      input.targetWeeks !== undefined
        ? addDays(existing.started_at, nextWeeks * 7)
        : existing.target_completion_at;

    this.db.run(
      `UPDATE career_roadmap_tracks_v2
       SET title = ?, weekly_hours_budget = ?, target_weeks = ?, status = ?,
           target_completion_at = ?, updated_at = ?
       WHERE id = ?;`,
      [
        input.title ? sanitizePlainTextField(input.title, 160) : existing.title,
        input.weeklyHoursBudget ?? existing.weekly_hours_budget,
        nextWeeks,
        input.status ?? existing.status,
        nextCompletion,
        now,
        trackId,
      ]
    );
    this.refreshTrackTelemetry(principal, trackId);
    return this.formatTrack(this.getTrackOrThrow(principal, trackId));
  }

  getTrackWorkspace(principal: AuthPrincipal, trackId: string) {
    const track = this.getTrackOrThrow(principal, trackId);
    const nodes = this.db.all<RoadmapNodeRow>(
      'SELECT * FROM career_roadmap_nodes_v2 WHERE track_id = ? ORDER BY week_number ASC, priority_score DESC;',
      [trackId]
    );
    const checkins = this.db.all<RoadmapCheckinRow>(
      'SELECT * FROM career_roadmap_checkins_v2 WHERE track_id = ? ORDER BY week_number DESC;',
      [trackId]
    );
    const artifacts = this.db.all<RoadmapArtifactRow>(
      'SELECT * FROM career_roadmap_artifacts_v2 WHERE track_id = ? ORDER BY created_at DESC;',
      [trackId]
    );

    const criticalPath = analyzeCriticalPath(nodes);
    const health = computeTrackHealth(track, nodes, checkins, artifacts, nowIso());

    return {
      track: this.formatTrack(track),
      health,
      criticalPath,
      nodes: nodes.map((n) => this.formatNode(n)),
      checkins,
      artifacts,
    };
  }

  addNode(
    principal: AuthPrincipal,
    trackId: string,
    input: z.infer<typeof AddRoadmapNodeInputSchema>
  ) {
    this.getTrackOrThrow(principal, trackId);
    const id = generateSortableId('rmp');
    const now = nowIso();
    this.db.run(
      `INSERT INTO career_roadmap_nodes_v2 (
        id, track_id, user_id, node_code, title, category, week_number,
        estimated_hours, logged_hours, prerequisite_codes_json, skill_tags_json,
        deliverables_json, priority_score, status, notes, completed_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'pending', ?, NULL, ?, ?);`,
      [
        id,
        trackId,
        principal.userId,
        sanitizePlainTextField(input.nodeCode, 24).toUpperCase(),
        sanitizePlainTextField(input.title, 160),
        input.category,
        input.weekNumber,
        input.estimatedHours,
        JSON.stringify(input.prerequisiteCodes),
        JSON.stringify(input.skillTags),
        JSON.stringify(input.deliverables),
        input.priorityScore,
        sanitizePlainTextField(input.notes, 3000),
        now,
        now,
      ]
    );

    const nodes = this.db.all<RoadmapNodeRow>(
      'SELECT * FROM career_roadmap_nodes_v2 WHERE track_id = ?;',
      [trackId]
    );
    const dag = analyzeCriticalPath(nodes);
    if (dag.hasCycle) {
      this.db.run('DELETE FROM career_roadmap_nodes_v2 WHERE id = ?;', [id]);
      throw new ValidationError('Adding this milestone creates a cyclic prerequisite dependency');
    }

    this.refreshTrackTelemetry(principal, trackId);
    return this.formatNode(this.getNodeOrThrow(principal, id));
  }

  updateNode(
    principal: AuthPrincipal,
    nodeId: string,
    input: z.infer<typeof UpdateRoadmapNodeInputSchema>
  ) {
    const existing = this.getNodeOrThrow(principal, nodeId);
    const now = nowIso();
    const nextStatus = input.status ?? existing.status;
    const nextLogged = existing.logged_hours + (input.loggedHoursDelta ?? 0);
    const completedAt =
      nextStatus === 'completed' ? existing.completed_at ?? now : null;

    this.db.run(
      `UPDATE career_roadmap_nodes_v2
       SET status = ?, logged_hours = ?, week_number = ?, notes = ?,
           completed_at = ?, updated_at = ?
       WHERE id = ?;`,
      [
        nextStatus,
        Number(nextLogged.toFixed(1)),
        input.weekNumber ?? existing.week_number,
        input.notes !== undefined
          ? sanitizePlainTextField(input.notes, 3000)
          : existing.notes,
        completedAt,
        now,
        nodeId,
      ]
    );

    const health = this.refreshTrackTelemetry(principal, existing.track_id);
    return {
      node: this.formatNode(this.getNodeOrThrow(principal, nodeId)),
      health,
    };
  }

  logWeeklyCheckin(
    principal: AuthPrincipal,
    trackId: string,
    input: z.infer<typeof LogWeeklyCheckinInputSchema>
  ) {
    this.getTrackOrThrow(principal, trackId);
    const adherenceRatio = Math.min(1.25, input.actualHours / Math.max(1, input.plannedHours));
    const momentumScore = Number(
      Math.min(100, adherenceRatio * 68 + (input.confidenceRating / 5) * 32).toFixed(1)
    );
    const id = generateSortableId('evt');
    const now = nowIso();

    this.db.run(
      `INSERT INTO career_roadmap_checkins_v2 (
        id, track_id, user_id, week_number, planned_hours, actual_hours,
        confidence_rating, momentum_score, wins_summary, blockers_summary,
        next_week_focus, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        trackId,
        principal.userId,
        input.weekNumber,
        input.plannedHours,
        input.actualHours,
        input.confidenceRating,
        momentumScore,
        sanitizePlainTextField(input.winsSummary, 2000),
        sanitizePlainTextField(input.blockersSummary, 2000),
        sanitizePlainTextField(input.nextWeekFocus, 1000),
        now,
      ]
    );

    const health = this.refreshTrackTelemetry(principal, trackId);
    return {
      checkinId: id,
      momentumScore,
      health,
    };
  }

  addArtifact(
    principal: AuthPrincipal,
    trackId: string,
    input: z.infer<typeof CreateArtifactInputSchema>
  ) {
    this.getTrackOrThrow(principal, trackId);
    if (input.nodeId) {
      const node = this.getNodeOrThrow(principal, input.nodeId);
      if (node.track_id !== trackId) {
        throw new ValidationError('Milestone node does not belong to this roadmap track');
      }
    }

    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT INTO career_roadmap_artifacts_v2 (
        id, track_id, node_id, user_id, artifact_type, title, url,
        verification_status, impact_summary, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        trackId,
        input.nodeId ?? null,
        principal.userId,
        input.artifactType,
        sanitizePlainTextField(input.title, 160),
        input.url ?? null,
        input.verificationStatus,
        sanitizePlainTextField(input.impactSummary, 2000),
        now,
        now,
      ]
    );

    const health = this.refreshTrackTelemetry(principal, trackId);
    const artifact = this.db.get<RoadmapArtifactRow>(
      'SELECT * FROM career_roadmap_artifacts_v2 WHERE id = ?;',
      [id]
    );
    return { artifact, health };
  }

  simulateTrackPacing(principal: AuthPrincipal, trackId: string, weeklyHours: number) {
    const workspace = this.getTrackWorkspace(principal, trackId);
    return simulateWhatIfHoursCurve(
      workspace.health.remainingHours,
      workspace.track.targetCompletionAt,
      nowIso(),
      weeklyHours
    );
  }

  exportTrackMarkdown(principal: AuthPrincipal, trackId: string): string {
    const ws = this.getTrackWorkspace(principal, trackId);
    const lines = [
      `# ${ws.track.title} (${ws.track.currentRole} -> ${ws.track.targetRole})`,
      `- **Readiness:** ${ws.health.readinessScore}/100 | **Completion:** ${ws.health.completionPct}% | **Pace:** ${ws.health.paceStatus}`,
      `- **Critical Path:** ${ws.criticalPath.criticalPathCodes.join(' -> ')} (${ws.criticalPath.criticalPathHours}h)`,
      '',
      '## Milestones',
      ...ws.nodes.map(
        (n) =>
          `- [W${n.weekNumber}] **${n.nodeCode} ${n.title}** (${n.status}, ${n.loggedHours}/${n.estimatedHours}h) — Prereqs: ${n.prerequisiteCodes.join(', ') || 'None'}`
      ),
      '',
      '## Proof Artifacts',
      ...ws.artifacts.map((a) => `- **${a.title}** (${a.artifact_type}, ${a.verification_status})`),
    ];
    return lines.join('\n');
  }
}
