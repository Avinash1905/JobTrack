import type {
  ChecklistItemDto,
  PriorityTier,
  SavedJobComparisonResultItem,
  SavedJobEnrichedDto,
  SavedJobEntryRow,
  SavedJobsPortfolioAnalytics,
  TriageStatus,
} from './saved-jobs.types.js';

const PRIORITY_WEIGHT: Record<PriorityTier, number> = {
  low: 15,
  medium: 32,
  high: 52,
  urgent: 68,
};

const VALID_TRANSITIONS: Record<TriageStatus, readonly TriageStatus[]> = {
  inbox: ['researching', 'tailoring', 'ready_to_apply', 'applied', 'archived'],
  researching: ['inbox', 'tailoring', 'ready_to_apply', 'applied', 'archived'],
  tailoring: ['researching', 'ready_to_apply', 'applied', 'archived'],
  ready_to_apply: ['tailoring', 'applied', 'archived'],
  applied: ['archived', 'ready_to_apply'],
  archived: ['inbox', 'researching'],
};

export function canTransitionSavedJobStatus(from: TriageStatus, to: TriageStatus): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from].includes(to);
}

export function safeParseTags(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

export function safeParseChecklist(raw: string): ChecklistItemDto[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    const out: ChecklistItemDto[] = [];
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        if (typeof rec.id === 'string' && typeof rec.label === 'string') {
          const cat =
            rec.category === 'resume' ||
            rec.category === 'referral' ||
            rec.category === 'research' ||
            rec.category === 'cover_letter' ||
            rec.category === 'portfolio'
              ? rec.category
              : 'resume';
          out.push({
            id: rec.id,
            label: rec.label,
            completed: Boolean(rec.completed),
            category: cat,
          });
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function scoreSavedJobEntry(
  row: SavedJobEntryRow,
  checklist: readonly ChecklistItemDto[],
  nowMs = Date.now()
): {
  checklistCompletionPct: number;
  urgencyScore: number;
  deadlineDaysRemaining: number | null;
  recommendedAction: string;
} {
  const completedCount = checklist.filter((c) => c.completed).length;
  const checklistCompletionPct =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  let deadlineDaysRemaining: number | null = null;
  let deadlineUrgency = 0;
  if (row.application_deadline) {
    const deadlineMs = Date.parse(row.application_deadline);
    if (Number.isFinite(deadlineMs)) {
      deadlineDaysRemaining = Math.ceil((deadlineMs - nowMs) / 86_400_000);
      if (deadlineDaysRemaining <= 0) deadlineUrgency = 26;
      else if (deadlineDaysRemaining <= 3) deadlineUrgency = 22;
      else if (deadlineDaysRemaining <= 7) deadlineUrgency = 15;
      else if (deadlineDaysRemaining <= 14) deadlineUrgency = 8;
    }
  }

  const fitContrib = Math.round(row.fit_score * 0.2);
  const exciteContrib = row.excitement_rating * 2;
  const readinessContrib = Math.round(checklistCompletionPct * 0.06);

  const rawScore =
    PRIORITY_WEIGHT[row.priority_tier] +
    deadlineUrgency +
    fitContrib +
    exciteContrib +
    readinessContrib;
  const urgencyScore = row.triage_status === 'archived' || row.triage_status === 'applied'
    ? Math.min(25, Math.round(rawScore * 0.25))
    : Math.min(100, rawScore);

  let recommendedAction = 'Triage into a target folder and set application deadline';
  if (row.triage_status === 'applied') {
    recommendedAction = row.follow_up_at
      ? 'Monitor application and follow up on scheduled date'
      : 'Schedule 7-day recruiter follow-up reminder';
  } else if (row.triage_status === 'archived') {
    recommendedAction = 'Archived; revisit only if requisition reopens';
  } else if (deadlineDaysRemaining !== null && deadlineDaysRemaining <= 3) {
    recommendedAction = 'Deadline within 72h: complete prep and submit today';
  } else if (checklistCompletionPct >= 80 && row.triage_status !== 'ready_to_apply') {
    recommendedAction = 'Checklist nearly done: promote to Ready to Apply';
  } else if (row.fit_score >= 85 && !row.referral_contact) {
    recommendedAction = 'High fit score: identify a referral contact before submitting';
  } else if (row.triage_status === 'inbox') {
    recommendedAction = 'Review job requirements and move to Researching';
  }

  return {
    checklistCompletionPct,
    urgencyScore,
    deadlineDaysRemaining,
    recommendedAction,
  };
}

export function enrichSavedJobRow(row: SavedJobEntryRow, nowMs = Date.now()): SavedJobEnrichedDto {
  const tags = safeParseTags(row.tags_json);
  const checklist = safeParseChecklist(row.checklist_json);
  const scored = scoreSavedJobEntry(row, checklist, nowMs);

  return {
    id: row.id,
    userId: row.user_id,
    jobId: row.job_id,
    collectionId: row.collection_id,
    companyName: row.company_name,
    jobTitle: row.job_title,
    jobUrl: row.job_url,
    location: row.location,
    workMode: row.work_mode,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    salaryCurrency: row.salary_currency,
    triageStatus: row.triage_status,
    priorityTier: row.priority_tier,
    excitementRating: row.excitement_rating,
    fitScore: row.fit_score,
    effortEstimateMins: row.effort_estimate_mins,
    applicationDeadline: row.application_deadline,
    followUpAt: row.follow_up_at,
    referralContact: row.referral_contact,
    tags,
    notesMarkdown: row.notes_markdown,
    checklist,
    checklistCompletionPct: scored.checklistCompletionPct,
    urgencyScore: scored.urgencyScore,
    deadlineDaysRemaining: scored.deadlineDaysRemaining,
    recommendedAction: scored.recommendedAction,
    convertedApplicationId: row.converted_application_id,
    snoozedUntil: row.snoozed_until,
    savedAt: row.saved_at,
    updatedAt: row.updated_at,
  };
}

export function evaluateSavedJobComparison(
  entries: readonly SavedJobEnrichedDto[],
  weights: {
    compensation: number;
    fitScore: number;
    excitement: number;
    urgency: number;
    prepEfficiency: number;
  }
): SavedJobComparisonResultItem[] {
  const weightSum =
    weights.compensation +
    weights.fitScore +
    weights.excitement +
    weights.urgency +
    weights.prepEfficiency;
  const norm = weightSum > 0 ? weightSum : 1;

  const maxSalary = Math.max(
    1,
    ...entries.map((e) => e.salaryMax ?? e.salaryMin ?? 0)
  );

  const scored = entries.map((entry) => {
    const compRaw = entry.salaryMax ?? entry.salaryMin ?? 0;
    const compensationScore = compRaw > 0 ? Math.round((compRaw / maxSalary) * 100) : 50;
    const fitComponent = Math.round(entry.fitScore);
    const excitementComponent = entry.excitementRating * 20;
    const urgencyComponent = entry.urgencyScore;
    const efficiencyComponent = Math.max(
      10,
      Math.min(100, Math.round(100 - entry.effortEstimateMins * 0.4 + entry.checklistCompletionPct * 0.3))
    );

    const weightedScore =
      Math.round(
        ((compensationScore * weights.compensation +
          fitComponent * weights.fitScore +
          excitementComponent * weights.excitement +
          urgencyComponent * weights.urgency +
          efficiencyComponent * weights.prepEfficiency) /
          norm) *
          10
      ) / 10;

    return {
      savedJobId: entry.id,
      companyName: entry.companyName,
      jobTitle: entry.jobTitle,
      weightedScore,
      compensationScore,
      fitComponent,
      excitementComponent,
      urgencyComponent,
      efficiencyComponent,
      rank: 0,
    };
  });

  scored.sort((a, b) => b.weightedScore - a.weightedScore);
  return scored.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export function buildPortfolioAnalytics(
  entries: readonly SavedJobEnrichedDto[],
  collections: readonly {
    id: string;
    name: string;
    color_hex: string;
  }[],
  nowMs = Date.now()
): SavedJobsPortfolioAnalytics {
  const byTriageStatus: Record<TriageStatus, number> = {
    inbox: 0,
    researching: 0,
    tailoring: 0,
    ready_to_apply: 0,
    applied: 0,
    archived: 0,
  };
  const byPriority: Record<PriorityTier, number> = {
    low: 0,
    medium: 0,
    high: 0,
    urgent: 0,
  };

  let activeCount = 0;
  let fitSum = 0;
  let checklistSum = 0;
  let expiringWithin7Days = 0;
  let staleInboxOver14Days = 0;
  let totalPrepMins = 0;
  const tagCounts = new Map<string, number>();

  for (const item of entries) {
    byTriageStatus[item.triageStatus] += 1;
    byPriority[item.priorityTier] += 1;

    for (const tag of item.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }

    if (item.triageStatus !== 'archived') {
      activeCount += 1;
      fitSum += item.fitScore;
      checklistSum += item.checklistCompletionPct;
      if (item.triageStatus !== 'applied') {
        totalPrepMins += item.effortEstimateMins;
      }
      if (
        item.deadlineDaysRemaining !== null &&
        item.deadlineDaysRemaining >= 0 &&
        item.deadlineDaysRemaining <= 7 &&
        item.triageStatus !== 'applied'
      ) {
        expiringWithin7Days += 1;
      }
      if (item.triageStatus === 'inbox') {
        const ageDays = (nowMs - Date.parse(item.savedAt)) / 86_400_000;
        if (Number.isFinite(ageDays) && ageDays > 14) {
          staleInboxOver14Days += 1;
        }
      }
    }
  }

  const collectionBreakdown = collections.map((col) => {
    const members = entries.filter(
      (e) => e.collectionId === col.id && e.triageStatus !== 'archived'
    );
    const readyCount = members.filter((e) => e.triageStatus === 'ready_to_apply').length;
    const colFit =
      members.length > 0
        ? Math.round((members.reduce((s, m) => s + m.fitScore, 0) / members.length) * 10) / 10
        : 0;
    return {
      collectionId: col.id,
      name: col.name,
      colorHex: col.color_hex,
      count: members.length,
      readyCount,
      avgFitScore: colFit,
    };
  });

  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  return {
    totalActive: activeCount,
    byTriageStatus,
    byPriority,
    avgFitScore: activeCount > 0 ? Math.round((fitSum / activeCount) * 10) / 10 : 0,
    avgChecklistCompletionPct:
      activeCount > 0 ? Math.round((checklistSum / activeCount) * 10) / 10 : 0,
    expiringWithin7Days,
    staleInboxOver14Days,
    totalEstimatedPrepHours: Math.round((totalPrepMins / 60) * 10) / 10,
    topTags,
    collectionBreakdown,
  };
}
