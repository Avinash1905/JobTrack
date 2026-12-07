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
import { createProfilesRouter } from '../profiles/profile.routes.js';
import { ProfileService } from '../profiles/profile.service.js';
import { RbacService } from '../rbac/rbac.service.js';
import { createResumesRouter } from './resume.routes.js';
import { ResumeService } from './resume.service.js';

async function setupProfileResumeApp() {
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
      email: 'avinash.pr@jobtrack.dev',
      password: 'AvinashPassword#2026',
      fullName: 'Avinash',
      role: 'job_seeker',
    },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  const login = await authService.login(
    { email: 'avinash.pr@jobtrack.dev', password: 'AvinashPassword#2026' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  if (login.status !== 'authenticated') throw new Error('Auth failed');

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const profileService = new ProfileService({ db, rbac: rbacService, audit: auditService });
  const resumeService = new ResumeService({ db, rbac: rbacService, audit: auditService });

  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('prf-res-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use(
        '/profiles',
        createProfilesRouter({ profileService, rbacService, authenticate }, registry)
      );
      apiRouter.use(
        '/resumes',
        createResumesRouter({ resumeService, rbacService, authenticate }, registry)
      );
    },
  });

  return { app, db, token: login.tokens.accessToken };
}

test('Profiles API computes completeness and exposes public portfolios when enabled', async () => {
  const { app, db, token } = await setupProfileResumeApp();
  try {
    const update = await invokeExpressApp<{
      data: { completenessBreakdown: { score: number }; profile: { slug: string } };
    }>(app, {
      method: 'PUT',
      path: '/api/v1/profiles/me',
      headers: { authorization: `Bearer ${token}` },
      body: {
        slug: 'avinash-portfolio',
        headline: 'Senior Full-Stack Engineer',
        summary: 'Building high-reliability web platforms and distributed backend services.',
        githubUrl: 'https://github.com/Avinash1905',
        isPublic: true,
        targetRoles: ['Senior Software Engineer'],
      },
    });
    assert.equal(update.status, 200);
    assert.equal(update.json.data.completenessBreakdown.score, 50);

    await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/profiles/me/experiences',
      headers: { authorization: `Bearer ${token}` },
      body: {
        company: 'CloudCore',
        title: 'Backend Engineer',
        startDate: '2024-01',
        isCurrent: true,
        achievements: ['Cut p99 latency by 42%'],
      },
    });

    const pub = await invokeExpressApp<{
      data: { experiences: unknown[]; completenessBreakdown: { score: number } };
    }>(app, {
      path: '/api/v1/profiles/public/avinash-portfolio',
    });
    assert.equal(pub.status, 200);
    assert.equal(pub.json.data.experiences.length, 1);
    assert.equal(pub.json.data.completenessBreakdown.score, 65);
  } finally {
    db.close();
  }
});

test('Resumes API supports versioning, diffing, cover letter generation, and Markdown/JSON/PDF export', async () => {
  const { app, db, token } = await setupProfileResumeApp();
  try {
    const baseDoc = {
      basics: {
        fullName: 'Avinash',
        email: 'avinash@jobtrack.dev',
        headline: 'Full-Stack Engineer',
        summary: 'Experienced engineer building scalable TypeScript and Python systems.',
        links: [],
      },
      sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills', 'certifications'],
      experience: [
        {
          company: 'Acme',
          title: 'Software Engineer',
          startDate: '2024-01',
          bullets: ['Reduced build times by 40%'],
        },
      ],
      education: [
        {
          institution: 'IIIT',
          degree: 'B.Tech',
          fieldOfStudy: 'CS',
          startDate: '2020',
          endDate: '2024',
        },
      ],
      projects: [],
      skills: [{ category: 'Core', items: ['TypeScript', 'Node.js', 'React', 'SQLite', 'Python'] }],
      certifications: [],
    };

    const created = await invokeExpressApp<{ data: { resume: { id: string; atsScore: number } } }>(
      app,
      {
        method: 'POST',
        path: '/api/v1/resumes',
        headers: { authorization: `Bearer ${token}` },
        body: { title: 'Principal SWE Resume', content: baseDoc },
      }
    );
    assert.equal(created.status, 201);
    assert.equal(created.json.data.resume.atsScore, 100);
    const resumeId = created.json.data.resume.id;

    // Add v2 adding GraphQL skill
    const v2Doc = {
      ...baseDoc,
      skills: [{ category: 'Core', items: ['TypeScript', 'Node.js', 'React', 'SQLite', 'Python', 'GraphQL'] }],
    };
    const v2 = await invokeExpressApp(app, {
      method: 'POST',
      path: `/api/v1/resumes/${resumeId}/versions`,
      headers: { authorization: `Bearer ${token}` },
      body: { label: 'Tailored v2', changeSummary: 'Added GraphQL', content: v2Doc },
    });
    assert.equal(v2.status, 201);

    const diff = await invokeExpressApp<{ data: { addedSkills: string[] } }>(app, {
      path: `/api/v1/resumes/${resumeId}/diff?from=1&to=2`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(diff.status, 200);
    assert.deepEqual(diff.json.data.addedSkills, ['GraphQL']);

    const mdExport = await invokeExpressApp(app, {
      path: `/api/v1/resumes/${resumeId}/export?format=markdown`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(mdExport.status, 200);
    assert.ok(mdExport.text.includes('# Avinash'));

    const pdfExport = await invokeExpressApp(app, {
      path: `/api/v1/resumes/${resumeId}/export?format=pdf`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(pdfExport.status, 200);
    assert.ok(pdfExport.text.startsWith('%PDF-1.4'));

    const clRes = await invokeExpressApp<{ data: { bodyMarkdown: string } }>(app, {
      method: 'POST',
      path: '/api/v1/resumes/cover-letters/generate',
      headers: { authorization: `Bearer ${token}` },
      body: {
        resumeId,
        companyName: 'Stripe',
        roleTitle: 'Staff Engineer',
        tone: 'technical',
      },
    });
    assert.equal(clRes.status, 201);
    assert.ok(clRes.json.data.bodyMarkdown.includes('Stripe'));
  } finally {
    db.close();
  }
});
