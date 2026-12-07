import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaginationMeta, errorEnvelope, okEnvelope, paginatedEnvelope } from './response.js';
import { NotFoundError } from '../errors/app-error.js';

test('buildPaginationMeta computes page boundaries', () => {
  const meta = buildPaginationMeta(2, 10, 25);
  assert.equal(meta.page, 2);
  assert.equal(meta.totalPages, 3);
  assert.equal(meta.hasNextPage, true);
  assert.equal(meta.hasPreviousPage, true);

  const clamped = buildPaginationMeta(99, 10, 25);
  assert.equal(clamped.page, 3);
  assert.equal(clamped.hasNextPage, false);
});

test('envelopes wrap success, paginated, and error payloads', () => {
  const ok = okEnvelope({ id: '1' }, { cached: true }, 'req-a');
  assert.equal(ok.success, true);
  assert.deepEqual(ok.data, { id: '1' });

  const page = paginatedEnvelope([{ id: '1' }], buildPaginationMeta(1, 10, 1), 'req-b');
  assert.equal(page.data.length, 1);

  const err = errorEnvelope(new NotFoundError('Resume', 'res_1').toProblemDetails(), 'req-c');
  assert.equal(err.success, false);
  assert.equal(err.error.status, 404);
});
