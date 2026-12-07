import type {
  CompanyContactRow,
  CompanyCultureReviewRow,
  CompanyDossierRow,
  CompanyInterviewIntelRow,
  CompanyProfileRow,
} from './company-directory.types.js';

function parseJsonList(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

export interface CultureDimensionRollup {
  reviewCount: number;
  overallCultureScore: number;
  autonomyAvg: number;
  workLifeAvg: number;
  compFairnessAvg: number;
  mentorshipAvg: number;
  promotionClarityAvg: number;
  interviewExperienceAvg: number;
  dominantDifficulty: string;
  polarizationAlert: boolean;
}

export interface CompanyTargetComparisonEntry {
  companyId: string;
  companyName: string;
  priorityTier: string;
  fundingStage: string;
  remotePolicy: string;
  desirabilityScore: number;
  techOverlapPct: number;
  matchedSkills: string[];
  missingStackSkills: string[];
  avgCultureScore: number;
  compensationPercentile: number;
  stabilityScore: number;
  researchCompletenessPct: number;
  recommendedAction: string;
}

export interface CompanyInterviewPlaybook {
  companyId: string;
  companyName: string;
  roleFamily: string;
  totalRoundsLogged: number;
  cumulativeLoopPassProbabilityPct: number;
  estimatedPrepHours: number;
  topRecurringTopics: Array<{ topic: string; mentions: number }>;
  roundBreakdown: Array<{
    roundName: string;
    roundFormat: string;
    durationMinutes: number;
    difficultyRating: number;
    passRateEstimate: number;
    topics: string[];
    sampleQuestions: string[];
  }>;
}

export interface FollowUpPriorityItem {
  contactId: string;
  companyId: string;
  companyName: string;
  fullName: string;
  title: string;
  relationshipType: string;
  outreachStatus: string;
  effectiveWarmth: number;
  urgencyScore: number;
  daysOverdue: number;
  nextActionHint: string;
}

export function computeDossierCompletenessPct(
  profile: CompanyProfileRow,
  dossier: CompanyDossierRow | undefined,
  contactsCount: number,
  intelCount: number
): number {
  let pct = 10;
  const stack = parseJsonList(profile.tech_stack_json);
  if (stack.length >= 3) pct += 15;
  if (dossier) {
    if (dossier.mission_summary.trim().length >= 20) pct += 15;
    if (dossier.business_model.trim().length >= 20) pct += 15;
    if (dossier.why_this_company_pitch.trim().length >= 20) pct += 15;
    if (parseJsonList(dossier.target_teams_json).length >= 1) pct += 10;
  }
  if (contactsCount >= 1) pct += 10;
  if (intelCount >= 1) pct += 10;
  return Math.min(100, pct);
}

export function aggregateCultureSignals(
  reviews: readonly CompanyCultureReviewRow[],
  fallbackGlassdoorScore = 4.0
): CultureDimensionRollup {
  if (reviews.length === 0) {
    return {
      reviewCount: 0,
      overallCultureScore: fallbackGlassdoorScore,
      autonomyAvg: fallbackGlassdoorScore,
      workLifeAvg: fallbackGlassdoorScore,
      compFairnessAvg: fallbackGlassdoorScore,
      mentorshipAvg: fallbackGlassdoorScore,
      promotionClarityAvg: fallbackGlassdoorScore,
      interviewExperienceAvg: fallbackGlassdoorScore,
      dominantDifficulty: 'medium',
      polarizationAlert: false,
    };
  }

  let autonomy = 0;
  let wlb = 0;
  let comp = 0;
  let mentor = 0;
  let promo = 0;
  let exp = 0;
  const perReviewMeans: number[] = [];
  const diffCounts = new Map<string, number>();

  for (const r of reviews) {
    autonomy += r.engineering_autonomy;
    wlb += r.work_life_balance;
    comp += r.comp_fairness;
    mentor += r.mentorship_quality;
    promo += r.promotion_clarity;
    exp += r.interview_experience_score;
    perReviewMeans.push(
      (r.engineering_autonomy +
        r.work_life_balance +
        r.comp_fairness +
        r.mentorship_quality +
        r.promotion_clarity) /
        5
    );
    diffCounts.set(r.interview_difficulty, (diffCounts.get(r.interview_difficulty) ?? 0) + 1);
  }

  const n = reviews.length;
  const overall = perReviewMeans.reduce((s, v) => s + v, 0) / n;
  const variance =
    perReviewMeans.reduce((s, v) => s + Math.pow(v - overall, 2), 0) / n;
  const stdDev = Math.sqrt(variance);

  let dominantDifficulty = 'medium';
  let maxDiffCount = -1;
  for (const [diff, cnt] of diffCounts.entries()) {
    if (cnt > maxDiffCount) {
      maxDiffCount = cnt;
      dominantDifficulty = diff;
    }
  }

  return {
    reviewCount: n,
    overallCultureScore: Number(overall.toFixed(2)),
    autonomyAvg: Number((autonomy / n).toFixed(2)),
    workLifeAvg: Number((wlb / n).toFixed(2)),
    compFairnessAvg: Number((comp / n).toFixed(2)),
    mentorshipAvg: Number((mentor / n).toFixed(2)),
    promotionClarityAvg: Number((promo / n).toFixed(2)),
    interviewExperienceAvg: Number((exp / n).toFixed(2)),
    dominantDifficulty,
    polarizationAlert: stdDev >= 1.15 && n >= 2,
  };
}

export function buildCompanyComparisonMatrix(
  companies: readonly CompanyProfileRow[],
  reviewsByCompany: ReadonlyMap<string, readonly CompanyCultureReviewRow[]>,
  candidateSkills: readonly string[],
  preferredRemotePolicy: 'remote_first' | 'hybrid' | 'onsite'
): CompanyTargetComparisonEntry[] {
  const normalizedCandidate = new Set(candidateSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const entries: CompanyTargetComparisonEntry[] = [];

  for (const cmp of companies) {
    const stack = parseJsonList(cmp.tech_stack_json);
    const matchedSkills: string[] = [];
    const missingStackSkills: string[] = [];

    for (const tech of stack) {
      if (normalizedCandidate.has(tech.toLowerCase())) {
        matchedSkills.push(tech);
      } else {
        missingStackSkills.push(tech);
      }
    }

    const techOverlapPct =
      stack.length > 0 ? Math.round((matchedSkills.length / stack.length) * 100) : 50;

    const culture = aggregateCultureSignals(
      reviewsByCompany.get(cmp.id) ?? [],
      cmp.glassdoor_score
    );
    const culturePct = (culture.overallCultureScore / 5) * 100;
    const remoteBonus =
      cmp.remote_policy === preferredRemotePolicy ? 8 : cmp.remote_policy === 'hybrid' ? 3 : 0;

    const desirabilityScore = Number(
      Math.min(
        100,
        culturePct * 0.28 +
          cmp.compensation_percentile * 0.26 +
          cmp.stability_score * 0.22 +
          techOverlapPct * 0.16 +
          remoteBonus
      ).toFixed(1)
    );

    let recommendedAction = 'Keep in active watchlist';
    if (desirabilityScore >= 82 && cmp.research_completeness_pct < 70) {
      recommendedAction = 'High fit — complete research dossier & warm referral outreach';
    } else if (desirabilityScore >= 82) {
      recommendedAction = 'Priority Tier 1 target — trigger application & referral request';
    } else if (missingStackSkills.length >= 3) {
      recommendedAction = `Bridge key stack gaps (${missingStackSkills.slice(0, 2).join(', ')}) before applying`;
    }

    entries.push({
      companyId: cmp.id,
      companyName: cmp.name,
      priorityTier: cmp.priority_tier,
      fundingStage: cmp.funding_stage,
      remotePolicy: cmp.remote_policy,
      desirabilityScore,
      techOverlapPct,
      matchedSkills,
      missingStackSkills,
      avgCultureScore: culture.overallCultureScore,
      compensationPercentile: cmp.compensation_percentile,
      stabilityScore: cmp.stability_score,
      researchCompletenessPct: cmp.research_completeness_pct,
      recommendedAction,
    });
  }

  entries.sort((a, b) => b.desirabilityScore - a.desirabilityScore);
  return entries;
}

export function buildCompanyInterviewPlaybook(
  company: CompanyProfileRow,
  intelRows: readonly CompanyInterviewIntelRow[],
  roleFamily?: string
): CompanyInterviewPlaybook {
  const filtered = roleFamily
    ? intelRows.filter((r) => r.role_family.toLowerCase() === roleFamily.toLowerCase())
    : [...intelRows];

  const topicCounter = new Map<string, number>();
  let cumulativePassProb = 1.0;
  let totalPrepHours = 4;

  const roundBreakdown = filtered.map((row) => {
    const topics = parseJsonList(row.topics_json);
    const questions = parseJsonList(row.sample_questions_json);
    for (const topic of topics) {
      topicCounter.set(topic, (topicCounter.get(topic) ?? 0) + 1);
    }
    cumulativePassProb *= Math.max(0.1, Math.min(0.98, row.pass_rate_estimate));
    totalPrepHours += row.difficulty_rating * 2.5 + (row.round_format === 'system_design' ? 4 : 2);
    return {
      roundName: row.round_name,
      roundFormat: row.round_format,
      durationMinutes: row.duration_minutes,
      difficultyRating: row.difficulty_rating,
      passRateEstimate: row.pass_rate_estimate,
      topics,
      sampleQuestions: questions,
    };
  });

  const topRecurringTopics = [...topicCounter.entries()]
    .map(([topic, mentions]) => ({ topic, mentions }))
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 10);

  return {
    companyId: company.id,
    companyName: company.name,
    roleFamily: roleFamily ?? 'All Roles',
    totalRoundsLogged: filtered.length,
    cumulativeLoopPassProbabilityPct:
      filtered.length > 0 ? Number((cumulativePassProb * 100).toFixed(1)) : 0,
    estimatedPrepHours: filtered.length > 0 ? Math.round(totalPrepHours) : 8,
    topRecurringTopics,
    roundBreakdown,
  };
}

export function rankContactFollowUpQueue(
  contacts: readonly CompanyContactRow[],
  companiesById: ReadonlyMap<string, CompanyProfileRow>,
  nowMs = Date.now()
): FollowUpPriorityItem[] {
  const tierWeight: Record<string, number> = {
    tier_1: 22,
    tier_2: 12,
    tier_3: 5,
    archived: 0,
  };

  const items: FollowUpPriorityItem[] = [];
  for (const contact of contacts) {
    if (contact.outreach_status === 'dormant') continue;
    const company = companiesById.get(contact.company_id);
    if (!company) continue;

    const daysSinceLast = contact.last_contacted_at
      ? Math.max(0, Math.floor((nowMs - new Date(contact.last_contacted_at).getTime()) / 86_400_000))
      : 0;
    const effectiveWarmth = Math.max(5, contact.warmth_score - Math.min(40, Math.floor(daysSinceLast / 7) * 4));
    const daysOverdue = contact.next_follow_up_at
      ? Math.max(0, Math.floor((nowMs - new Date(contact.next_follow_up_at).getTime()) / 86_400_000))
      : 0;

    const urgencyScore = Number(
      Math.min(
        100,
        (tierWeight[company.priority_tier] ?? 10) +
          effectiveWarmth * 0.45 +
          Math.min(30, daysOverdue * 3.5) +
          (contact.relationship_type === 'hiring_manager' || contact.relationship_type === 'referral_champion'
            ? 12
            : 4)
      ).toFixed(1)
    );

    let nextActionHint = 'Send concise value-add check-in';
    if (contact.outreach_status === 'identified') {
      nextActionHint = 'Draft personalized cold intro referencing engineering blog or role';
    } else if (contact.outreach_status === 'coffee_chat_done') {
      nextActionHint = 'Share tailored resume & request referral submission';
    } else if (daysOverdue > 0) {
      nextActionHint = `Follow up (${daysOverdue}d past scheduled reminder)`;
    }

    items.push({
      contactId: contact.id,
      companyId: company.id,
      companyName: company.name,
      fullName: contact.full_name,
      title: contact.title,
      relationshipType: contact.relationship_type,
      outreachStatus: contact.outreach_status,
      effectiveWarmth,
      urgencyScore,
      daysOverdue,
      nextActionHint,
    });
  }

  items.sort((a, b) => b.urgencyScore - a.urgencyScore);
  return items;
}
