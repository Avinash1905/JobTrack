export interface UpcomingDeadlineItem {
  id: string;
  userId: string;
  kind: 'application_deadline' | 'interview_upcoming' | 'follow_up_due';
  companyName: string;
  title: string;
  dueAtIso: string;
}

export interface DispatchedReminderTask {
  dedupeKey: string;
  userId: string;
  itemId: string;
  kind: UpcomingDeadlineItem['kind'];
  leadBucketHours: number;
  hoursRemaining: number;
  priority: 'normal' | 'high' | 'urgent';
  title: string;
  message: string;
}

export class DeadlineReminderScanner {
  private readonly leadBucketsHours: readonly number[];
  private readonly sentKeys = new Set<string>();

  constructor(leadBucketsHours: readonly number[] = [72, 24, 3]) {
    this.leadBucketsHours = [...leadBucketsHours].sort((a, b) => a - b);
  }

  scan(items: readonly UpcomingDeadlineItem[], nowMs = Date.now()): DispatchedReminderTask[] {
    const dispatched: DispatchedReminderTask[] = [];

    for (const item of items) {
      const dueMs = new Date(item.dueAtIso).getTime();
      if (Number.isNaN(dueMs) || dueMs <= nowMs) {
        continue;
      }

      const hoursRemaining = (dueMs - nowMs) / 3_600_000;
      const matchingBucket = this.leadBucketsHours.find((bucket) => hoursRemaining <= bucket);
      if (matchingBucket === undefined) {
        continue;
      }

      const dedupeKey = `${item.kind}:${item.id}:${matchingBucket}h`;
      if (this.sentKeys.has(dedupeKey)) {
        continue;
      }

      this.sentKeys.add(dedupeKey);
      const priority: DispatchedReminderTask['priority'] =
        matchingBucket <= 3 ? 'urgent' : matchingBucket <= 24 ? 'high' : 'normal';

      dispatched.push({
        dedupeKey,
        userId: item.userId,
        itemId: item.id,
        kind: item.kind,
        leadBucketHours: matchingBucket,
        hoursRemaining: Number(hoursRemaining.toFixed(1)),
        priority,
        title: `${item.companyName} — ${item.title}`,
        message: `Due in ~${Math.max(1, Math.round(hoursRemaining))} hours (${matchingBucket}h alert window).`,
      });
    }

    return dispatched;
  }

  sentCount(): number {
    return this.sentKeys.size;
  }
}
