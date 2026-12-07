import {
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  aggregateCategoryMastery,
  analyzePracticeCadence,
  analyzeRoleSkillReadiness,
  buildSpacedRepetitionQueue,
  computeSkillRetentionPct,
  projectRetentionTimeline,
  recommendAdjacentSkillSynergies,
} from './skills-tracker.engine.js';
import type {
  AddSkillAssessmentInputSchema,
  AddSkillEvidenceInputSchema,
  BatchAssessSkillsInputSchema,
  CreateSkillLearningGoalInputSchema,
  LogSkillPracticeInputSchema,
  SkillEvidenceRow,
  SkillInventoryRow,
  SkillLearningGoalRow,
  SkillPracticeSessionRow,
  UpsertSkillInventoryInputSchema,
} from './skills-tracker.types.js';
import type { z } from 'zod';

function slugifySkill(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'skill'
  );
}

export class SkillsTrackerService {
  constructor(private readonly db: DatabaseConnection) {}

  private getSkillOrThrow(principal: AuthPrincipal, skillId: string): SkillInventoryRow {
    const row = this.db.get<SkillInventoryRow>(
      'SELECT * FROM skills_inventory_v2 WHERE id = ?;',
      [skillId]
    );
    if (!row) {
      throw new NotFoundError('SkillInventoryItem', skillId);
    }
    if (principal.role !== 'admin' && row.user_id !== principal.userId) {
      throw new NotFoundError('SkillInventoryItem', skillId);
    }
    return row;
  }

  private getEvidenceMap(userId: string): Map<string, SkillEvidenceRow[]> {
    const rows = this.db.all<SkillEvidenceRow>(
      'SELECT * FROM skill_evidence_logs_v2 WHERE user_id = ?;',
      [userId]
    );
    const map = new Map<string, SkillEvidenceRow[]>();
    for (const r of rows) {
      const list = map.get(r.skill_id) ?? [];
      list.push(r);
      map.set(r.skill_id, list);
    }
    return map;
  }

  private formatSkill(row: SkillInventoryRow, evidenceCount: number) {
    const liveRetention = computeSkillRetentionPct(
      row.last_practiced_at,
      row.half_life_days,
      evidenceCount
    );
    return {
      id: row.id,
      skillName: row.skill_name,
      slug: row.slug,
      category: row.category,
      currentLevel: row.current_level,
      targetLevel: row.target_level,
      confidenceScore: row.confidence_score,
      yearsExperience: row.years_experience,
      halfLifeDays: row.half_life_days,
      marketDemandIndex: row.market_demand_index,
      retentionPct: liveRetention,
      isCoreFocus: row.is_core_focus === 1,
      evidenceCount,
      lastPracticedAt: row.last_practiced_at,
      updatedAt: row.updated_at,
    };
  }

