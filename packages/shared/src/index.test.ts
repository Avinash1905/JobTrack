import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBTRACK_VERSION, SYSTEM_MODULES } from './index.js';

test('shared module exposes version and core module registry', () => {
  assert.equal(JOBTRACK_VERSION, '1.0.0');
  assert.equal(SYSTEM_MODULES.length, 18);
});
