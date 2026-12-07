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
import { CompanyCrmService } from '../companies/company-crm.service.js';
import { createCompaniesRouter } from '../companies/company.routes.js';
import { JobSearchService } from '../jobs/job-search.service.js';
import { createJobsRouter } from '../jobs/job.routes.js';
import { RbacService } from '../rbac/rbac.service.js';
import { createPlacementRouter } from './placement.routes.js';
import { PlacementCellService } from './placement.service.js';

async function setupCompanyPlacementApp() {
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
    { email: 'tpo@uni.edu', password: 'TpoPassword#2026', fullName: 'TPO', role: 'placement_officer', organizationName: 'IIIT' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  const stuReg = await authService.register(
    { email: 'stu1@uni.edu', password: 'StuPassword#2026', fullName: 'Student 1', role: 'student' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  await authService.register(
    { email: 'rec@acme.dev', password: 'RecPassword#2026', fullName: 'Recruiter', role: 'recruiter', organizationName: 'Acme' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );

  const loginTpo = await authService.login({ email: 'tpo@uni.edu', password: 'TpoPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  const loginStu = await authService.login({ email: 'stu1@uni.edu', password: 'StuPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  const loginRec = await authService.login({ email: 'rec@acme.dev', password: 'RecPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });

  if (loginTpo.status !== 'authenticated' || loginStu.status !== 'authenticated' || loginRec.status !== 'authenticated') {
    throw new Error('Auth failed');
  }

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const crmService = new CompanyCrmService({ db, rbac: rbacService, audit: auditService });
  const placementService = new PlacementCellService({ db, rbac: rbacService, audit: auditService });
  const jobService = new JobSearchService({ db, rbac: rbacService, audit: auditService });

  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('cmp-plc-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use('/jobs', createJobsRouter({ jobService, rbacService, authenticate }, registry));
      apiRouter.use('/companies', createCompaniesRouter({ crmService, rbacService, authenticate }, registry));
      apiRouter.use('/placement', createPlacementRouter({ placementService, rbacService, authenticate }, registry));
    },
  });

  return {
    app,
    db,
    tpoToken: loginTpo.tokens.accessToken,
    stuToken: loginStu.tokens.accessToken,
    recToken: loginRec.tokens.accessToken,
    studentId: stuReg.user.id,
  };
}

test('Companies & Recruiter CRM API supports company ratings, outreach, and candidate shortlisting', async () => {
  const { app, db, recToken, studentId } = await setupCompanyPlacementApp();
  try {
    const cmp = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/companies',
      headers: { authorization: `Bearer ${recToken}` },
      body: { name: 'Acme Tech', industry: 'Cloud', isWatchlisted: true },
    });
    assert.equal(cmp.status, 201);

    const rev = await invokeExpressApp<{ data: { overallAverage: number } }>(app, {
      method: 'POST',
      path: `/api/v1/companies/${cmp.json.data.id}/reviews`,
      headers: { authorization: `Bearer ${recToken}` },
      body: { cultureRating: 5, compensationRating: 4, workLifeRating: 4, growthRating: 5 },
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.json.data.overallAverage, 4.5);

    const job = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/jobs',
      headers: { authorization: `Bearer ${recToken}` },
      body: {
        companyName: 'Acme Tech',
        title: 'Backend Engineer',
        location: 'Remote',
        description: 'Build distributed services in TypeScript.',
      },
    });
    assert.equal(job.status, 201);

    const shortlist = await invokeExpressApp<{ data: { stage: string } }>(app, {
      method: 'POST',
      path: '/api/v1/companies/recruiter-reviews',
      headers: { authorization: `Bearer ${recToken}` },
      body: {
        jobId: job.json.data.id,
        candidateUserId: studentId,
        stage: 'shortlisted',
        rating: 5,
        feedback: 'Strong portfolio',
      },
    });
    assert.equal(shortlist.status, 200);
    assert.equal(shortlist.json.data.stage, 'shortlisted');
  } finally {
    db.close();
  }
});

test('Placement Cell API evaluates drive eligibility, allocates slots, updates readiness, and tracks cohort rate', async () => {
  const { app, db, tpoToken, stuToken, studentId } = await setupCompanyPlacementApp();
  try {
    const coh = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/placement/cohorts',
      headers: { authorization: `Bearer ${tpoToken}` },
      body: {
        name: 'Batch 2027',
        academicYear: '2026-2027',
        department: 'CSE',
        coordinatorName: 'Dr. Rao',
      },
    });
    assert.equal(coh.status, 201);
    const cohortId = coh.json.data.id;

    await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/placement/cohorts/${cohortId}/students`,
      headers: { authorization: `Bearer ${tpoToken}` },
      body: {
        userId: studentId,
        rollNumber: '23CS042',
        branch: 'CSE',
        cgpa: 8.6,
        activeBacklogs: 0,
        graduationYear: 2027,
      },
    });

    const openDrive = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/placement/drives',
      headers: { authorization: `Bearer ${tpoToken}` },
      body: {
        cohortId,
        companyName: 'Atlassian',
        roleTitle: 'SDE-1',
        packageAnnual: 3600000,
        minCgpa: 7.5,
        maxBacklogs: 0,
        allowedBranches: ['CSE', 'ECE'],
        driveDate: '2026-12-28',
        registrationDeadline: '2026-12-24',
      },
    });
    assert.equal(openDrive.status, 201);

    const strictDrive = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/placement/drives',
      headers: { authorization: `Bearer ${tpoToken}` },
      body: {
        cohortId,
        companyName: 'QuantLab',
        roleTitle: 'Quant SWE',
        packageAnnual: 5000000,
        minCgpa: 9.2,
        maxBacklogs: 0,
        allowedBranches: ['CSE'],
        driveDate: '2026-12-29',
        registrationDeadline: '2026-12-25',
      },
    });

    const regFail = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/placement/drives/${strictDrive.json.data.id}/register`,
      headers: { authorization: `Bearer ${stuToken}` },
      body: {},
    });
    assert.equal(regFail.status, 409);

    const regOk = await invokeExpressApp<{ data: { id: string; slotTime: string } }>(app, {
      method: 'POST',
      path: `/api/v1/placement/drives/${openDrive.json.data.id}/register`,
      headers: { authorization: `Bearer ${stuToken}` },
      body: {},
    });
    assert.equal(regOk.status, 201);
    assert.ok(regOk.json.data.slotTime.includes('09:00'));

    await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/placement/mock-tests',
      headers: { authorization: `Bearer ${tpoToken}` },
      body: {
        cohortId,
        studentUserId: studentId,
        testTitle: 'Coding Mock 1',
        category: 'coding',
        score: 90,
        maxScore: 100,
      },
    });

    await invokeExpressApp(app, {
      method: 'PATCH',
      path: `/api/v1/placement/drives/${openDrive.json.data.id}/registrations/${regOk.json.data.id}`,
      headers: { authorization: `Bearer ${tpoToken}` },
      body: { stage: 'selected' },
    });

    const stats = await invokeExpressApp<{
      data: { placedCount: number; placementRatePercent: number; averagePackageAnnual: number };
    }>(app, {
      path: `/api/v1/placement/cohorts/${cohortId}/analytics`,
      headers: { authorization: `Bearer ${tpoToken}` },
    });
    assert.equal(stats.status, 200);
    assert.equal(stats.json.data.placedCount, 1);
    assert.equal(stats.json.data.placementRatePercent, 100);
    assert.equal(stats.json.data.averagePackageAnnual, 3600000);
  } finally {
    db.close();
  }
});
