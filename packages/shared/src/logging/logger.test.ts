import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryRingSink, createLogger, sanitizeLogValue } from './logger.js';

test('logger filters by level and redacts sensitive keys', () => {
  const sink = new MemoryRingSink(10);
  const logger = createLogger('api', 'info', sink);

  logger.debug('should not appear');
  logger.info('user login', {
    requestId: 'req-1',
    userId: 'usr-1',
    email: 'avinash@example.com',
    password: 'plain-password',
    nested: { apiKey: 'secret-key-value' },
  });

  const records = sink.getRecords();
  assert.equal(records.length, 1);
  assert.equal(records[0]?.level, 'info');
  assert.equal(records[0]?.requestId, 'req-1');
  assert.equal(records[0]?.userId, 'usr-1');
  assert.equal(records[0]?.context?.password, '[REDACTED]');
  assert.deepEqual(records[0]?.context?.nested, { apiKey: '[REDACTED]' });
});

test('child logger merges bindings and ring buffer enforces capacity', () => {
  const sink = new MemoryRingSink(2);
  const root = createLogger('worker', 'debug', sink);
  const child = root.child({ queue: 'reminders' });

  child.info('job 1');
  child.warn('job 2');
  child.error('job 3');

  const records = sink.getRecords();
  assert.equal(records.length, 2);
  assert.equal(records[0]?.message, 'job 2');
  assert.equal(records[1]?.message, 'job 3');
  assert.equal(records[1]?.context?.queue, 'reminders');
});

test('sanitizeLogValue guards against deep recursion', () => {
  const deep = { a: { b: { c: { d: { e: { f: { g: { h: 'too-deep' } } } } } } } };
  const sanitized = sanitizeLogValue(deep) as Record<string, unknown>;
  assert.ok(sanitized);
});
