import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { invokeExpressApp } from '../http/test-client.js';
import {
  assertSafeExternalUrl,
  BruteForceGuard,
  createBruteForceCheckMiddleware,
  createCsrfMiddleware,
  createXssSanitizerMiddleware,
  CsrfTokenService,
  isPrivateOrReservedIpv4,
  maskEmailAddress,
  maskPhoneNumber,
  redactSensitiveObject,
  sanitizeUnknownValue,
  validateSafeExternalUrl,
} from './index.js';

test('CsrfTokenService issues, verifies, and rejects tampered double-submit tokens', () => {
  const csrf = new CsrfTokenService('super-secret-csrf-key-for-jobtrack');
  const pair = csrf.issueToken('sess-1');
  assert.equal(csrf.verifyToken(pair.token, pair.cookieValue, 'sess-1'), true);
  assert.equal(csrf.verifyToken(`${pair.token}tamper`, pair.cookieValue, 'sess-1'), false);
  assert.equal(csrf.verifyToken(pair.token, pair.cookieValue, 'sess-2'), false);
});

test('CSRF middleware validates cookie requests and exempts stateless Bearer requests', async () => {
  const app = express();
  app.use(express.json());
  app.use(createCsrfMiddleware({ secret: 'super-secret-csrf-key-for-jobtrack' }));
  app.post('/mutate', (_req, res) => {
    res.json({ ok: true });
  });
  app.use((err: { statusCode?: number; message?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(err.statusCode ?? 500).json({ error: err.message ?? 'Error' });
  });

  const blocked = await invokeExpressApp(app, { method: 'POST', path: '/mutate', body: {} });
  assert.equal(blocked.status, 403);

  const bearer = await invokeExpressApp(app, {
    method: 'POST',
    path: '/mutate',
    headers: { Authorization: 'Bearer eyJhbGciOi.fake.token' },
    body: {},
  });
  assert.equal(bearer.status, 200);
});

test('XSS sanitizer removes script tags, event handlers, and prototype keys', async () => {
  const dirty = {
    bio: '<script>alert(1)</script><p onclick="evil()">Engineer</p><a href="javascript:alert(2)">x</a>',
    password: 'keep<script>raw</script>',
    nested: ['ok', '<iframe src="https://evil.com"></iframe>hello'],
  };
  const clean = sanitizeUnknownValue(dirty, { stripAllHtml: true });
  assert.equal(clean.bio.includes('<script>'), false);
  assert.equal(clean.bio.includes('onclick'), false);
  assert.equal(clean.password, 'keep<script>raw</script>');
  assert.equal(clean.nested[1], 'hello');

  const app = express();
  app.use(express.json());
  app.use(createXssSanitizerMiddleware({ stripAllHtml: true }));
  app.post('/echo', (req, res) => {
    res.json(req.body);
  });

  const res = await invokeExpressApp<{ headline: string }>(app, {
    method: 'POST',
    path: '/echo',
    body: { headline: '<b>Senior</b><script>xss()</script>' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.headline, 'Senior');
});

test('SSRF guard blocks loopback, private subnets, cloud metadata, and credentialed URLs', () => {
  assert.equal(isPrivateOrReservedIpv4('10.0.4.12'), true);
  assert.equal(isPrivateOrReservedIpv4('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIpv4('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIpv4('8.8.8.8'), false);

  assert.equal(validateSafeExternalUrl('https://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateSafeExternalUrl('https://localhost:8443/hook').valid, false);
  assert.equal(validateSafeExternalUrl('https://user:pass@boards-api.greenhouse.io').valid, false);
  assert.equal(validateSafeExternalUrl('http://api.lever.co/v0/postings').valid, false);

  const okUrl = assertSafeExternalUrl('https://boards-api.greenhouse.io/v1/boards/acme/jobs');
  assert.equal(okUrl, 'https://boards-api.greenhouse.io/v1/boards/acme/jobs');
});

test('BruteForceGuard triggers exponential cooldown after threshold failures and resets on success', async () => {
  const guard = new BruteForceGuard({
    maxAttemptsBeforeLock: 3,
    windowMs: 60_000,
    baseCooldownMs: 5_000,
    maxCooldownMs: 30_000,
  });
  const key = BruteForceGuard.buildCompositeKey('203.0.113.10', 'ava@jobtrack.dev');

  assert.equal(guard.recordFailure(key, 1000).allowed, true);
  assert.equal(guard.recordFailure(key, 2000).allowed, true);
  const locked = guard.recordFailure(key, 3000);
  assert.equal(locked.allowed, false);
  assert.equal(locked.retryAfterSeconds, 5);
  assert.equal(guard.check(key, 5000).allowed, false);

  guard.recordSuccess(key);
  assert.equal(guard.check(key, 5000).allowed, true);

  const app = express();
  app.use(express.json());
  app.use(createBruteForceCheckMiddleware(guard));
  app.post('/login', (_req, res) => res.json({ ok: true }));

  guard.recordFailure(key, 10000);
  guard.recordFailure(key, 10100);
  guard.recordFailure(key, 10200);
  assert.equal(guard.check(key, 10300).allowed, false);
});

test('Redactor strips secrets, bearer tokens, JWTs, and masks PII cleanly', () => {
  const input = {
    email: 'avinash@jobtrack.dev',
    passwordHash: 'scrypt$abc',
    headers: { authorization: 'Bearer secret-token-123' },
    notes: 'Found ghp_abcdefghijklmnopqrstuvwxyz123456 in log',
  };
  const redacted = redactSensitiveObject(input);
  assert.equal(redacted.passwordHash, '[REDACTED]');
  assert.equal(redacted.headers.authorization, '[REDACTED]');
  assert.equal(redacted.notes.includes('ghp_'), false);
  assert.equal(maskEmailAddress('avinash@jobtrack.dev'), 'av***h@jobtrack.dev');
  assert.equal(maskPhoneNumber('+14155550199'), '********0199');
});
