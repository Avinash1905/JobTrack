import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogger, MemoryRingSink } from '@jobtrack/shared';
import { getWorkerRuntimeInfo, WorkerScheduler } from './index.js';

test('worker runtime exposes queues', () => {
  const info = getWorkerRuntimeInfo();
  assert.equal(info.service, 'jobtrack-worker');
  assert.deepEqual(info.queues, ['reminders', 'digests', 'webhooks']);
});

test('WorkerScheduler runs due tasks and isolates errors', async () => {
  const sink = new MemoryRingSink(20);
  const scheduler = new WorkerScheduler(createLogger('test-worker', 'info', sink));

  let runs = 0;
  scheduler.register({
    name: 'reminders_eval',
    intervalMs: 60000,
    handler: () => {
      runs += 1;
      return 3;
    },
  });
  scheduler.register({
    name: 'broken_task',
    intervalMs: 60000,
    handler: () => {
      throw new Error('transient network timeout');
    },
  });

  const first = await scheduler.tickDue(100000);
  assert.equal(first.length, 2);
  assert.equal(first[0]?.status, 'ok');
  assert.equal(first[0]?.processedCount, 3);
  assert.equal(first[1]?.status, 'error');

  // Within interval: reminders_eval skipped, broken_task retries
  const second = await scheduler.tickDue(110000);
  assert.equal(second.length, 1);
  assert.equal(runs, 1);
});
