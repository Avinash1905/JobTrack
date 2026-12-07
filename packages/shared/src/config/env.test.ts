import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnvConfig, parseCorsOrigins, redactEnvConfig } from './env.js';

test('loadEnvConfig applies safe defaults for development', () => {
  const cfg = loadEnvConfig({});
  assert.equal(cfg.NODE_ENV, 'development');
  assert.equal(cfg.API_PORT, 4000);
  assert.equal(cfg.ENABLE_MFA, true);
  assert.equal(cfg.ENABLE_BILLING_ENFORCEMENT, false);
});

test('loadEnvConfig rejects default secrets in production', () => {
  assert.throws(
    () => loadEnvConfig({ NODE_ENV: 'production' }),
    /explicit non-default JWT secrets/
  );
});

test('loadEnvConfig accepts explicit secrets in production and redacts them', () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'production',
    JWT_ACCESS_SECRET: 'super-secure-prod-access-key-01',
    JWT_REFRESH_SECRET: 'super-secure-prod-refresh-key-02',
    CORS_ORIGINS: 'https://jobtrack.app, https://admin.jobtrack.app',
  });
  assert.equal(cfg.NODE_ENV, 'production');
  assert.deepEqual(parseCorsOrigins(cfg.CORS_ORIGINS), [
    'https://jobtrack.app',
    'https://admin.jobtrack.app',
  ]);
  const redacted = redactEnvConfig(cfg);
  assert.equal(redacted.JWT_ACCESS_SECRET, 'su***01');
  assert.equal(redacted.JWT_REFRESH_SECRET, 'su***02');
});
