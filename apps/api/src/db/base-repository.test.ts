import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabaseConnection } from './connection.js';
import { BaseRepository } from './base-repository.js';

interface DemoRow extends Record<string, string | number | null> {
  id: string;
  title: string;
  priority: number;
  created_at: string;
}

interface DemoEntity {
  id: string;
  title: string;
  priority: number;
  createdAt: string;
}

test('BaseRepository performs CRUD, pagination, and filtered listing', () => {
  const db = createDatabaseConnection(':memory:');
  db.exec(
    'CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, priority INTEGER NOT NULL, created_at TEXT NOT NULL);'
  );

  const repo = new BaseRepository<DemoEntity, DemoRow>(db, {
    tableName: 'tasks',
    entityName: 'Task',
    columns: ['id', 'title', 'priority', 'created_at'],
    mapRow: (r) => ({
      id: r.id,
      title: r.title,
      priority: r.priority,
      createdAt: r.created_at,
    }),
  });

  repo.insertRow({ id: 't1', title: 'Apply Stripe', priority: 2, created_at: '2026-12-01T00:00:00Z' });
  repo.insertRow({ id: 't2', title: 'Prep System Design', priority: 1, created_at: '2026-12-02T00:00:00Z' });
  repo.insertRow({ id: 't3', title: 'Update Resume', priority: 3, created_at: '2026-12-03T00:00:00Z' });

  assert.equal(repo.exists('t2'), true);
  assert.equal(repo.count(), 3);

  const list = repo.list({ page: 1, pageSize: 2, sortBy: 'priority', sortDir: 'asc' });
  assert.equal(list.items.length, 2);
  assert.equal(list.items[0]?.id, 't2');
  assert.equal(list.pagination.totalPages, 2);

  assert.equal(repo.updateById('t1', { priority: 5 }), true);
  assert.equal(repo.requireById('t1').priority, 5);
  assert.equal(repo.deleteById('t3'), true);
  assert.throws(() => repo.requireById('t3'), /was not found/);

  db.close();
});
