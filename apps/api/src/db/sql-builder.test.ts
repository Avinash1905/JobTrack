import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInsertQuery, buildUpdateQuery, buildWhereClause } from './sql-builder.js';

test('sql-builder generates parameterized queries and blocks unsafe identifiers', () => {
  const allowed = new Set(['id', 'title', 'status', 'created_at']);
  const where = buildWhereClause(
    [
      { column: 'status', op: 'in', value: ['open', 'paused'] },
      { column: 'title', op: 'like', value: '%backend%' },
    ],
    allowed
  );
  assert.equal(where.sql, 'WHERE status IN (?, ?) AND LOWER(title) LIKE LOWER(?)');
  assert.deepEqual(where.params, ['open', 'paused', '%backend%']);

  const insert = buildInsertQuery('jobs', { id: 'j1', title: 'Engineer' }, allowed);
  assert.equal(insert.sql, 'INSERT INTO jobs (id, title) VALUES (?, ?);');

  const update = buildUpdateQuery(
    'jobs',
    { status: 'closed' },
    [{ column: 'id', op: 'eq', value: 'j1' }],
    allowed
  );
  assert.equal(update.sql, 'UPDATE jobs SET status = ? WHERE id = ?;');

  assert.throws(
    () => buildWhereClause([{ column: 'id; DROP TABLE jobs', op: 'eq', value: '1' }], allowed),
    /Unsafe SQL identifier/
  );
});
