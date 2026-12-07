import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { addDays, createLogger, loadEnvConfig } from '@jobtrack/shared';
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
import { ApplicationPipelineService } from './application-pipeline.service.js';
import { createApplicationsRouter } from './application.routes.js';

async function setupAppTestHarness() {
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

  await authService.register(
    {
      email: 'candidate@jobtrack.dev',
      password: 'CandidatePassword#2026',
      fullName: 'Candidate One',
      role: 'job_seeker',
    },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  const login = await authService.login(
    { email: 'candidate@jobtrack.dev', password: 'CandidatePassword#2026' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  if (login.status !== 'authenticated') throw new Error('Expected auth');

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const appService = new ApplicationPipelineService({ db, rbac: rbacService, audit: auditService });
  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('apps-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use(
        '/applications',
        createApplicationsRouter({ appService, rbacService, authenticate }, registry)
      );
    },
  });

  return { app, db, appService, token: login.tokens.accessToken, userId: login.tokens.user.id };
}

test('Applications API supports Kanban board, stage transitions, WIP limits, SLA alerts, notes, and referrals', async () => {
  const { app, db, appService, token, userId } = await setupAppTestHarness();
  try {
    const create1 = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/applications',
      headers: { authorization: `Bearer ${token}` },
      body: {
        companyName: 'Datadog',
        jobTitle: 'Staff Distributed Systems Engineer',
        status: 'saved',
        priority: 'high',
        expectedSalary: 230000,
      },
    });
    assert.equal(create1.status, 201);
    const appId = create1.json.data.id;

    // Valid transition saved -> applied -> interviewing
    const t1 = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/applications/${appId}/transition`,
      headers: { authorization: `Bearer ${token}` },
      body: { targetStatus: 'applied', note: 'Submitted online' },
    });
    assert.equal(t1.status, 200);

    // Invalid jump applied -> offer_accepted must fail with 409
    const badJump = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/applications/${appId}/transition`,
      headers: { authorization: `Bearer ${token}` },
      body: { targetStatus: 'offer_accepted' },
    });
    assert.equal(badJump.status, 409);

    // Configure WIP limit = 1 on interviewing, move 1st app, verify 2nd fails
    await invokeExpressApp(app, {
      method: 'PATCH',
      path: '/api/v1/applications/stages/interviewing',
      headers: { authorization: `Bearer ${token}` },
      body: { wipLimit: 1 },
    });

    const t2 = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/applications/${appId}/transition`,
      headers: { authorization: `Bearer ${token}` },
      body: { targetStatus: 'interviewing' },
    });
    assert.equal(t2.status, 200);

    const create2 = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/applications',
      headers: { authorization: `Bearer ${token}` },
      body: {
        companyName: 'Vercel',
        jobTitle: 'Platform Engineer',
        status: 'applied',
      },
    });
    const wipBlocked = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/applications/${create2.json.data.id}/transition`,
      headers: { authorization: `Bearer ${token}` },
      body: { targetStatus: 'interviewing' },
    });
    assert.equal(wipBlocked.status, 409);

    // Add note & referral
    const noteRes = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/applications/${appId}/notes`,
      headers: { authorization: `Bearer ${token}` },
      body: { category: 'interview_prep', content: 'Review Raft consensus notes', isPinned: true },
    });
    assert.equal(noteRes.status, 201);

    const refRes = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: `/api/v1/applications/${appId}/referrals`,
      headers: { authorization: `Bearer ${token}` },
      body: { referrerName: 'Rohan Mehta', status: 'requested' },
    });
    assert.equal(refRes.status, 201);

    const board = await invokeExpressApp<{ data: { totalActive: number; columns: unknown[] } }>(app, {
      path: '/api/v1/applications/board',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(board.status, 200);
    assert.equal(board.json.data.totalActive, 2);

    // Check SLA alert detection 20 days in the future
    const alerts = appService.getSlaAlerts(
      { userId, email: 'candidate@jobtrack.dev', role: 'job_seeker', scopes: [] },
      addDays(new Date(), 20)
    );
    assert.equal(alerts.length, 2);
  } finally {
    db.close();
  }
});
