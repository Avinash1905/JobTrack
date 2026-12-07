import type {
  CareerPreferencesRow,
  ImpactHighlightRow,
  ProfileAuditReport,
  ProfileVariantRow,
  SeniorityTier,
  SkillCategory,
  SkillMatrixRow,
  WorkSampleRow,
} from './candidate-profiles.types.js';

interface CalibrationBand {
  level: SeniorityTier;
  minYears: number;
  minPrimarySkills: number;
  minVerifiedSkills: number;
  minQuantifiedImpacts: number;
  minWorkSamples: number;
}

const CALIBRATION_BANDS: readonly CalibrationBand[] = [
  { level: 'entry', minYears: 0, minPrimarySkills: 2, minVerifiedSkills: 0, minQuantifiedImpacts: 1, minWorkSamples: 0 },
  { level: 'associate', minYears: 1.5, minPrimarySkills: 3, minVerifiedSkills: 1, minQuantifiedImpacts: 2, minWorkSamples: 1 },
  { level: 'mid', minYears: 3, minPrimarySkills: 5, minVerifiedSkills: 2, minQuantifiedImpacts: 3, minWorkSamples: 2 },
  { level: 'senior', minYears: 5, minPrimarySkills: 6, minVerifiedSkills: 4, minQuantifiedImpacts: 4, minWorkSamples: 3 },
  { level: 'staff', minYears: 8, minPrimarySkills: 8, minVerifiedSkills: 6, minQuantifiedImpacts: 6, minWorkSamples: 4 },
  { level: 'principal', minYears: 11, minPrimarySkills: 10, minVerifiedSkills: 8, minQuantifiedImpacts: 8, minWorkSamples: 5 },
];

export function parseJsonArraySafe(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

export function normalizeSkillKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9.+# -]/g, '');
}

export function computeImpactStrengthScore(input: {
  headline: string;
  situation: string;
  actionTaken: string;
  quantifiedOutcome: string;
  metricValue: number | null;
  skillsCount: number;
}): number {
  let score = 20;
  if (input.headline.trim().length >= 20) score += 15;
  if (input.situation.trim().length >= 25) score += 12;
  if (input.actionTaken.trim().length >= 35) score += 18;
  if (input.metricValue !== null) {
    score += 20;
  } else if (/\d+(?:\.\d+)?%|\$\d+|\d+x|\d+\s*(?:ms|s|hrs|users|rps)/i.test(input.quantifiedOutcome)) {
    score += 16;
  }
  score += Math.min(15, input.skillsCount * 3);
  return Math.min(100, score);
}

