import test from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';

test('LOC counter runs and outputs summary', () => {
  const output = execSync('node scripts/count-loc.mjs', { encoding: 'utf8' });
  assert.match(output, /JobTrack Language-Wise LOC Report/);
  assert.match(output, /Eligible Production Source Code LOC:/);
});
