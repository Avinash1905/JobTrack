import { computeSkillOverlapWithAliases } from '@jobtrack/shared';

export interface SearchDigestSubscription {
  id: string;
  userId: string;
  searchName: string;
  keywords: string[];
  requiredWorkModes?: string[];
  excludedCompanies?: string[];
  minAnnualSalary?: number;
  requiredSkills?: string[];
}

export interface DigestCandidateJob {
  id: string;
  title: string;
  companyName: string;
  location: string;
  workMode: string;
  description: string;
  skills: string[];
  normalizedAnnualMax: number | null;
  publishedAt: string;
}

export interface DigestMatchBatch {
  subscriptionId: string;
  userId: string;
  searchName: string;
  matchedJobs: Array<{
    jobId: string;
    title: string;
    companyName: string;
    scorePct: number;
  }>;
}

export function matchJobsForSavedSearches(
  subscriptions: readonly SearchDigestSubscription[],
  recentJobs: readonly DigestCandidateJob[],
): DigestMatchBatch[] {
  const batches: DigestMatchBatch[] = [];

  for (const sub of subscriptions) {
    const excluded = new Set((sub.excludedCompanies ?? []).map((c) => c.trim().toLowerCase()));
    const allowedModes =
      sub.requiredWorkModes && sub.requiredWorkModes.length > 0
        ? new Set(sub.requiredWorkModes.map((m) => m.toLowerCase()))
        : null;

    const matchedJobs: DigestMatchBatch['matchedJobs'] = [];

    for (const job of recentJobs) {
      if (excluded.has(job.companyName.trim().toLowerCase())) {
        continue;
      }
      if (allowedModes && !allowedModes.has(job.workMode.toLowerCase())) {
        continue;
      }
      if (
        sub.minAnnualSalary !== undefined &&
        (job.normalizedAnnualMax === null || job.normalizedAnnualMax < sub.minAnnualSalary)
      ) {
        continue;
      }

      const haystack = `${job.title} ${job.companyName} ${job.description}`.toLowerCase();
      const kwHits =
        sub.keywords.length === 0
          ? 1
          : sub.keywords.filter((kw) => haystack.includes(kw.trim().toLowerCase())).length;

      if (sub.keywords.length > 0 && kwHits === 0) {
        continue;
      }

      const kwScore = sub.keywords.length > 0 ? (kwHits / sub.keywords.length) * 100 : 100;
      const skillScore =
        sub.requiredSkills && sub.requiredSkills.length > 0
          ? computeSkillOverlapWithAliases(job.skills, sub.requiredSkills).weightedScore
          : 100;

      const scorePct = Math.round(kwScore * 0.45 + skillScore * 0.55);
      if (scorePct >= 40) {
        matchedJobs.push({
          jobId: job.id,
          title: job.title,
          companyName: job.companyName,
          scorePct,
        });
      }
    }

    if (matchedJobs.length > 0) {
      matchedJobs.sort((a, b) => b.scorePct - a.scorePct);
      batches.push({
        subscriptionId: sub.id,
        userId: sub.userId,
        searchName: sub.searchName,
        matchedJobs,
      });
    }
  }

  return batches;
}
