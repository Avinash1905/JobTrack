import {
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  compareProfilesForTargetJob,
  computeMatchingQualityTelemetry,
  evaluateHybridJobMatch,
  recalibrateWeightsFromFeedback,
} from './smart-matching.engine.js';
import type {
  CompareProfilesForJobInputSchema,
  CreateMatchAlertRuleInputSchema,
  CreateMatchProfileInputSchema,
  JobSpecInputSchema,
  MatchingAlertRuleRow,
  MatchingEvaluationRow,
  MatchingFeedbackRow,
  MatchingProfileRow,
  RecordMatchFeedbackInputSchema,
  SaveWeightPresetInputSchema,
  ScoreBatchJobsInputSchema,
  SeniorityLevel,
} from './smart-matching.types.js';
import type { z } from 'zod';

function parseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

interface DbJobRow {
  id: string;
  company_name: string;
  title: string;
  location: string;
  work_mode: 'remote' | 'hybrid' | 'onsite';
  experience_level: SeniorityLevel;
  normalized_annual_min: number | null;
  normalized_annual_max: number | null;
  skills_json: string;
  description: string;
}

export class SmartMatchingService {
  constructor(private readonly db: DatabaseConnection) {}

  private getProfileOrThrow(principal: AuthPrincipal, profileId: string): MatchingProfileRow {
    const row = this.db.get<MatchingProfileRow>(
      'SELECT * FROM matching_candidate_profiles_v2 WHERE id = ?;',
      [profileId]
    );
    if (!row) {
      throw new NotFoundError('MatchingProfile', profileId);
    }
    if (principal.role !== 'admin' && row.user_id !== principal.userId) {
      throw new NotFoundError('MatchingProfile', profileId);
    }
    return row;
  }

  private formatProfile(row: MatchingProfileRow) {
    return {
      id: row.id,
      profileLabel: row.profile_label,
      targetTitles: parseArray(row.target_titles_json),
      mustHaveSkills: parseArray(row.must_have_skills_json),
      niceToHaveSkills: parseArray(row.nice_to_have_skills_json),
      preferredWorkModes: parseArray(row.preferred_work_modes_json),
      targetLocations: parseArray(row.target_locations_json),
      minBaseSalary: row.min_base_salary,
      currency: row.currency,
      experienceYears: row.experience_years,
      targetLevel: row.target_level,
      resumeSummaryText: row.resume_summary_text,
      weights: {
        skills: row.weight_skills,
        text: row.weight_text,
        salary: row.weight_salary,
        location: row.weight_location,
        level: row.weight_level,
      },
      isActive: row.is_active === 1,
      updatedAt: row.updated_at,
    };
  }

