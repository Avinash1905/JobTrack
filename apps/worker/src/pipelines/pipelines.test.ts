import assert from 'node:assert/strict';
import test from 'node:test';
import { DeadlineReminderScanner } from './deadline-scanner.js';
import { matchJobsForSavedSearches } from './search-digest-matcher.js';
import {
  computeExponentialBackoffMs,
  signWebhookPayload,
  WebhookDeliveryQueue,
} from './webhook-retry-queue.js';
import { planRetentionPrune } from './retention-pruner.js';

test('DeadlineReminderScanner emits deduplicated alerts across lead buckets', () => {
  const scanner = new DeadlineReminderScanner([72, 24, 3]);
  const now = Date.UTC(2026, 11, 1, 12, 0, 0);
  const dueInTwoHours = new Date(now + 2 * 3_600_000).toISOString();

  const first = scanner.scan(
    [
      {
        id: 'app_1',
        userId: 'usr_1',
        kind: 'application_deadline',
        companyName: 'Stripe',
        title: 'Backend Engineer',
        dueAtIso: dueInTwoHours,
      },
    ],
    now,
  );
  assert.equal(first.length, 1);
  assert.equal(first[0]!.priority, 'urgent');
  assert.equal(first[0]!.leadBucketHours, 3);

  const second = scanner.scan(
    [
      {
        id: 'app_1',
        userId: 'usr_1',
        kind: 'application_deadline',
        companyName: 'Stripe',
        title: 'Backend Engineer',
        dueAtIso: dueInTwoHours,
      },
    ],
    now + 60_000,
  );
  assert.equal(second.length, 0);
});

test('Saved search digest matcher filters excluded companies and scores skill aliases', () => {
  const batches = matchJobsForSavedSearches(
    [
      {
        id: 'sch_1',
        userId: 'usr_1',
        searchName: 'Remote TS/K8s',
        keywords: ['backend'],
        requiredWorkModes: ['remote'],
        excludedCompanies: ['SkipCorp'],
        minAnnualSalary: 140000,
        requiredSkills: ['TypeScript', 'Kubernetes'],
      },
    ],
    [
      {
        id: 'job_1',
        title: 'Senior Backend Engineer',
        companyName: 'Acme',
        location: 'Remote',
        workMode: 'remote',
        description: 'Backend APIs with TypeScript',
        skills: ['ts', 'k8s'],
        normalizedAnnualMax: 185000,
        publishedAt: '2026-12-01',
      },
      {
        id: 'job_2',
        title: 'Backend Engineer',
        companyName: 'SkipCorp',
        location: 'Remote',
        workMode: 'remote',
        description: 'Backend APIs',
        skills: ['TypeScript', 'Kubernetes'],
        normalizedAnnualMax: 190000,
        publishedAt: '2026-12-01',
      },
    ],
  );

  assert.equal(batches.length, 1);
  assert.equal(batches[0]!.matchedJobs.length, 1);
  assert.equal(batches[0]!.matchedJobs[0]!.scorePct, 100);
});

test('WebhookDeliveryQueue signs payloads, applies backoff, and moves exhausted deliveries to DLQ', () => {
  const sig = signWebhookPayload('wh_sec_123', 1700000000, '{"event":"job.created"}');
  assert.ok(sig.startsWith('t=1700000000,v1='));
  assert.equal(computeExponentialBackoffMs(2, 2000), 8000);

  const queue = new WebhookDeliveryQueue();
  queue.enqueue({
    id: 'wdv_1',
    targetUrl: 'https://hooks.example.com/jt',
    secret: 'sec',
    eventType: 'application.created',
    payload: { id: 'app_1' },
    maxAttempts: 2,
    nextAttemptAtMs: 1000,
  });

  assert.equal(queue.getDueTasks(1500).length, 1);
  const f1 = queue.markFailed('wdv_1', '502 Bad Gateway', 1500);
  assert.equal(f1?.status, 'pending');
  assert.equal(f1?.nextAttemptAtMs, 3500);

  const f2 = queue.markFailed('wdv_1', 'Timeout', 4000);
  assert.equal(f2?.status, 'dead_letter');
  assert.equal(queue.getDeadLetterTasks().length, 1);
});

test('Retention pruner selects expired eligible items per bucket cap', () => {
  const now = Date.UTC(2026, 11, 1);
  const plan = planRetentionPrune(
    [
      { id: 'ses_old', bucket: 'sessions', timestampIso: '2026-08-01T00:00:00Z', isEligible: true },
      { id: 'ses_new', bucket: 'sessions', timestampIso: '2026-11-28T00:00:00Z', isEligible: true },
      { id: 'ntf_old', bucket: 'notifications', timestampIso: '2026-01-01T00:00:00Z', isEligible: false },
    ],
    undefined,
    now,
  );
  assert.deepEqual(plan.eligibleIdsByBucket.sessions, ['ses_old']);
  assert.deepEqual(plan.eligibleIdsByBucket.notifications, []);
  assert.equal(plan.totalSelected, 1);
});
