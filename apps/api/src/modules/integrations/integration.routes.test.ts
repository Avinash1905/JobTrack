import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createLogger, loadEnvConfig } from '@jobtrack/shared';
import { verifyHmacSignature } from '@jobtrack/shared/crypto';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import { createApiApp } from '../../http/app.js';
import { invokeExpressApp } from '../../http/test-client.js';
import { AuditLogService } from '../audit/audit.service.js';
import { createAuthenticateMiddleware } from '../auth/auth.middleware.js';
import { AuthService } from '../auth/auth.service.js';
import { seedRbacCatalog } from '../auth/identity.seed.js';
import { JwtService } from '../auth/jwt.service.js';
import { MfaService } from '../auth/mfa.service.js';
import { PasswordService } from '../auth/password.service.js';
import { ApiKeyRepository, SessionRepository, UserRepository } from '../auth/user.repository.js';
import { RbacService } from '../rbac/rbac.service.js';
import { parseCsv, serializeCsv } from './csv-engine.js';
import { createIntegrationsRouter } from './integration.routes.js';
import { IntegrationService } from './integration.service.js';

test('CSV engine parses quoted commas and escapes output cleanly', () => {
  const raw = 'companyName,jobTitle,notes\n"Stripe, Inc.","Backend SWE","Great ""team"" fit"\n';
  const rows = parseCsv(raw);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.companyName, 'Stripe, Inc.');
  assert.equal(rows[0]?.notes, 'Great "team" fit');

  const out = serializeCsv(['companyName', 'jobTitle'], rows);
  assert.ok(out.includes('"Stripe, Inc.",Backend SWE'));
});

test('IntegrationService imports CSV applications, exports CSV, and dispatches HMAC-signed webhooks', async () => {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  seedRbacCatalog(db);

  const config = loadEnvConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
  const passwords = new PasswordService(1024);
  const jwtService = new JwtService(config.JWT_ACCESS_SECRET, 900);
  const mfaService = new MfaService(db);
  const rbacService = new RbacService(db);
  const auditService = new AuditLogService(db);
  const authService = new AuthService({
    db,
    config,
    passwords,
    jwt: jwtService,
    mfa: mfaService,
    rbac: rbacService,
    audit: auditService,
  });

  const reg = await authService.register(
    { email: 'int@jobtrack.dev', password: 'IntPassword#2026', fullName: 'Avinash', role: 'job_seeker' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  const login = await authService.login({ email: 'int@jobtrack.dev', password: 'IntPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  if (login.status !== 'authenticated') throw new Error('Auth failed');

  const captured: Array<{ sig: string; body: string }> = [];
  const integrationService = new IntegrationService({
    db,
    rbac: rbacService,
    audit: auditService,
    transport: async (_url, headers, body) => {
      captured.push({ sig: headers['X-JobTrack-Signature'] ?? '', body });
      return { status: 200, ok: true };
    },
  });

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('int-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use('/integrations', createIntegrationsRouter({ integrationService, rbacService, authenticate }, registry));
    },
  });

  try {
    const csv = 'companyName,jobTitle,status\nStripe,Backend Engineer,applied\n,BadRow,applied\n';
    const imp = await invokeExpressApp<{ data: { totalRows: number; importedRows: number; failedRows: number } }>(
      app,
      {
        method: 'POST',
        path: '/api/v1/integrations/import/applications',
        headers: { authorization: `Bearer ${login.tokens.accessToken}` },
        body: { format: 'csv', content: csv },
      }
    );
    assert.equal(imp.status, 201);
    assert.equal(imp.json.data.importedRows, 1);
    assert.equal(imp.json.data.failedRows, 1);

    const exp = await invokeExpressApp(app, {
      path: '/api/v1/integrations/export/applications?format=csv',
      headers: { authorization: `Bearer ${login.tokens.accessToken}` },
    });
    assert.equal(exp.status, 200);
    assert.ok(exp.text.includes('Stripe,Backend Engineer'));

    const hook = await invokeExpressApp<{ data: { id: string; secret: string } }>(app, {
      method: 'POST',
      path: '/api/v1/integrations/webhooks',
      headers: { authorization: `Bearer ${login.tokens.accessToken}` },
      body: { url: 'https://example.com/hook', events: ['application.created'] },
    });
    assert.equal(hook.status, 201);

    const deliveries = await integrationService.dispatchEvent(reg.user.id, 'application.created', {
      applicationId: 'app_1',
    });
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0]?.status, 'delivered');
    assert.equal(
      verifyHmacSignature(hook.json.data.secret, captured[0]!.body, captured[0]!.sig.replace('sha256=', '')),
      true
    );
  } finally {
    db.close();
  }
});
