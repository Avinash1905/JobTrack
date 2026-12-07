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
  CandidateProfileEngine,
  computeImpactStrengthScore,
  normalizeSkillKey,
  parseJsonArraySafe,
} from './candidate-profiles.engine.js';
import type {
  CareerPreferencesRow,
  CreateImpactBody,
  CreateVariantBody,
  CreateWorkSampleBody,
  ImpactHighlightRow,
  ProfileAuditReport,
  ProfileVariantRow,
  SkillMatrixRow,
  UpdateVariantBody,
  UpsertPreferencesBody,
  UpsertSkillBody,
  WorkSampleRow,
} from './candidate-profiles.types.js';

export class CandidateProfilesService {
  private readonly db: DatabaseConnection;
  private readonly engine = new CandidateProfileEngine();

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  listVariants(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<ProfileVariantRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_profile_variants
       WHERE user_id = ?
       ORDER BY is_default DESC, updated_at DESC;`,
      [principal.userId]
    );
    return rows.map((r) => this.mapVariant(r));
  }

  createVariant(principal: AuthPrincipal, body: CreateVariantBody): Record<string, unknown> {
    const id = generateSortableId('prf');
    const now = nowIso();
    const shareToken = body.visibility === 'public_link' ? generateSortableId('drv') : null;

    this.db.withTransaction((conn) => {
      if (body.isDefault) {
        conn.run(
          `UPDATE candidate_profile_variants SET is_default = 0, updated_at = ? WHERE user_id = ?;`,
          [now, principal.userId]
        );
      }

      conn.run(
        `INSERT INTO candidate_profile_variants (
           id, user_id, profile_id, variant_name, target_role_family, target_seniority,
           headline, elevator_pitch, highlighted_skills_json, featured_project_ids_json,
           is_default, visibility, share_token, completeness_score, created_at, updated_at
         ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?);`,
        [
          id,
          principal.userId,
          sanitizePlainTextField(body.variantName, 100),
          sanitizePlainTextField(body.targetRoleFamily, 80),
          body.targetSeniority,
          sanitizePlainTextField(body.headline, 200),
          sanitizePlainTextField(body.elevatorPitch, 2000),
          JSON.stringify(body.highlightedSkills),
          JSON.stringify(body.featuredProjectIds),
          body.isDefault ? 1 : 0,
          body.visibility,
          shareToken,
          now,
          now,
        ]
      );
    });

    const created = this.db.get<ProfileVariantRow>(
      `SELECT * FROM candidate_profile_variants WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!created) throw new NotFoundError('CandidateProfileVariant', id);
    return this.mapVariant(created);
  }

  updateVariant(
    principal: AuthPrincipal,
    variantId: string,
    patch: UpdateVariantBody
  ): Record<string, unknown> {
    const existing = this.db.get<ProfileVariantRow>(
      `SELECT * FROM candidate_profile_variants WHERE id = ? AND user_id = ?;`,
      [variantId, principal.userId]
    );
    if (!existing) throw new NotFoundError('CandidateProfileVariant', variantId);

    const now = nowIso();
    const nextVisibility = patch.visibility ?? existing.visibility;
    const nextShareToken =
      nextVisibility === 'public_link'
        ? (existing.share_token ?? generateSortableId('drv'))
        : existing.share_token;

    this.db.withTransaction((conn) => {
      if (patch.isDefault === true) {
        conn.run(
          `UPDATE candidate_profile_variants SET is_default = 0, updated_at = ? WHERE user_id = ?;`,
          [now, principal.userId]
        );
      }

      conn.run(
        `UPDATE candidate_profile_variants
         SET variant_name = ?, target_role_family = ?, target_seniority = ?,
             headline = ?, elevator_pitch = ?, highlighted_skills_json = ?,
             featured_project_ids_json = ?, is_default = ?, visibility = ?,
             share_token = ?, updated_at = ?
         WHERE id = ? AND user_id = ?;`,
        [
          patch.variantName
            ? sanitizePlainTextField(patch.variantName, 100)
            : existing.variant_name,
          patch.targetRoleFamily
            ? sanitizePlainTextField(patch.targetRoleFamily, 80)
            : existing.target_role_family,
          patch.targetSeniority ?? existing.target_seniority,
          patch.headline ? sanitizePlainTextField(patch.headline, 200) : existing.headline,
          patch.elevatorPitch
            ? sanitizePlainTextField(patch.elevatorPitch, 2000)
            : existing.elevator_pitch,
          patch.highlightedSkills
            ? JSON.stringify(patch.highlightedSkills)
            : existing.highlighted_skills_json,
          patch.featuredProjectIds
            ? JSON.stringify(patch.featuredProjectIds)
            : existing.featured_project_ids_json,
          patch.isDefault !== undefined ? (patch.isDefault ? 1 : 0) : existing.is_default,
          nextVisibility,
          nextShareToken,
          now,
          variantId,
          principal.userId,
        ]
      );
    });

    const updated = this.db.get<ProfileVariantRow>(
      `SELECT * FROM candidate_profile_variants WHERE id = ? AND user_id = ?;`,
      [variantId, principal.userId]
    );
    if (!updated) throw new NotFoundError('CandidateProfileVariant', variantId);
    return this.mapVariant(updated);
  }

  deleteVariant(principal: AuthPrincipal, variantId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM candidate_profile_variants WHERE id = ? AND user_id = ?;`,
      [variantId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('CandidateProfileVariant', variantId);
    return { deleted: true, id: variantId };
  }

  listSkills(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<SkillMatrixRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_skill_matrix
       WHERE user_id = ?
       ORDER BY is_primary DESC, proficiency_level DESC, years_used DESC;`,
      [principal.userId]
    );
    return rows.map((r) => this.mapSkill(r));
  }

  upsertSkill(principal: AuthPrincipal, body: UpsertSkillBody): Record<string, unknown> {
    const normalizedKey = normalizeSkillKey(body.skillName);
    if (!normalizedKey) {
      throw new ValidationError('Skill name must contain alphanumeric characters');
    }

    const id = generateSortableId('skl');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(body.skillName, 60);
    const cleanNotes = sanitizePlainTextField(body.notes, 1000);

    this.db.run(
      `INSERT INTO candidate_skill_matrix (
         id, user_id, skill_name, normalized_key, category, proficiency_level,
         years_used, last_used_year, is_primary, evidence_count, evidence_urls_json,
         verification_status, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, normalized_key) DO UPDATE SET
         skill_name = excluded.skill_name,
         category = excluded.category,
         proficiency_level = excluded.proficiency_level,
         years_used = excluded.years_used,
         last_used_year = excluded.last_used_year,
         is_primary = excluded.is_primary,
         evidence_count = excluded.evidence_count,
         evidence_urls_json = excluded.evidence_urls_json,
         verification_status = excluded.verification_status,
         notes = excluded.notes,
         updated_at = excluded.updated_at;`,
      [
        id,
        principal.userId,
        cleanName,
        normalizedKey,
        body.category,
        body.proficiencyLevel,
        body.yearsUsed,
        body.lastUsedYear,
        body.isPrimary ? 1 : 0,
        body.evidenceUrls.length,
        JSON.stringify(body.evidenceUrls),
        body.verificationStatus,
        cleanNotes,
        now,
        now,
      ]
    );

    const row = this.db.get<SkillMatrixRow>(
      `SELECT * FROM candidate_skill_matrix WHERE user_id = ? AND normalized_key = ?;`,
      [principal.userId, normalizedKey]
    );
    if (!row) throw new NotFoundError('CandidateSkillMatrix', normalizedKey);
    return this.mapSkill(row);
  }

  deleteSkill(principal: AuthPrincipal, skillId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM candidate_skill_matrix WHERE id = ? AND user_id = ?;`,
      [skillId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('CandidateSkillMatrix', skillId);
    return { deleted: true, id: skillId };
  }

  listImpacts(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<ImpactHighlightRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_impact_highlights
       WHERE user_id = ?
       ORDER BY is_pinned DESC, impact_score DESC, created_at DESC;`,
      [principal.userId]
    );
    return rows.map((r) => this.mapImpact(r));
  }

  createImpact(principal: AuthPrincipal, body: CreateImpactBody): Record<string, unknown> {
    const id = generateSortableId('rmp');
    const now = nowIso();
    const cleanHeadline = sanitizePlainTextField(body.headline, 220);
    const cleanSituation = sanitizePlainTextField(body.situation, 1000);
    const cleanAction = sanitizePlainTextField(body.actionTaken, 1500);
    const cleanOutcome = sanitizePlainTextField(body.quantifiedOutcome, 300);
    const impactScore = computeImpactStrengthScore({
      headline: cleanHeadline,
      situation: cleanSituation,
      actionTaken: cleanAction,
      quantifiedOutcome: cleanOutcome,
      metricValue: body.metricValue ?? null,
      skillsCount: body.skills.length,
    });

    this.db.run(
      `INSERT INTO candidate_impact_highlights (
         id, user_id, variant_id, company_or_org, role_title, timeframe_label,
         category, headline, situation, action_taken, quantified_outcome,
         metric_value, metric_unit, skills_json, impact_score, is_pinned,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        body.variantId ?? null,
        sanitizePlainTextField(body.companyOrOrg, 120),
        sanitizePlainTextField(body.roleTitle, 120),
        sanitizePlainTextField(body.timeframeLabel, 60),
        body.category,
        cleanHeadline,
        cleanSituation,
        cleanAction,
        cleanOutcome,
        body.metricValue ?? null,
        body.metricUnit ?? null,
        JSON.stringify(body.skills),
        impactScore,
        body.isPinned ? 1 : 0,
        now,
        now,
      ]
    );

    const row = this.db.get<ImpactHighlightRow>(
      `SELECT * FROM candidate_impact_highlights WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!row) throw new NotFoundError('CandidateImpactHighlight', id);
    return this.mapImpact(row);
  }

  deleteImpact(principal: AuthPrincipal, impactId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM candidate_impact_highlights WHERE id = ? AND user_id = ?;`,
      [impactId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('CandidateImpactHighlight', impactId);
    return { deleted: true, id: impactId };
  }

  listWorkSamples(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<WorkSampleRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_work_samples
       WHERE user_id = ?
       ORDER BY featured DESC, updated_at DESC;`,
      [principal.userId]
    );
    return rows.map((r) => this.mapWorkSample(r));
  }

  createWorkSample(principal: AuthPrincipal, body: CreateWorkSampleBody): Record<string, unknown> {
    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT INTO candidate_work_samples (
         id, user_id, title, sample_type, summary, artifact_url, repo_url,
         tech_stack_json, complexity_tier, featured, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.title, 140),
        body.sampleType,
        sanitizePlainTextField(body.summary, 1500),
        sanitizePlainTextField(body.artifactUrl, 500),
        body.repoUrl ? sanitizePlainTextField(body.repoUrl, 500) : null,
        JSON.stringify(body.techStack),
        body.complexityTier,
        body.featured ? 1 : 0,
        now,
        now,
      ]
    );

    const row = this.db.get<WorkSampleRow>(
      `SELECT * FROM candidate_work_samples WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!row) throw new NotFoundError('CandidateWorkSample', id);
    return this.mapWorkSample(row);
  }

  upsertPreferences(principal: AuthPrincipal, body: UpsertPreferencesBody): Record<string, unknown> {
    const now = nowIso();
    this.db.run(
      `INSERT INTO candidate_career_preferences (
         user_id, work_authorization, requires_sponsorship, notice_period_days,
         earliest_start_date, preferred_work_modes_json, preferred_hubs_json,
         relocation_willingness, target_base_min_usd, target_total_comp_usd,
         equity_preference, company_stage_prefs_json, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         work_authorization = excluded.work_authorization,
         requires_sponsorship = excluded.requires_sponsorship,
         notice_period_days = excluded.notice_period_days,
         earliest_start_date = excluded.earliest_start_date,
         preferred_work_modes_json = excluded.preferred_work_modes_json,
         preferred_hubs_json = excluded.preferred_hubs_json,
         relocation_willingness = excluded.relocation_willingness,
         target_base_min_usd = excluded.target_base_min_usd,
         target_total_comp_usd = excluded.target_total_comp_usd,
         equity_preference = excluded.equity_preference,
         company_stage_prefs_json = excluded.company_stage_prefs_json,
         updated_at = excluded.updated_at;`,
      [
        principal.userId,
        sanitizePlainTextField(body.workAuthorization, 100),
        body.requiresSponsorship ? 1 : 0,
        body.noticePeriodDays,
        body.earliestStartDate ?? null,
        JSON.stringify(body.preferredWorkModes),
        JSON.stringify(body.preferredHubs),
        body.relocationWillingness,
        body.targetBaseMinUsd ?? null,
        body.targetTotalCompUsd ?? null,
        body.equityPreference,
        JSON.stringify(body.companyStagePrefs),
        now,
      ]
    );

    const row = this.db.get<CareerPreferencesRow>(
      `SELECT * FROM candidate_career_preferences WHERE user_id = ?;`,
      [principal.userId]
    );
    if (!row) throw new NotFoundError('CandidateCareerPreferences', principal.userId);
    return this.mapPreferences(row);
  }

  getPreferences(principal: AuthPrincipal): Record<string, unknown> | null {
    const row = this.db.get<CareerPreferencesRow>(
      `SELECT * FROM candidate_career_preferences WHERE user_id = ?;`,
      [principal.userId]
    );
    return row ? this.mapPreferences(row) : null;
  }

  runProfileAudit(principal: AuthPrincipal, variantId?: string): ProfileAuditReport {
    const variant = variantId
      ? this.db.get<ProfileVariantRow>(
          `SELECT * FROM candidate_profile_variants WHERE id = ? AND user_id = ?;`,
          [variantId, principal.userId]
        )
      : this.db.get<ProfileVariantRow>(
          `SELECT * FROM candidate_profile_variants WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC LIMIT 1;`,
          [principal.userId]
        );

    const skills = this.db.all<SkillMatrixRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_skill_matrix WHERE user_id = ?;`,
      [principal.userId]
    );
    const impacts = this.db.all<ImpactHighlightRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_impact_highlights WHERE user_id = ?;`,
      [principal.userId]
    );
    const samples = this.db.all<WorkSampleRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_work_samples WHERE user_id = ?;`,
      [principal.userId]
    );
    const preferences =
      this.db.get<CareerPreferencesRow>(
        `SELECT * FROM candidate_career_preferences WHERE user_id = ?;`,
        [principal.userId]
      ) ?? null;

    const report = this.engine.evaluateProfileAudit({
      variant: variant ?? null,
      skills,
      impacts,
      samples,
      preferences,
    });

    const auditId = generateSortableId('aud');
    const now = nowIso();

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO candidate_profile_audits (
           id, user_id, variant_id, completeness_score, calibrated_level,
           evidence_coverage_pct, quantification_rate_pct, dimension_scores_json,
           recommendations_json, audited_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          auditId,
          principal.userId,
          variant?.id ?? null,
          report.completenessScore,
          report.calibratedLevel,
          report.evidenceCoveragePct,
          report.quantificationRatePct,
          JSON.stringify(report.dimensionScores),
          JSON.stringify(report.recommendations),
          now,
        ]
      );

      if (variant) {
        conn.run(
          `UPDATE candidate_profile_variants SET completeness_score = ?, updated_at = ? WHERE id = ?;`,
          [report.completenessScore, now, variant.id]
        );
      }
    });

    return report;
  }

  exportDossierJson(principal: AuthPrincipal): Record<string, unknown> {
    const variants = this.listVariants(principal);
    const skills = this.listSkills(principal);
    const impacts = this.listImpacts(principal);
    const workSamples = this.listWorkSamples(principal);
    const preferences = this.getPreferences(principal);
    const audit = this.runProfileAudit(principal);

    return {
      exportedAt: nowIso(),
      userId: principal.userId,
      audit,
      variants,
      skills,
      impacts,
      workSamples,
      preferences,
    };
  }

  evaluateRoleFit(
    principal: AuthPrincipal,
    targetRoleFamily: string,
    targetSeniority: 'intern' | 'entry' | 'associate' | 'mid' | 'senior' | 'staff' | 'principal' | 'executive'
  ): Record<string, unknown> {
    const skills = this.db.all<SkillMatrixRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_skill_matrix WHERE user_id = ?;`,
      [principal.userId]
    );
    const impacts = this.db.all<ImpactHighlightRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_impact_highlights WHERE user_id = ?;`,
      [principal.userId]
    );
    const samples = this.db.all<WorkSampleRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_work_samples WHERE user_id = ?;`,
      [principal.userId]
    );
    return this.engine.evaluateRoleFit({
      targetRoleFamily,
      targetSeniority,
      skills,
      impacts,
      samples,
    });
  }

  exportMarkdownDossier(principal: AuthPrincipal, variantId?: string): string {
    const variant = variantId
      ? this.db.get<ProfileVariantRow>(
          `SELECT * FROM candidate_profile_variants WHERE id = ? AND user_id = ?;`,
          [variantId, principal.userId]
        )
      : this.db.get<ProfileVariantRow>(
          `SELECT * FROM candidate_profile_variants WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC LIMIT 1;`,
          [principal.userId]
        );
    const skills = this.db.all<SkillMatrixRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_skill_matrix WHERE user_id = ? ORDER BY is_primary DESC, proficiency_level DESC;`,
      [principal.userId]
    );
    const impacts = this.db.all<ImpactHighlightRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_impact_highlights WHERE user_id = ? ORDER BY is_pinned DESC, impact_score DESC;`,
      [principal.userId]
    );
    const samples = this.db.all<WorkSampleRow & Record<string, SqlParam>>(
      `SELECT * FROM candidate_work_samples WHERE user_id = ? ORDER BY featured DESC;`,
      [principal.userId]
    );
    const preferences =
      this.db.get<CareerPreferencesRow>(
        `SELECT * FROM candidate_career_preferences WHERE user_id = ?;`,
        [principal.userId]
      ) ?? null;

    return this.engine.buildMarkdownDossier({
      variant: variant ?? null,
      skills,
      impacts,
      samples,
      preferences,
    });
  }

  private mapVariant(row: ProfileVariantRow): Record<string, unknown> {
    return {
      id: row.id,
      variantName: row.variant_name,
      targetRoleFamily: row.target_role_family,
      targetSeniority: row.target_seniority,
      headline: row.headline,
      elevatorPitch: row.elevator_pitch,
      highlightedSkills: parseJsonArraySafe(row.highlighted_skills_json),
      featuredProjectIds: parseJsonArraySafe(row.featured_project_ids_json),
      isDefault: row.is_default === 1,
      visibility: row.visibility,
      shareToken: row.share_token,
      completenessScore: row.completeness_score,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapSkill(row: SkillMatrixRow): Record<string, unknown> {
    return {
      id: row.id,
      skillName: row.skill_name,
      normalizedKey: row.normalized_key,
      category: row.category,
      proficiencyLevel: row.proficiency_level,
      yearsUsed: row.years_used,
      lastUsedYear: row.last_used_year,
      isPrimary: row.is_primary === 1,
      evidenceCount: row.evidence_count,
      evidenceUrls: parseJsonArraySafe(row.evidence_urls_json),
      verificationStatus: row.verification_status,
      notes: row.notes,
      updatedAt: row.updated_at,
    };
  }

  private mapImpact(row: ImpactHighlightRow): Record<string, unknown> {
    return {
      id: row.id,
      variantId: row.variant_id,
      companyOrOrg: row.company_or_org,
      roleTitle: row.role_title,
      timeframeLabel: row.timeframe_label,
      category: row.category,
      headline: row.headline,
      situation: row.situation,
      actionTaken: row.action_taken,
      quantifiedOutcome: row.quantified_outcome,
      metricValue: row.metric_value,
      metricUnit: row.metric_unit,
      skills: parseJsonArraySafe(row.skills_json),
      impactScore: row.impact_score,
      isPinned: row.is_pinned === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapWorkSample(row: WorkSampleRow): Record<string, unknown> {
    return {
      id: row.id,
      title: row.title,
      sampleType: row.sample_type,
      summary: row.summary,
      artifactUrl: row.artifact_url,
      repoUrl: row.repo_url,
      techStack: parseJsonArraySafe(row.tech_stack_json),
      complexityTier: row.complexity_tier,
      featured: row.featured === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapPreferences(row: CareerPreferencesRow): Record<string, unknown> {
    return {
      workAuthorization: row.work_authorization,
      requiresSponsorship: row.requires_sponsorship === 1,
      noticePeriodDays: row.notice_period_days,
      earliestStartDate: row.earliest_start_date,
      preferredWorkModes: parseJsonArraySafe(row.preferred_work_modes_json),
      preferredHubs: parseJsonArraySafe(row.preferred_hubs_json),
      relocationWillingness: row.relocation_willingness,
      targetBaseMinUsd: row.target_base_min_usd,
      targetTotalCompUsd: row.target_total_comp_usd,
      equityPreference: row.equity_preference,
      companyStagePrefs: parseJsonArraySafe(row.company_stage_prefs_json),
      updatedAt: row.updated_at,
    };
  }
}
