import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBusinessDays,
  addDays,
  diffDays,
  formatUtcDateOnly,
  generateSortableId,
  isExpired,
  slugify,
} from './ids-and-dates.js';

test('generateSortableId generates lexicographically monotonic prefixed IDs', () => {
  const id1 = generateSortableId('app', 1700000000000);
  const id2 = generateSortableId('app', 1700000005000);
  assert.ok(id1.startsWith('app_'));
  assert.equal(id1.length, 24);
  assert.ok(id2 > id1);
});

test('slugify normalizes accents and punctuation cleanly', () => {
  assert.equal(slugify('Senior Backend Engineer — Café & Co!'), 'senior-backend-engineer-cafe-co');
});

test('date helpers compute business days, diffs, and expiry', () => {
  const friday = '2026-12-04T10:00:00.000Z';
  const nextBiz = addBusinessDays(friday, 1);
  assert.equal(formatUtcDateOnly(nextBiz), '2026-12-07');

  const future = addDays(friday, 5);
  assert.equal(diffDays(friday, future), 5);
  assert.equal(isExpired('2020-01-01T00:00:00.000Z'), true);
  assert.equal(isExpired('2099-01-01T00:00:00.000Z'), false);
});
