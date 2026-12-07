import test from 'node:test';
import assert from 'node:assert/strict';
import { Router } from 'express';
import { z } from 'zod';
import { createLogger, loadEnvConfig, MemoryRingSink, okEnvelope } from '@jobtrack/shared';
import { createDatabaseConnection } from '../db/connection.js';
import { createApiApp } from './app.js';
import { getValidated, validateRequest } from './middleware.js';
import { SlidingWindowRateLimiter } from './rate-limiter.js';
import { invokeExpressApp } from './test-client.js';

test('HTTP server serves health, readiness, openapi, validation errors, and rate limits', async () => {
  const db = createDatabaseConnection(':memory:');
  const config = loadEnvConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    RATE_LIMIT_MAX_REQUESTS: '4',
    RATE_LIMIT_WINDOW_MS: '60000',
  });
  const sink = new MemoryRingSink(50);
  const logger = createLogger('test-api', 'info', sink);

  const { app } = createApiApp({
    config,
    db,
    logger,
    mountModules: (router: Router, registry) => {
      registry.register({
        method: 'post',
        path: '/api/v1/echo',
        summary: 'Test echo endpoint',
        tags: ['Test'],
        responses: { '200': { description: 'Echoed' } },
      });
      router.post(
        '/echo',
        validateRequest({
          body: z.object({ name: z.string().min(2) }),
        }),
        (req, res) => {
          const { body } = getValidated<{ name: string }>(req);
          res.json(okEnvelope({ echoed: body.name }));
        }
      );
    },
  });

  try {
    const healthRes = await invokeExpressApp<{ success: boolean; data: { status: string } }>(
      app,
      { path: '/health' }
    );
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers['x-frame-options'], 'DENY');
    assert.ok(healthRes.headers['x-request-id']);
    assert.equal(healthRes.json.success, true);
    assert.equal(healthRes.json.data.status, 'ok');

    const readyRes = await invokeExpressApp(app, { path: '/ready' });
    assert.equal(readyRes.status, 200);

    const specRes = await invokeExpressApp<{ openapi: string; paths: Record<string, unknown> }>(
      app,
      { path: '/openapi.json' }
    );
    assert.equal(specRes.status, 200);
    assert.equal(specRes.json.openapi, '3.1.0');
    assert.ok(specRes.json.paths['/api/v1/echo']);

    const badRes = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/echo',
      body: { name: 'a' },
    });
    assert.equal(badRes.status, 422);

    const okRes = await invokeExpressApp<{ data: { echoed: string } }>(app, {
      method: 'POST',
      path: '/api/v1/echo',
      body: { name: 'Avinash' },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.json.data.echoed, 'Avinash');

    const thirdRes = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/echo',
      body: { name: 'Third' },
    });
    assert.equal(thirdRes.status, 200);

    const fourthRes = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/echo',
      body: { name: 'Fourth' },
    });
    assert.equal(fourthRes.status, 429);
    assert.ok(Number(fourthRes.headers['retry-after']) >= 1);
  } finally {
    db.close();
  }
});

test('SlidingWindowRateLimiter resets after window elapses', () => {
  const limiter = new SlidingWindowRateLimiter(1000, 2);
  assert.equal(limiter.consume('ip1', 1000).allowed, true);
  assert.equal(limiter.consume('ip1', 1200).allowed, true);
  assert.equal(limiter.consume('ip1', 1500).allowed, false);
  assert.equal(limiter.consume('ip1', 2100).allowed, true);
  assert.equal(limiter.prune(5000), 1);
  assert.equal(limiter.size(), 0);
});