export class CandidateProfileEngine {
  evaluateProfileAudit(params: {
    variant: ProfileVariantRow | null;
    skills: readonly SkillMatrixRow[];
    impacts: readonly ImpactHighlightRow[];
    samples: readonly WorkSampleRow[];
    preferences: CareerPreferencesRow | null;
  }): ProfileAuditReport {
    const { variant, skills, impacts, samples, preferences } = params;

    const categoryBreakdown: Record<SkillCategory, number> = {
      language: 0,
      framework: 0,
      database: 0,
      cloud: 0,
      architecture: 0,
      tooling: 0,
      ml_ai: 0,
      leadership: 0,
      domain: 0,
    };

    let maxYearsUsed = 0;
    let primarySkillsCount = 0;
    let verifiedSkillsCount = 0;

    for (const skill of skills) {
      categoryBreakdown[skill.category] += 1;
      if (skill.years_used > maxYearsUsed) maxYearsUsed = skill.years_used;
      if (skill.is_primary === 1) primarySkillsCount += 1;
      if (skill.verification_status !== 'self_attested' || skill.evidence_count > 0) {
        verifiedSkillsCount += 1;
      }
    }

    let quantifiedImpactsCount = 0;
    for (const impact of impacts) {
      if (
        impact.metric_value !== null ||
        /\d+(?:\.\d+)?%|\$\d+|\d+x/i.test(impact.quantified_outcome)
      ) {
        quantifiedImpactsCount += 1;
      }
    }

    const identityPitch = variant
      ? Math.min(
          15,
          (variant.headline.trim().length >= 15 ? 7 : 3) +
            (variant.elevator_pitch.trim().length >= 60 ? 8 : 3)
        )
      : 0;

    const skillDepth = Math.min(20, skills.length * 2 + Math.min(6, primarySkillsCount));
    const evidenceCoveragePct =
      skills.length > 0 ? Math.round((verifiedSkillsCount / skills.length) * 1000) / 10 : 0;
    const verifiedEvidence = Math.min(20, Math.round((evidenceCoveragePct / 100) * 20));

    const quantificationRatePct =
      impacts.length > 0 ? Math.round((quantifiedImpactsCount / impacts.length) * 1000) / 10 : 0;
    const impactMetrics = Math.min(25, quantifiedImpactsCount * 5 + Math.min(5, impacts.length));
    const workSamples = Math.min(10, samples.length * 3 + (samples.some((s) => s.featured === 1) ? 1 : 0));
    const preferencesScore = preferences
      ? (preferences.work_authorization ? 4 : 0) +
        (preferences.target_total_comp_usd ? 3 : 1) +
        (parseJsonArraySafe(preferences.preferred_work_modes_json).length > 0 ? 3 : 0)
      : 0;

    const completenessScore = Math.min(
      100,
      identityPitch + skillDepth + verifiedEvidence + impactMetrics + workSamples + preferencesScore
    );

    let calibratedLevel: SeniorityTier = 'entry';
    let bandIdx = 0;
    for (let i = 0; i < CALIBRATION_BANDS.length; i += 1) {
      const band = CALIBRATION_BANDS[i];
      if (!band) continue;
      if (
        maxYearsUsed >= band.minYears &&
        primarySkillsCount >= band.minPrimarySkills &&
        verifiedSkillsCount >= band.minVerifiedSkills &&
        quantifiedImpactsCount >= band.minQuantifiedImpacts &&
        samples.length >= band.minWorkSamples
      ) {
        calibratedLevel = band.level;
        bandIdx = i;
      }
    }

    const nextBand = CALIBRATION_BANDS[bandIdx + 1] ?? null;
    const recommendations: string[] = [];

    if (!variant) {
      recommendations.push('Create a targeted role variant with a concise headline and elevator pitch.');
    } else if (variant.elevator_pitch.trim().length < 80) {
      recommendations.push('Expand your elevator pitch to at least 80 characters highlighting domain impact.');
    }

    if (skills.length < 6) {
      recommendations.push('Add at least 6 core skills across languages, infrastructure, and architecture.');
    }
    if (evidenceCoveragePct < 60 && skills.length > 0) {
      recommendations.push('Attach repository or assessment links to push verified skill coverage above 60%.');
    }
    if (quantifiedImpactsCount < 4) {
      recommendations.push('Log at least 4 quantified STAR impact highlights with measurable metrics.');
    }
    if (samples.length < 2) {
      recommendations.push('Add at least 2 architecture docs, benchmarks, or open-source PR work samples.');
    }
    if (!preferences) {
      recommendations.push('Set work authorization, notice period, and target compensation preferences.');
    }
    if (nextBand) {
      if (verifiedSkillsCount < nextBand.minVerifiedSkills) {
        recommendations.push(
          `Verify ${nextBand.minVerifiedSkills - verifiedSkillsCount} additional skills to align with ${nextBand.level} calibration.`
        );
      }
      if (quantifiedImpactsCount < nextBand.minQuantifiedImpacts) {
        recommendations.push(
          `Add ${nextBand.minQuantifiedImpacts - quantifiedImpactsCount} quantified impact stories for ${nextBand.level} readiness.`
        );
      }
    }

    return {
      completenessScore,
      calibratedLevel,
      nextLevel: nextBand ? nextBand.level : null,
      evidenceCoveragePct,
      quantificationRatePct,
      dimensionScores: {
        identityPitch,
        skillDepth,
        verifiedEvidence,
        impactMetrics,
        workSamples,
        preferences: preferencesScore,
      },
      recommendations,
      skillCategoryBreakdown: categoryBreakdown,
    };
  }