  createProfile(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateMatchProfileInputSchema>
  ) {
    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT INTO matching_candidate_profiles_v2 (
        id, user_id, profile_label, target_titles_json, must_have_skills_json,
        nice_to_have_skills_json, preferred_work_modes_json, target_locations_json,
        min_base_salary, currency, experience_years, target_level, resume_summary_text,
        weight_skills, weight_text, weight_salary, weight_location, weight_level,
        is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.profileLabel, 120),
        JSON.stringify(input.targetTitles),
        JSON.stringify(input.mustHaveSkills),
        JSON.stringify(input.niceToHaveSkills),
        JSON.stringify(input.preferredWorkModes),
        JSON.stringify(input.targetLocations),
        input.minBaseSalary,
        input.currency,
        input.experienceYears,
        input.targetLevel,
        sanitizePlainTextField(input.resumeSummaryText, 20000),
        input.weightSkills,
        input.weightText,
        input.weightSalary,
        input.weightLocation,
        input.weightLevel,
        now,
        now,
      ]
    );

    return this.formatProfile(this.getProfileOrThrow(principal, id));
  }

  listProfiles(principal: AuthPrincipal) {
    const rows = this.db.all<MatchingProfileRow>(
      'SELECT * FROM matching_candidate_profiles_v2 WHERE user_id = ? ORDER BY updated_at DESC;',
      [principal.userId]
    );
    return rows.map((r) => this.formatProfile(r));
  }

  scoreJobBatch(
    principal: AuthPrincipal,
    input: z.infer<typeof ScoreBatchJobsInputSchema>
  ) {
    const profile = this.getProfileOrThrow(principal, input.profileId);
    const now = nowIso();

    const evaluated = input.jobs.map((job) => {
      const result = evaluateHybridJobMatch(profile, job);
      let evaluationId: string | null = null;
      if (input.persistRuns) {
        evaluationId = generateSortableId('evt');
        this.db.run(
          `INSERT INTO matching_evaluation_runs_v2 (
            id, user_id, profile_id, job_id, company_name, job_title,
            overall_score, skill_score, lexical_bm25_score, salary_fit_score,
            location_fit_score, seniority_fit_score, matched_skills_json,
            missing_must_have_json, missing_nice_to_have_json, explanation_json,
            recommendation_band, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            evaluationId,
            principal.userId,
            profile.id,
            result.jobId,
            sanitizePlainTextField(result.companyName, 140),
            sanitizePlainTextField(result.jobTitle, 160),
            result.overallScore,
            result.skillScore,
            result.lexicalBm25Score,
            result.salaryFitScore,
            result.locationFitScore,
            result.seniorityFitScore,
            JSON.stringify(result.matchedSkills),
            JSON.stringify(result.missingMustHave),
            JSON.stringify(result.missingNiceToHave),
            JSON.stringify(result.explanations),
            result.recommendationBand,
            now,
          ]
        );
      }
      return {
        evaluationId,
        ...result,
      };
    });

    evaluated.sort((a, b) => b.overallScore - a.overallScore);
    return evaluated;
  }

  rankOpenJobsFromCatalog(principal: AuthPrincipal, profileId: string, limit = 25) {
    const profile = this.getProfileOrThrow(principal, profileId);
    const safeLimit = Math.max(1, Math.min(100, limit));
    const openJobs = this.db.all<DbJobRow>(
      `SELECT id, company_name, title, location, work_mode, experience_level,
              normalized_annual_min, normalized_annual_max, skills_json, description
       FROM jobs
       WHERE status = 'open'
       ORDER BY published_at DESC
       LIMIT ?;`,
      [safeLimit]
    );

    const jobInputs: Array<z.infer<typeof JobSpecInputSchema>> = openJobs.map((j) => ({
      jobId: j.id,
      companyName: j.company_name,
      jobTitle: j.title,
      location: j.location,
      workMode: j.work_mode,
      experienceLevel: j.experience_level,
      salaryMin: j.normalized_annual_min,
      salaryMax: j.normalized_annual_max,
      requiredSkills: parseArray(j.skills_json),
      niceToHaveSkills: [],
      description: j.description,
    }));

    return jobInputs
      .map((job) => evaluateHybridJobMatch(profile, job))
      .sort((a, b) => b.overallScore - a.overallScore);
  }

  recordFeedback(
    principal: AuthPrincipal,
    input: z.infer<typeof RecordMatchFeedbackInputSchema>
  ) {
    const id = generateSortableId('evt');
    const now = nowIso();
    this.db.run(
      `INSERT INTO matching_feedback_signals_v2 (
        id, user_id, evaluation_id, job_id, signal_type, reason_code, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        input.evaluationId ?? null,
        input.jobId ?? null,
        input.signalType,
        sanitizePlainTextField(input.reasonCode, 80),
        sanitizePlainTextField(input.notes, 2000),
        now,
      ]
    );
    return { feedbackId: id, signalType: input.signalType, createdAt: now };
  }

  getCalibrationInsights(principal: AuthPrincipal, profileId: string) {
    const profile = this.getProfileOrThrow(principal, profileId);
    const feedback = this.db.all<MatchingFeedbackRow>(
      'SELECT * FROM matching_feedback_signals_v2 WHERE user_id = ? ORDER BY created_at DESC LIMIT 100;',
      [principal.userId]
    );
    const evals = this.db.all<MatchingEvaluationRow>(
      'SELECT * FROM matching_evaluation_runs_v2 WHERE profile_id = ? ORDER BY created_at DESC LIMIT 200;',
      [profileId]
    );
    const evalMap = new Map<string, MatchingEvaluationRow>();
    for (const e of evals) evalMap.set(e.id, e);

    return recalibrateWeightsFromFeedback(profile, feedback, evalMap);
  }

  listRecentEvaluations(principal: AuthPrincipal, profileId?: string) {
    const rows = profileId
      ? this.db.all<MatchingEvaluationRow>(
          `SELECT * FROM matching_evaluation_runs_v2
           WHERE user_id = ? AND profile_id = ?
           ORDER BY overall_score DESC, created_at DESC LIMIT 50;`,
          [principal.userId, profileId]
        )
      : this.db.all<MatchingEvaluationRow>(
          `SELECT * FROM matching_evaluation_runs_v2
           WHERE user_id = ?
           ORDER BY overall_score DESC, created_at DESC LIMIT 50;`,
          [principal.userId]
        );

    return rows.map((r) => ({
      id: r.id,
      profileId: r.profile_id,
      jobId: r.job_id,
      companyName: r.company_name,
      jobTitle: r.job_title,
      overallScore: r.overall_score,
      skillScore: r.skill_score,
      lexicalBm25Score: r.lexical_bm25_score,
      salaryFitScore: r.salary_fit_score,
      locationFitScore: r.location_fit_score,
      seniorityFitScore: r.seniority_fit_score,
      matchedSkills: parseArray(r.matched_skills_json),
      missingMustHave: parseArray(r.missing_must_have_json),
      recommendationBand: r.recommendation_band,
      createdAt: r.created_at,
    }));
  }

  exportEvaluationsCsv(principal: AuthPrincipal, profileId?: string): string {
    const evals = this.listRecentEvaluations(principal, profileId);
    const lines = [
      'Company,JobTitle,OverallScore,SkillScore,LexicalScore,SalaryScore,LocationScore,SeniorityScore,Band',
    ];
    for (const e of evals) {
      lines.push(
        `"${e.companyName}","${e.jobTitle}",${e.overallScore},${e.skillScore},${e.lexicalBm25Score},${e.salaryFitScore},${e.locationFitScore},${e.seniorityFitScore},${e.recommendationBand}`
      );
    }
    return lines.join('\n');
  }

  compareProfiles(
    principal: AuthPrincipal,
    input: z.infer<typeof CompareProfilesForJobInputSchema>
  ) {
    const profiles = input.profileIds.map((id) => this.getProfileOrThrow(principal, id));
    return compareProfilesForTargetJob(profiles, input.job);
  }

  createAlertRule(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateMatchAlertRuleInputSchema>
  ) {
    this.getProfileOrThrow(principal, input.profileId);
    const id = generateSortableId('ntf');
    const now = nowIso();
    this.db.run(
      `INSERT INTO matching_alert_rules_v2 (
        id, user_id, profile_id, rule_name, min_overall_score, required_band,
        work_modes_json, frequency, is_enabled, last_triggered_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?);`,
      [
        id,
        principal.userId,
        input.profileId,
        sanitizePlainTextField(input.ruleName, 120),
        input.minOverallScore,
        input.requiredBand,
        JSON.stringify(input.workModes),
        input.frequency,
        now,
      ]
    );
    return this.db.get<MatchingAlertRuleRow>(
      'SELECT * FROM matching_alert_rules_v2 WHERE id = ?;',
      [id]
    );
  }

  listAlertRules(principal: AuthPrincipal) {
    return this.db.all<MatchingAlertRuleRow>(
      'SELECT * FROM matching_alert_rules_v2 WHERE user_id = ? ORDER BY created_at DESC;',
      [principal.userId]
    );
  }

  saveWeightPreset(
    principal: AuthPrincipal,
    input: z.infer<typeof SaveWeightPresetInputSchema>
  ) {
    const id = generateSortableId('prf');
    const now = nowIso();
    this.db.run(
      `INSERT INTO matching_weight_presets_v2 (
        id, user_id, preset_name, weight_skills, weight_text, weight_salary,
        weight_location, weight_level, is_default, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, preset_name) DO UPDATE SET
        weight_skills = excluded.weight_skills,
        weight_text = excluded.weight_text,
        weight_salary = excluded.weight_salary,
        weight_location = excluded.weight_location,
        weight_level = excluded.weight_level,
        is_default = excluded.is_default;`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.presetName, 80),
        input.weightSkills,
        input.weightText,
        input.weightSalary,
        input.weightLocation,
        input.weightLevel,
        input.isDefault ? 1 : 0,
        now,
      ]
    );
    return { presetName: input.presetName, savedAt: now };
  }

  getQualityTelemetry(principal: AuthPrincipal) {
    const evals = this.db.all<MatchingEvaluationRow>(
      'SELECT * FROM matching_evaluation_runs_v2 WHERE user_id = ? ORDER BY created_at DESC LIMIT 200;',
      [principal.userId]
    );
    const feedback = this.db.all<MatchingFeedbackRow>(
      'SELECT * FROM matching_feedback_signals_v2 WHERE user_id = ? ORDER BY created_at DESC LIMIT 200;',
      [principal.userId]
    );
    return computeMatchingQualityTelemetry(evals, feedback);
  }
}
