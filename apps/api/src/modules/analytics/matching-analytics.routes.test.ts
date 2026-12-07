import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createLogger, loadEnvConfig } from '@jobtrack/shared';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import { createApiApp } from '../../http/app.js';
import { invokeExpressApp } from '../../http/test-client.js';
import { ApplicationPipelineService } from '../applications/application-pipeline.service.js';
import { createApplicationsRouter } from '../applications/application.routes.js';
import { AuditLogService } from '../audit/audit.service.js';
import { createAuthenticateMiddleware } from '../auth/auth.middleware.js';
import { AuthService } from '../auth/auth.service.js';
import { seedRbacCatalog } from '../auth/identity.seed.js';
import { JwtService } from '../auth/jwt.service.js';
import { MfaService } from '../auth/mfa.service.js';
import { PasswordService } from '../auth/password.service.js';
import { ApiKeyRepository, SessionRepository, UserRepository } from '../auth/user.repository.js';
import { JobSearchService } from '../jobs/job-search.service.js';
import { createJobsRouter } from '../jobs/job.routes.js';
import { MatchingEngineService } from '../matching/matching.engine.js';
import { createMatchingRouter } from '../matching/matching.routes.js';
import { RbacService } from '../rbac/rbac.service.js';
import { createResumesRouter } from '../resumes/resume.routes.js';
import { ResumeService } from '../resumes/resume.service.js';
import { createAnalyticsRouter } from './analytics.routes.js';
import { AnalyticsService } from './analytics.service.js';

async function setupMatchingAnalyticsApp() {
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
    { email: 'admin@jobtrack.dev', password: 'AdminPassword#2026', fullName: 'Admin', role: 'recruiter', organizationName: 'JobTrack' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  await authService.register(
    { email: 'seeker@jobtrack.dev', password: 'SeekerPassword#2026', fullName: 'Avinash', role: 'job_seeker' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );

  const recLogin = await authService.login({ email: 'admin@jobtrack.dev', password: 'AdminPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  const seekerLogin = await authService.login({ email: 'seeker@jobtrack.dev', password: 'SeekerPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  if (recLogin.status !== 'authenticated' || seekerLogin.status !== 'authenticated') {
    throw new Error('Auth failed');
  }

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const jobService = new JobSearchService({ db, rbac: rbacService, audit: auditService });
  const appService = new ApplicationPipelineService({ db, rbac: rbacService, audit: auditService });
  const resumeService = new ResumeService({ db, rbac: rbacService, audit: auditService });
  const matchingService = new MatchingEngineService({ db });
  const analyticsService = new AnalyticsService({ db, rbac: rbacService });

  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('match-analytics-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use('/jobs', createJobsRouter({ jobService, rbacService, authenticate }, registry));
      apiRouter.use('/applications', createApplicationsRouter({ appService, rbacService, authenticate }, registry));
      apiRouter.use('/resumes', createResumesRouter({ resumeService, rbacService, authenticate }, registry));
      apiRouter.use('/matching', createMatchingRouter({ matchingService, rbacService, authenticate }, registry));
      apiRouter.use('/analytics', createAnalyticsRouter({ analyticsService, rbacService, authenticate }, registry));
    },
  });

  return { app, db, recToken: recLogin.tokens.accessToken, seekerToken: seekerLogin.tokens.accessToken };
}

test('Matching & Analytics APIs analyze resumes, rank job matches, and compute career progress reports', async () => {
  const { app, db, recToken, seekerToken } = await setupMatchingAnalyticsApp();
  try {
    await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/jobs',
      headers: { authorization: `Bearer ${recToken}` },
      body: {
        companyName: 'Stripe',
        title: 'Backend TypeScript Engineer',
        location: 'Remote',
        skills: ['TypeScript', 'PostgreSQL', 'Distributed Systems'],
        description: 'Build distributed payments APIs using TypeScript and PostgreSQL.',
      },
    });
    await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/jobs',
      headers: { authorization: `Bearer ${recToken}` },
      body: {
        companyName: 'RetailCo',
        title: 'Store Coordinator',
        location: 'Chicago',
        skills: ['Inventory', 'Scheduling'],
        description: 'Manage store floor schedules and retail operations.',
      },
    });

    const resumeRes = await invokeExpressApp<{ data: { resume: { id: string } } }>(app, {
      method: 'POST',
      path: '/api/v1/resumes',
      headers: { authorization: `Bearer ${seekerToken}` },
      body: {
        title: 'Backend Resume',
        content: {
          basics: {
            fullName: 'Avinash',
            email: 'avinash@jobtrack.dev',
            headline: 'Backend TypeScript Engineer',
            summary: 'Built distributed systems and PostgreSQL services.',
            links: [],
          },
          experience: [
            {
              company: 'TechFlow',
              title: 'SWE',
              startDate: '2024-01',
              bullets: ['Architected TypeScript services reducing p99 latency by 45%'],
            },
          ],
          skills: [{ category: 'Tech', items: ['TypeScript', 'PostgreSQL', 'Distributed Systems'] }],
        },
      },
    });
    const resumeId = resumeRes.json.data.resume.id;

    const ats = await invokeExpressApp<{ data: { atsScore: number } }>(app, {
      method: 'POST',
      path: '/api/v1/matching/analyze-resume',
      headers: { authorization: `Bearer ${seekerToken}` },
      body: {
        resumeText:
          'Avinash avinash@jobtrack.dev Summary Experience - Architected TypeScript APIs cutting latency by 40% Skills TypeScript PostgreSQL Docker',
      },
    });
    assert.equal(ats.status, 200);
    assert.ok(ats.json.data.atsScore >= 40);

    const recs = await invokeExpressApp<{
      data: Array<{ job: { companyName: string }; match: { overallMatchScore: number } }>;
    }>(app, {
      path: `/api/v1/matching/recommend-jobs/${resumeId}`,
      headers: { authorization: `Bearer ${seekerToken}` },
    });
    assert.equal(recs.status, 200);
    assert.equal(recs.json.data[0]?.job.companyName, 'Stripe');
    assert.ok(recs.json.data[0]!.match.overallMatchScore > recs.json.data[1]!.match.overallMatchScore);

    // Seed applications for analytics
    await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/applications',
      headers: { authorization: `Bearer ${seekerToken}` },
      body: { companyName: 'Stripe', jobTitle: 'Backend', status: 'interviewing', source: 'referral', expectedSalary: 200000 },
    });
    await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/applications',
      headers: { authorization: `Bearer ${seekerToken}` },
      body: { companyName: 'Beta', jobTitle: 'SWE', status: 'applied', source: 'direct', expectedSalary: 160000 },
    });

    const report = await invokeExpressApp<{
      data: {
        totalApplications: number;
        sourceEffectiveness: Array<{ source: string; responseRatePercent: number }>;
      };
    }>(app, {
      path: '/api/v1/analytics/career-report',
      headers: { authorization: `Bearer ${seekerToken}` },
    });
    assert.equal(report.status, 200);
    assert.equal(report.json.data.totalApplications, 2);
    assert.equal(report.json.data.sourceEffectiveness[0]?.source, 'referral');
    assert.equal(report.json.data.sourceEffectiveness[0]?.responseRatePercent, 100);
  } finally {
    db.close();
  }
});