  evaluateRoleFit(params: {
    targetRoleFamily: string;
    targetSeniority: SeniorityTier;
    skills: readonly SkillMatrixRow[];
    impacts: readonly ImpactHighlightRow[];
    samples: readonly WorkSampleRow[];
  }): {
    targetRoleFamily: string;
    targetSeniority: SeniorityTier;
    readinessScore: number;
    matchedCoreSkills: string[];
    missingCoreSkills: string[];
    recommendedActions: string[];
  } {
    const roleBenchmarks: Record<string, readonly string[]> = {
      backend_engineering: ['typescript', 'go', 'postgresql', 'kafka', 'kubernetes', 'aws', 'distributed systems'],
      frontend_engineering: ['typescript', 'react', 'css', 'accessibility', 'performance', 'testing', 'graphql'],
      fullstack_engineering: ['typescript', 'react', 'node.js', 'postgresql', 'docker', 'aws', 'testing'],
      ml_ai_engineering: ['python', 'pytorch', 'llm', 'rag', 'sql', 'kubernetes', 'evaluation'],
      platform_sre: ['kubernetes', 'terraform', 'aws', 'prometheus', 'linux', 'go', 'docker'],
      data_engineering: ['python', 'sql', 'spark', 'dbt', 'airflow', 'snowflake', 'kafka'],
    };

    const required = roleBenchmarks[params.targetRoleFamily] ?? roleBenchmarks.backend_engineering ?? [];
    const candidateKeys = new Set(params.skills.map((s) => s.normalized_key.toLowerCase()));
    const matchedCoreSkills: string[] = [];
    const missingCoreSkills: string[] = [];

    for (const reqSkill of required) {
      if (candidateKeys.has(reqSkill)) {
        matchedCoreSkills.push(reqSkill);
      } else {
        missingCoreSkills.push(reqSkill);
      }
    }

    const skillCoverage = required.length > 0 ? matchedCoreSkills.length / required.length : 1;
    const impactBonus = Math.min(20, params.impacts.length * 4);
    const sampleBonus = Math.min(10, params.samples.length * 3);
    const readinessScore = Math.min(100, Math.round(skillCoverage * 70 + impactBonus + sampleBonus));

    const recommendedActions: string[] = [];
    if (missingCoreSkills.length > 0) {
      recommendedActions.push(`Build verified evidence for missing core skills: ${missingCoreSkills.join(', ')}.`);
    }
    if (params.impacts.length < 4) {
      recommendedActions.push('Add quantified STAR impact highlights aligned to this role family.');
    }
    if (params.samples.length < 2) {
      recommendedActions.push('Attach at least 2 architecture docs or production benchmarks.');
    }

    return {
      targetRoleFamily: params.targetRoleFamily,
      targetSeniority: params.targetSeniority,
      readinessScore,
      matchedCoreSkills,
      missingCoreSkills,
      recommendedActions,
    };
  }

  buildMarkdownDossier(params: {
    variant: ProfileVariantRow | null;
    skills: readonly SkillMatrixRow[];
    impacts: readonly ImpactHighlightRow[];
    samples: readonly WorkSampleRow[];
    preferences: CareerPreferencesRow | null;
  }): string {
    const lines: string[] = [];
    lines.push(`# ${params.variant?.variant_name ?? 'Candidate Technical Dossier'}`);
    if (params.variant) {
      lines.push(`**${params.variant.headline}**`);
      lines.push('');
      lines.push(params.variant.elevator_pitch);
      lines.push('');
    }
    lines.push('## Verified Skill Matrix');
    for (const sk of params.skills) {
      lines.push(`- **${sk.skill_name}** (${sk.category}) — Level ${sk.proficiency_level}/5 · ${sk.years_used}y · ${sk.verification_status}`);
    }
    lines.push('');
    lines.push('## Quantified Impact Highlights');
    for (const imp of params.impacts) {
      lines.push(`- **${imp.headline}** (${imp.company_or_org}, ${imp.timeframe_label}) — ${imp.quantified_outcome}`);
    }
    lines.push('');
    lines.push('## Work Samples');
    for (const ws of params.samples) {
      lines.push(`- [${ws.title}](${ws.artifact_url}) (${ws.sample_type}, ${ws.complexity_tier})`);
    }
    if (params.preferences) {
      lines.push('');
      lines.push('## Career & Work Authorization Preferences');
      lines.push(`- Authorization: ${params.preferences.work_authorization}`);
      lines.push(`- Notice Period: ${params.preferences.notice_period_days} days`);
    }
    return lines.join('\n');
  }
}
