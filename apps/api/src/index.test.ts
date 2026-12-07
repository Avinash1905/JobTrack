import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHealthSnapshot } from './index.js';

test('health snapshot reports ok status and 18 modules', () => {
  const health = buildHealthSnapshot();
  assert.equal(health.status, 'ok');
  assert.equal(health.modules, 18);
});
