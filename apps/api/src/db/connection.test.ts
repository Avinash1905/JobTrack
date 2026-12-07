import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabaseConnection } from './connection.js';

test('DatabaseConnection supports queries and nested savepoint transactions', () => {
  const db = createDatabaseConnection(':memory:');
  db.exec('CREATE TABLE items (id TEXT PRIMARY KEY, name TEXT NOT NULL);');

  db.withTransaction((tx) => {
    tx.run('INSERT INTO items (id, name) VALUES (?, ?);', ['1', 'outer']);
    assert.throws(() => {
      tx.withTransaction((inner) => {
        inner.run('INSERT INTO items (id, name) VALUES (?, ?);', ['2', 'inner-fail']);
        throw new Error('rollback inner');
      });
    }, /rollback inner/);
    tx.run('INSERT INTO items (id, name) VALUES (?, ?);', ['3', 'outer-after']);
  });

  const rows = db.all<{ id: string; name: string }>('SELECT id, name FROM items ORDER BY id ASC;');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => r.id), ['1', '3']);

  db.close();
  assert.equal(db.isClosed(), true);
});
