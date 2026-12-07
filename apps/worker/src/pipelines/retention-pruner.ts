export interface RetentionPolicy {
  expiredSessionDays: number;
  readNotificationDays: number;
  resolvedFeedbackDays: number;
  maxBatchDeleteSize: number;
}

export interface RetentionCandidateItem {
  id: string;
  bucket: 'sessions' | 'notifications' | 'feedback' | 'sync_runs';
  timestampIso: string;
  isEligible: boolean;
}

export interface RetentionPrunePlan {
  cutoffByBucketIso: Record<RetentionCandidateItem['bucket'], string>;
  eligibleIdsByBucket: Record<RetentionCandidateItem['bucket'], string[]>;
  totalSelected: number;
}

export const DEFAULT_RETENTION_POLICY: RetentionPolicy = {
  expiredSessionDays: 30,
  readNotificationDays: 90,
  resolvedFeedbackDays: 180,
  maxBatchDeleteSize: 500,
};

export function planRetentionPrune(
  items: readonly RetentionCandidateItem[],
  policy: RetentionPolicy = DEFAULT_RETENTION_POLICY,
  nowMs = Date.now(),
): RetentionPrunePlan {
  const daysToCutoff = (days: number): string =>
    new Date(nowMs - Math.max(1, days) * 86_400_000).toISOString();

  const cutoffByBucketIso: RetentionPrunePlan['cutoffByBucketIso'] = {
    sessions: daysToCutoff(policy.expiredSessionDays),
    notifications: daysToCutoff(policy.readNotificationDays),
    feedback: daysToCutoff(policy.resolvedFeedbackDays),
    sync_runs: daysToCutoff(policy.readNotificationDays),
  };

  const eligibleIdsByBucket: RetentionPrunePlan['eligibleIdsByBucket'] = {
    sessions: [],
    notifications: [],
    feedback: [],
    sync_runs: [],
  };

  let totalSelected = 0;

  for (const item of items) {
    if (totalSelected >= policy.maxBatchDeleteSize) break;
    if (!item.isEligible) continue;
    const cutoffMs = new Date(cutoffByBucketIso[item.bucket]).getTime();
    const itemMs = new Date(item.timestampIso).getTime();
    if (!Number.isNaN(itemMs) && itemMs < cutoffMs) {
      eligibleIdsByBucket[item.bucket].push(item.id);
      totalSelected += 1;
    }
  }

  return {
    cutoffByBucketIso,
    eligibleIdsByBucket,
    totalSelected,
  };
}
