import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import express from 'express';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../db/index.js';
import { invokeExpressApp } from '../http/test-client.js';
import {
  buildKeysetWhereClause,
  createETagJsonInterceptor,
  createTableByIdLoader,
  inspectSqlitePerformanceState,
  QueryLatencyProfiler,
  sliceCursorPage,
  TaggedLruCache,
} from './index.js';

test('migration 0008 installs performance indexes and summary views cleanly', () => {
  const db = createDatabaseConnection(':memory:');
  const runner = new MigrationRunner(db);
  runner.migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));

  const report = inspectSqlitePerformanceState(db);
  assert.ok(report.indexCount >= 25);
  assert.ok(report.viewCount >= 2);
  db.close();
});

test('TaggedLruCache supports LRU eviction, tag invalidation, and promise coalescing', async () => {
  const cache = new TaggedLruCache<number | string>(10, 5000);
  cache.set('k1', 1, { tags: ['jobs'] });
  cache.set('k2', 2, { tags: ['jobs', 'featured'] });
  cache.set('k3', 3, { tags: ['analytics'] });

  assert.equal(cache.get('k1'), 1);
  const invalidated = cache.invalidateTag('jobs');
  assert.equal(invalidated, 2);
  assert.equal(cache.get('k1'), undefined);
  assert.equal(cache.get('k3'), 3);

  let loaderCalls = 0;
  const [a, b] = await Promise.all([
    cache.getOrCompute('expensive', async () => {
      loaderCalls += 1;
      return 'computed';
    }),
    cache.getOrCompute('expensive', async () => {
      loaderCalls += 1;
      return 'computed';
    }),
  ]);
  assert.equal(a, 'computed');
  assert.equal(b, 'computed');
  assert.equal(loaderCalls, 1);
});

test('Cursor pagination slices pages and generates keyset SQL clauses', () => {
  const rows = [
    { id: 'j3', createdAt: '2026-05-03T00:00:00Z' },
    { id: 'j2', createdAt: '2026-05-02T00:00:00Z' },
    { id: 'j1', createdAt: '2026-05-01T00:00:00Z' },
  ];

  const page = sliceCursorPage(rows, 2, (r) => r.createdAt, 'desc');
  assert.equal(page.items.length, 2);
  assert.equal(page.hasMore, true);
  assert.ok(page.nextCursor);

  const clause = buildKeysetWhereClause('created_at', 'id', page.nextCursor!, 'desc');
  assert.ok(clause.sql.includes('created_at < ?'));
  assert.equal(clause.params[0], '2026-05-02T00:00:00Z');
  assert.equal(clause.params[2], 'j2');
});

test('RequestBatchLoader coalesces parallel ID lookups into one SQL batch query', async () => {
  const db = createDatabaseConnection(':memory:');
  const runner = new MigrationRunner(db);
  runner.migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));

  const now = new Date().toISOString();
  db.run(
    `INSERT INTO jobs (id, fingerprint, company_name, title, slug, location, work_mode, employment_type, experience_level, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'remote', 'full_time', 'senior', 'desc', 'open', ?, ?),
            (?, ?, ?, ?, ?, ?, 'remote', 'full_time', 'mid', 'desc', 'open', ?, ?);`,
    ['job_a', 'fp_a', 'Acme', 'Staff Engineer', 'staff', 'Remote', now, now, 'job_b', 'fp_b', 'Beta', 'Product Eng', 'prod', 'Remote', now, now],
  );

  const loader = createTableByIdLoader<{ id: string; title: string }, { id: string; title: string }>(
    db,
    'jobs',
    'id',
    ['id', 'title'],
    (r) => r,
    (r) => r.id,
  );

  const [a, b, missing] = await Promise.all([
    loader.load('job_a'),
    loader.load('job_b'),
    loader.load('job_missing'),
  ]);

  assert.equal(a?.title, 'Staff Engineer');
  assert.equal(b?.title, 'Product Eng');
  assert.equal(missing, null);
  assert.equal(loader.batchDispatchCount, 1);
  db.close();
});

test('QueryLatencyProfiler tracks quantiles and ETag interceptor returns 304 on repeat request', async () => {
  const profiler = new QueryLatencyProfiler(10);
  profiler.record('fast_query', 2.4);
  profiler.record('med_query', 6.2);
  profiler.record('slow_query', 18.5);

  const stats = profiler.summarize();
  assert.equal(stats.totalRecorded, 3);
  assert.equal(stats.slowCount, 1);
  assert.equal(stats.maxMs, 18.5);

  const app = express();
  app.use(createETagJsonInterceptor(60));
  app.get('/summary', (_req, res) => {
    res.json({ total: 42 });
  });

  const first = await invokeExpressApp(app, { method: 'GET', path: '/summary' });
  assert.equal(first.status, 200);
  const etag = first.headers['etag'];
  assert.ok(etag);

  const second = await invokeExpressApp(app, {
    method: 'GET',
    path: '/summary',
    headers: { 'If-None-Match': etag },
  });
  assert.equal(second.status, 304);
});
