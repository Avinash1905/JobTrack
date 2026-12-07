import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorkerRuntimeInfo } from './index.js';

test('worker runtime exposes queues', () => {
  const info = getWorkerRuntimeInfo();
  assert.equal(info.service, 'jobtrack-worker');
  assert.deepEqual(info.queues, ['reminders', 'digests', 'webhooks']);
});
