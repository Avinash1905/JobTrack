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
import { createBillingRouter } from '../billing/billing.routes.js';
import { BillingService } from '../billing/billing.service.js';
import { createNotificationsRouter } from '../notifications/notification.routes.js';
import { NotificationService } from '../notifications/notification.service.js';
import { RbacService } from '../rbac/rbac.service.js';
import { createAdminRouter } from './admin.routes.js';
import { AdminService } from './admin.service.js';

async function setupPhase8App() {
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

  const adminReg = await authService.register(
    { email: 'root@jobtrack.dev', password: 'RootPassword#2026', fullName: 'Platform Admin', role: 'job_seeker' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );
  db.run("UPDATE users SET role = 'admin' WHERE id = ?;", [adminReg.user.id]);

  const userReg = await authService.register(
    { email: 'user@jobtrack.dev', password: 'UserPassword#2026', fullName: 'Avinash', role: 'job_seeker' },
    { ipAddress: '127.0.0.1', userAgent: 'test' }
  );

  const adminLogin = await authService.login({ email: 'root@jobtrack.dev', password: 'RootPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  const userLogin = await authService.login({ email: 'user@jobtrack.dev', password: 'UserPassword#2026' }, { ipAddress: '127.0.0.1', userAgent: 'test' });
  if (adminLogin.status !== 'authenticated' || userLogin.status !== 'authenticated') throw new Error('Auth failed');

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const notificationService = new NotificationService(db);
  const billingService = new BillingService({ db, rbac: rbacService, audit: auditService });
  const adminService = new AdminService({ db, rbac: rbacService, audit: auditService });

  const { app } = createApiApp({
    config,
    db,
    logger: createLogger('phase8-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use('/notifications', createNotificationsRouter({ notificationService, authenticate }, registry));
      apiRouter.use('/billing', createBillingRouter({ billingService, rbacService, authenticate }, registry));
      apiRouter.use('/admin', createAdminRouter({ adminService, rbacService, authenticate }, registry));
    },
  });

  return {
    app,
    db,
    billingService,
    adminToken: adminLogin.tokens.accessToken,
    userToken: userLogin.tokens.accessToken,
    userId: userReg.user.id,
  };
}

test('Notifications, Billing, and Admin APIs handle reminders, coupons, quotas, moderation, and flags', async () => {
  const { app, db, billingService, adminToken, userToken, userId } = await setupPhase8App();
  try {
    // 1. Notifications & Reminder Evaluation
    const rule = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/notifications/reminders',
      headers: { authorization: `Bearer ${userToken}` },
      body: { name: '24h Deadline Watch', triggerType: 'application_deadline', leadHours: 24 },
    });
    assert.equal(rule.status, 201);

    const soonIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const now = new Date().toISOString();
    db.run(
      `INSERT INTO applications (id, user_id, company_name, job_title, deadline_at, stage_entered_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      ['app_due_1', userId, 'Stripe', 'Backend SWE', soonIso, now, now, now]
    );

    const evalRes = await invokeExpressApp<{ data: { generatedCount: number } }>(app, {
      method: 'POST',
      path: '/api/v1/notifications/reminders/evaluate',
      headers: { authorization: `Bearer ${userToken}` },
    });
    assert.equal(evalRes.status, 200);
    assert.equal(evalRes.json.data.generatedCount, 1);

    const inbox = await invokeExpressApp<{ data: unknown[]; unreadCount: number }>(app, {
      path: '/api/v1/notifications',
      headers: { authorization: `Bearer ${userToken}` },
    });
    assert.equal(inbox.json.unreadCount, 1);

    // 2. Billing Coupon + Subscription + Quota Enforcement
    const couponRes = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/billing/coupons',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { code: 'LAUNCH50', discountType: 'percent', discountValue: 50 },
    });
    assert.equal(couponRes.status, 201);

    const subRes = await invokeExpressApp<{ data: { invoice: { totalCents: number } } }>(app, {
      method: 'POST',
      path: '/api/v1/billing/subscribe',
      headers: { authorization: `Bearer ${userToken}` },
      body: { planTier: 'pro', billingInterval: 'monthly', seats: 1, couponCode: 'LAUNCH50' },
    });
    assert.equal(subRes.status, 201);
    assert.equal(subRes.json.data.invoice.totalCents, 950);

    const quota = billingService.consumeMeteredQuota(userId, 'aiMatchesPerMonth', 10);
    assert.equal(quota.used, 10);
    assert.equal(quota.limit, 300);

    // 3. Admin Feature Flags, Moderation & Telemetry
    const nonAdminDenied = await invokeExpressApp(app, {
      path: '/api/v1/admin/telemetry',
      headers: { authorization: `Bearer ${userToken}` },
    });
    assert.equal(nonAdminDenied.status, 403);

    const flag = await invokeExpressApp<{ data: { enabled: boolean } }>(app, {
      method: 'PUT',
      path: '/api/v1/admin/feature-flags/ai_cover_letters',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { enabled: true, rolloutPercentage: 100, description: 'Enable AI cover letters' },
    });
    assert.equal(flag.status, 200);
    assert.equal(flag.json.data.enabled, true);

    const telemetry = await invokeExpressApp<{ data: { usersCount: number; activeSubscriptionsCount: number } }>(
      app,
      {
        path: '/api/v1/admin/telemetry',
        headers: { authorization: `Bearer ${adminToken}` },
      }
    );
    assert.equal(telemetry.status, 200);
    assert.equal(telemetry.json.data.usersCount, 2);
    assert.equal(telemetry.json.data.activeSubscriptionsCount, 1);
  } finally {
    db.close();
  }
});
