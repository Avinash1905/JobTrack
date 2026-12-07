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
import { createSkillsRoadmapRouter } from '../skills/skills-roadmap.routes.js';
import { SkillsRoadmapService } from '../skills/skills-roadmap.service.js';
import { createInterviewsRouter } from './interview.routes.js';
import { InterviewService } from './interview.service.js';

async function setupInterviewSkillsApp() {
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
      email: 'prep@jobtrack.dev',
      password: 'PrepPassword#2026',
      fullName: 'Avinash Prep',
      role: 'student',
    },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  const login = await authService.login(
    { email: 'prep@jobtrack.dev', password: 'PrepPassword#2026' },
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

  const interviewService = new InterviewService({ db, rbac: rbacService, audit: auditService });
  const skillsService = new SkillsRoadmapService({ db, rbac: rbacService });

  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('iv-skl-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use(
        '/interviews',
        createInterviewsRouter({ interviewService, rbacService, authenticate }, registry)
      );
      apiRouter.use(
        '/skills',
        createSkillsRoadmapRouter({ skillsService, rbacService, authenticate }, registry)
      );
    },
  });

  return { app, db, token: login.tokens.accessToken };
}

test('Interviews API prevents double-booking, exports ICS, and manages STAR & mock rubrics', async () => {
  const { app, db, token } = await setupInterviewSkillsApp();
  try {
    const iv1 = await invokeExpressApp<{ data: { id: string } }>(app, {
      method: 'POST',
      path: '/api/v1/interviews',
      headers: { authorization: `Bearer ${token}` },
      body: {
        companyName: 'Databricks',
        roleTitle: 'Software Engineer',
        roundName: 'Coding Round 1',
        interviewType: 'coding_challenge',
        scheduledStart: '2026-12-15T10:00:00.000Z',
        scheduledEnd: '2026-12-15T11:00:00.000Z',
        interviewerNames: ['Sam'],
      },
    });
    assert.equal(iv1.status, 201);

    const conflict = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/interviews',
      headers: { authorization: `Bearer ${token}` },
      body: {
        companyName: 'Snowflake',
        roleTitle: 'Backend Engineer',
        roundName: 'Screen',
        interviewType: 'recruiter_screen',
        scheduledStart: '2026-12-15T10:30:00.000Z',
        scheduledEnd: '2026-12-15T11:15:00.000Z',
      },
    });
    assert.equal(conflict.status, 409);

    const icsRes = await invokeExpressApp(app, {
      path: '/api/v1/interviews/calendar.ics',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(icsRes.status, 200);
    assert.ok(icsRes.text.includes('BEGIN:VCALENDAR'));
    assert.ok(icsRes.text.includes('Databricks'));

    const qRes = await invokeExpressApp<{ data: Array<{ id: string }> }>(app, {
      path: '/api/v1/interviews/questions',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(qRes.status, 200);
    assert.ok(qRes.json.data.length >= 4);

    const story = await invokeExpressApp<{ data: { strengthScore: number } }>(app, {
      method: 'POST',
      path: '/api/v1/interviews/stories',
      headers: { authorization: `Bearer ${token}` },
      body: {
        title: 'API Caching Optimization',
        competency: 'Execution',
        situation: 'Database CPU hit 92% under peak load.',
        task: 'Cut DB reads within 48 hours.',
        action: 'Designed a read-through Redis cache layer with versioned invalidation hooks and circuit breaking.',
        result: 'Reduced DB read load by 68% and p95 latency from 420ms to 45ms.',
        metrics: ['68% fewer reads'],
      },
    });
    assert.equal(story.status, 201);
    assert.ok(story.json.data.strengthScore >= 85);

    const rubric = await invokeExpressApp<{ data: { overallScore: number } }>(app, {
      method: 'POST',
      path: '/api/v1/interviews/mock-rubrics',
      headers: { authorization: `Bearer ${token}` },
      body: {
        topic: 'Rate Limiter Design',
        interviewType: 'system_design',
        problemSolvingScore: 5,
        communicationScore: 4,
        technicalDepthScore: 5,
        codeOrDesignQualityScore: 4,
      },
    });
    assert.equal(rubric.status, 201);
    assert.equal(rubric.json.data.overallScore, 4.5);
  } finally {
    db.close();
  }
});

test('Skills & Roadmaps API computes role readiness gaps and milestone completion progress', async () => {
  const { app, db, token } = await setupInterviewSkillsApp();
  try {
    await invokeExpressApp(app, {
      method: 'PUT',
      path: '/api/v1/skills/mine',
      headers: { authorization: `Bearer ${token}` },
      body: { skillName: 'TypeScript', category: 'language', proficiency: 'advanced', yearsExperience: 3 },
    });
    await invokeExpressApp(app, {
      method: 'PUT',
      path: '/api/v1/skills/mine',
      headers: { authorization: `Bearer ${token}` },
      body: { skillName: 'React', category: 'framework', proficiency: 'advanced', yearsExperience: 2 },
    });

    const gap = await invokeExpressApp<{
      data: { readinessScore: number; matchedSkills: unknown[]; gaps: unknown[] };
    }>(app, {
      path: '/api/v1/skills/gap-analysis?targetRole=Full-Stack+Engineer',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(gap.status, 200);
    assert.equal(gap.json.data.matchedSkills.length, 2);
    assert.equal(gap.json.data.gaps.length, 3);
    assert.equal(gap.json.data.readinessScore, 50);

    const roadmap = await invokeExpressApp<{
      data: { roadmap: { id: string }; milestones: Array<{ id: string }> };
    }>(app, {
      method: 'POST',
      path: '/api/v1/skills/roadmaps',
      headers: { authorization: `Bearer ${token}` },
      body: {
        title: 'Full-Stack Readiness Plan',
        targetRole: 'Full-Stack Engineer',
        milestones: [
          { title: 'Node.js Streams & Workers', weekNumber: 1 },
          { title: 'SQL Query Optimization', weekNumber: 2 },
        ],
      },
    });
    assert.equal(roadmap.status, 201);

    const rId = roadmap.json.data.roadmap.id;
    const m1 = roadmap.json.data.milestones[0]!.id;
    const mUpdate = await invokeExpressApp<{ data: { roadmap: { progressPercent: number } } }>(app, {
      method: 'PATCH',
      path: `/api/v1/skills/roadmaps/${rId}/milestones/${m1}`,
      headers: { authorization: `Bearer ${token}` },
      body: { status: 'completed' },
    });
    assert.equal(mUpdate.status, 200);
    assert.equal(mUpdate.json.data.roadmap.progressPercent, 50);

    const study = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/skills/study-sessions',
      headers: { authorization: `Bearer ${token}` },
      body: { roadmapId: rId, topic: 'PostgreSQL Indexes', durationMinutes: 60, sessionType: 'coding' },
    });
    assert.equal(study.status, 201);
  } finally {
    db.close();
  }
});
