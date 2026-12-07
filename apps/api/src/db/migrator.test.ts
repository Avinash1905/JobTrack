import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection } from './connection.js';
import { createInlineMigration, loadMigrationsFromDir, MigrationRunner } from './migrator.js';

test('MigrationRunner applies migrations idempotently and detects checksum drift', () => {
  const db = createDatabaseConnection(':memory:');
  const runner = new MigrationRunner(db);

  const m1 = createInlineMigration('0001', 'init', 'CREATE TABLE demo (id TEXT PRIMARY KEY);');
  const m2 = createInlineMigration('0002', 'add_col', 'ALTER TABLE demo ADD COLUMN label TEXT;');

  const firstRun = runner.migrateUp([m2, m1]);
  assert.deepEqual(firstRun.applied, ['0001', '0002']);
  assert.equal(firstRun.totalApplied, 2);

  const secondRun = runner.migrateUp([m1, m2]);
  assert.deepEqual(secondRun.applied, []);
  assert.deepEqual(secondRun.skipped, ['0001', '0002']);

  const tampered = createInlineMigration('0001', 'init', 'CREATE TABLE demo (id INT PRIMARY KEY);');
  assert.throws(() => runner.migrateUp([tampered]), /checksum mismatch/);
  db.close();
});

test('loadMigrationsFromDir loads SQL files from migrations folder', () => {
  const migrations = loadMigrationsFromDir(resolve(process.cwd(), 'migrations'));
  assert.ok(migrations.length >= 1);
  assert.equal(migrations[0]?.version, '0001');
});
