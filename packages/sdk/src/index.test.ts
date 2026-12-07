import test from 'node:test';
import assert from 'node:assert/strict';
import { getSdkMetadata } from './index.js';

test('sdk metadata returns versioned user agent', () => {
  const meta = getSdkMetadata();
  assert.equal(meta.version, '1.0.0');
  assert.equal(meta.userAgent, 'jobtrack-sdk/1.0.0');
});