  upsertSkill(
    principal: AuthPrincipal,
    input: z.infer<typeof UpsertSkillInventoryInputSchema>
  ) {
    const now = nowIso();
    const slug = slugifySkill(input.skillName);
    const existing = this.db.get<SkillInventoryRow>(
      'SELECT * FROM skills_inventory_v2 WHERE user_id = ? AND slug = ?;',
      [principal.userId, slug]
    );
    const id = existing?.id ?? generateSortableId('skl');

    this.db.run(
      `INSERT INTO skills_inventory_v2 (
        id, user_id, skill_name, slug, category, current_level, target_level,
        confidence_score, years_experience, half_life_days, market_demand_index,
        retention_pct, is_core_focus, last_practiced_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 100, ?, ?, ?, ?)
      ON CONFLICT(user_id, slug) DO UPDATE SET
        skill_name = excluded.skill_name,
        category = excluded.category,
        current_level = excluded.current_level,
        target_level = excluded.target_level,
        confidence_score = excluded.confidence_score,
        years_experience = excluded.years_experience,
        half_life_days = excluded.half_life_days,
        market_demand_index = excluded.market_demand_index,
        is_core_focus = excluded.is_core_focus,
        updated_at = excluded.updated_at;`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.skillName, 100),
        slug,
        input.category,
        input.currentLevel,
        input.targetLevel,
        input.confidenceScore,
        input.yearsExperience,
        input.halfLifeDays,
        input.marketDemandIndex,
        input.isCoreFocus ? 1 : 0,
        existing?.last_practiced_at ?? now,
        now,
        now,
      ]
    );

    const saved = this.getSkillOrThrow(principal, id);
    const evCount = this.getEvidenceMap(principal.userId).get(id)?.length ?? 0;
    return this.formatSkill(saved, evCount);
  }

  listSkillsDashboard(principal: AuthPrincipal, roleName: string) {
    const skills = this.db.all<SkillInventoryRow>(
      'SELECT * FROM skills_inventory_v2 WHERE user_id = ? ORDER BY is_core_focus DESC, current_level DESC;',
      [principal.userId]
    );
    const evMap = this.getEvidenceMap(principal.userId);

    return {
      skills: skills.map((s) => this.formatSkill(s, evMap.get(s.id)?.length ?? 0)),
      categoryRollup: aggregateCategoryMastery(skills, evMap),
      roleReadiness: analyzeRoleSkillReadiness(roleName, skills, evMap),
      spacedRepetitionQueue: buildSpacedRepetitionQueue(skills, evMap),
    };
  }

  logPracticeSession(
    principal: AuthPrincipal,
    skillId: string,
    input: z.infer<typeof LogSkillPracticeInputSchema>
  ) {
    const skill = this.getSkillOrThrow(principal, skillId);
    const now = nowIso();
    const retentionBoost = Number(
      Math.min(25, (input.durationMinutes / 30) * 6 + input.difficulty * 2).toFixed(1)
    );
    const sessionId = generateSortableId('evt');

    this.db.withTransaction((tx) => {
      tx.run(
        `INSERT INTO skill_practice_sessions_v2 (
          id, skill_id, user_id, duration_minutes, session_mode, difficulty,
          retention_boost, notes, practiced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          sessionId,
          skillId,
          principal.userId,
          input.durationMinutes,
          input.sessionMode,
          input.difficulty,
          retentionBoost,
          sanitizePlainTextField(input.notes, 2000),
          now,
        ]
      );

      const nextConfidence = Math.min(100, skill.confidence_score + Math.ceil(retentionBoost / 3));
      const nextRetention = Math.min(100, skill.retention_pct + retentionBoost);
      tx.run(
        `UPDATE skills_inventory_v2
         SET last_practiced_at = ?, retention_pct = ?, confidence_score = ?, updated_at = ?
         WHERE id = ?;`,
        [now, nextRetention, nextConfidence, now, skillId]
      );
    });

    const updated = this.getSkillOrThrow(principal, skillId);
    const evCount = this.getEvidenceMap(principal.userId).get(skillId)?.length ?? 0;
    const recentSessions = this.db.all<SkillPracticeSessionRow>(
      'SELECT * FROM skill_practice_sessions_v2 WHERE skill_id = ? ORDER BY practiced_at DESC LIMIT 10;',
      [skillId]
    );
    return {
      sessionId,
      skill: this.formatSkill(updated, evCount),
      recentSessions,
    };
  }

  addEvidence(
    principal: AuthPrincipal,
    skillId: string,
    input: z.infer<typeof AddSkillEvidenceInputSchema>
  ) {
    this.getSkillOrThrow(principal, skillId);
    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT INTO skill_evidence_logs_v2 (
        id, skill_id, user_id, evidence_type, title, reference_url,
        impact_metric, verification_level, points_awarded, logged_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        skillId,
        principal.userId,
        input.evidenceType,
        sanitizePlainTextField(input.title, 160),
        input.referenceUrl ?? null,
        sanitizePlainTextField(input.impactMetric, 240),
        input.verificationLevel,
        input.pointsAwarded,
        now,
      ]
    );

    return this.db.get<SkillEvidenceRow>(
      'SELECT * FROM skill_evidence_logs_v2 WHERE id = ?;',
      [id]
    );
  }

  addAssessment(
    principal: AuthPrincipal,
    skillId: string,
    input: z.infer<typeof AddSkillAssessmentInputSchema>
  ) {
    const skill = this.getSkillOrThrow(principal, skillId);
    const id = generateSortableId('evt');
    const now = nowIso();
    this.db.run(
      `INSERT INTO skill_assessments_v2 (
        id, skill_id, user_id, assessor_type, score_pct, strengths_json, gaps_json, assessed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        skillId,
        principal.userId,
        input.assessorType,
        input.scorePct,
        JSON.stringify(input.strengths),
        JSON.stringify(input.gaps),
        now,
      ]
    );

    const inferredLevel =
      input.scorePct >= 90 ? 5 : input.scorePct >= 75 ? 4 : input.scorePct >= 55 ? 3 : input.scorePct >= 35 ? 2 : 1;
    const nextLevel = Math.max(skill.current_level, inferredLevel);
    this.db.run(
      `UPDATE skills_inventory_v2
       SET current_level = ?, confidence_score = ?, updated_at = ?
       WHERE id = ?;`,
      [nextLevel, input.scorePct, now, skillId]
    );

    return { assessmentId: id, updatedLevel: nextLevel, scorePct: input.scorePct };
  }

  exportSkillsCsv(principal: AuthPrincipal, roleName: string): string {
    const dashboard = this.listSkillsDashboard(principal, roleName);
    const lines = ['Skill,Category,CurrentLevel,TargetLevel,RetentionPct,MarketDemand,EvidenceCount'];
    for (const s of dashboard.skills) {
      lines.push(
        `"${s.skillName}",${s.category},${s.currentLevel},${s.targetLevel},${s.retentionPct},${s.marketDemandIndex},${s.evidenceCount}`
      );
    }
    return lines.join('\n');
  }

  getSkillDeepDive(principal: AuthPrincipal, skillId: string) {
    const skill = this.getSkillOrThrow(principal, skillId);
    const evidence = this.db.all<SkillEvidenceRow>(
      'SELECT * FROM skill_evidence_logs_v2 WHERE skill_id = ? ORDER BY logged_at DESC;',
      [skillId]
    );
    const sessions = this.db.all<SkillPracticeSessionRow>(
      'SELECT * FROM skill_practice_sessions_v2 WHERE skill_id = ? ORDER BY practiced_at DESC LIMIT 30;',
      [skillId]
    );
    const cadence = analyzePracticeCadence(sessions);
    const decayProjection = projectRetentionTimeline(
      skill.current_level,
      skill.half_life_days,
      evidence.length
    );

    return {
      skill: this.formatSkill(skill, evidence.length),
      cadence,
      decayProjection,
      evidence,
      recentSessions: sessions,
    };
  }

  createLearningGoal(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateSkillLearningGoalInputSchema>
  ) {
    this.getSkillOrThrow(principal, input.skillId);
    const id = generateSortableId('skl');
    const now = nowIso();
    this.db.run(
      `INSERT INTO skill_learning_goals_v2 (
        id, user_id, skill_id, target_level, weekly_minutes_budget, target_date,
        status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?);`,
      [
        id,
        principal.userId,
        input.skillId,
        input.targetLevel,
        input.weeklyMinutesBudget,
        input.targetDate,
        sanitizePlainTextField(input.notes, 1000),
        now,
        now,
      ]
    );
    return this.db.get<SkillLearningGoalRow>(
      'SELECT * FROM skill_learning_goals_v2 WHERE id = ?;',
      [id]
    );
  }

  listLearningGoals(principal: AuthPrincipal) {
    return this.db.all<SkillLearningGoalRow>(
      'SELECT * FROM skill_learning_goals_v2 WHERE user_id = ? ORDER BY target_date ASC;',
      [principal.userId]
    );
  }

  batchAssessSkills(
    principal: AuthPrincipal,
    input: z.infer<typeof BatchAssessSkillsInputSchema>
  ) {
    const now = nowIso();
    const updatedIds: string[] = [];
    this.db.withTransaction((tx) => {
      for (const item of input.updates) {
        this.getSkillOrThrow(principal, item.skillId);
        tx.run(
          `UPDATE skills_inventory_v2
           SET current_level = ?, confidence_score = ?, updated_at = ?
           WHERE id = ? AND user_id = ?;`,
          [item.currentLevel, item.confidenceScore, now, item.skillId, principal.userId]
        );
        updatedIds.push(item.skillId);
      }
    });
    return { updatedCount: updatedIds.length, updatedIds };
  }

  getSynergyRecommendations(principal: AuthPrincipal) {
    const skills = this.db.all<SkillInventoryRow>(
      'SELECT * FROM skills_inventory_v2 WHERE user_id = ?;',
      [principal.userId]
    );
    return recommendAdjacentSkillSynergies(skills);
  }
}
