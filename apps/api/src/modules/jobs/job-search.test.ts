import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createLogger, loadEnvConfig } from '@jobtrack/shared';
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
import { JobSearchService } from './job-search.service.js';
import { createJobsRouter } from './job.routes.js';
import { compareJobOffers } from './salary-comparison.service.js';

async function createJobTestHarness() {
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
      email: 'recruiter@acme.dev',
      password: 'RecruiterPassword#2026',
      fullName: 'Recruiter One',
      role: 'recruiter',
      organizationName: 'Acme Corp',
    },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );

  const login = await authService.login(
    { email: 'recruiter@acme.dev', password: 'RecruiterPassword#2026' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  if (login.status !== 'authenticated') throw new Error('Expected authenticated');

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const jobService = new JobSearchService({ db, rbac: rbacService, audit: auditService });
  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('jobs-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use('/jobs', createJobsRouter({ jobService, rbacService, authenticate }, registry));
    },
  });

  return { app, db, token: login.tokens.accessToken };
}

test('Jobs API supports creating, deduplicating, boolean searching, bookmarking, and saved searches', async () => {
  const { app, db, token } = await createJobTestHarness();
  try {
    const j1 = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/jobs',
      headers: { authorization: `Bearer ${token}` },
      body: {
        companyName: 'Acme Corp',
        title: 'Senior TypeScript Engineer',
        location: 'Remote',
        workMode: 'remote',
        employmentType: 'full_time',
        experienceLevel: 'senior',
        salaryMin: 160000,
        salaryMax: 200000,
        skills: ['TypeScript', 'Node.js', 'PostgreSQL'],
        description: 'Build scalable distributed APIs with TypeScript and SQLite.',
      },
    });
    assert.equal(j1.status, 201);

    const j2 = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/jobs',
      headers: { authorization: `Bearer ${token}` },
      body: {
        companyName: 'Beta Labs',
        title: 'Junior PHP Developer',
        location: 'Austin, TX',
        workMode: 'onsite',
        employmentType: 'full_time',
        experienceLevel: 'entry',
        salaryMin: 70000,
        salaryMax: 90000,
        skills: ['PHP', 'MySQL'],
        description: 'Maintain legacy PHP applications.',
      },
    });
    assert.equal(j2.status, 201);

    const search = await invokeExpressApp<{
      data: Array<{ job: { id: string; title: string }; relevanceScore: number }>;
      facets: { workModes: Record<string, number> };
    }>(app, {
      path: '/api/v1/jobs?q=typescript+AND+remote+NOT+php',
    });
    assert.equal(search.status, 200);
    assert.equal(search.json.data.length, 1);
    assert.equal(search.json.data[0]?.job.title, 'Senior TypeScript Engineer');
    assert.equal(search.json.facets.workModes.remote, 1);

    // Bookmark + Saved Search
    const bm = await invokeExpressApp(app, {
      method: 'PUT',
      path: `/api/v1/jobs/${j1.json.data.id}/bookmark`,
      headers: { authorization: `Bearer ${token}` },
      body: { folder: 'favorites', notes: 'Strong match' },
    });
    assert.equal(bm.status, 200);

    const saved = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/jobs/saved-searches',
      headers: { authorization: `Bearer ${token}` },
      body: {
        name: 'Remote TS',
        queryText: 'typescript',
        filters: { workMode: 'remote' },
      },
    });
    assert.equal(saved.status, 201);

    const runSaved = await invokeExpressApp<{ data: { totalMatches: number } }>(app, {
      method: 'POST',
      path: `/api/v1/jobs/saved-searches/${saved.json.data.id}/run`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(runSaved.status, 200);
    assert.equal(runSaved.json.data.totalMatches, 1);
  } finally {
    db.close();
  }
});

test('compareJobOffers ranks offers by purchasing-power-adjusted total compensation', () => {
  const result = compareJobOffers(
    [
      {
        id: 'off_sf',
        companyName: 'SF Giant',
        roleTitle: 'SWE',
        location: 'San Francisco',
        currency: 'USD',
        baseSalaryAnnual: 180000,
        annualBonus: 20000,
        annualEquityValue: 40000,
        signingBonus: 20000,
        signingVestingYears: 1,
        benefitsAnnualValue: 10000,
        costOfLivingIndex: 180,
        ptoDays: 20,
        remoteStipend: 0,
      },
      {
        id: 'off_remote',
        companyName: 'Remote Startup',
        roleTitle: 'Senior SWE',
        location: 'Austin / Remote',
        currency: 'USD',
        baseSalaryAnnual: 170000,
        annualBonus: 15000,
        annualEquityValue: 25000,
        signingBonus: 10000,
        signingVestingYears: 1,
        benefitsAnnualValue: 8000,
        costOfLivingIndex: 105,
        ptoDays: 25,
        remoteStipend: 2000,
      },
    ],
    'USD'
  );

  assert.equal(result.bestTotalCompId, 'off_sf');
  assert.equal(result.bestPurchasingPowerId, 'off_remote');
  assert.equal(result.offers[0]?.rank, 1);
});
