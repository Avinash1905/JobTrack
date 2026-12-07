import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { loadEnvConfig, createLogger } from '@jobtrack/shared';
import { generateTotpCode } from '@jobtrack/shared/crypto';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import { createApiApp } from '../../http/app.js';
import { invokeExpressApp } from '../../http/test-client.js';
import { AuditLogService } from '../audit/audit.service.js';
import { createAuditRouter } from '../audit/audit.routes.js';
import { RbacService } from '../rbac/rbac.service.js';
import { createAuthenticateMiddleware } from './auth.middleware.js';
import { createAuthRouter } from './auth.routes.js';
import { AuthService } from './auth.service.js';
import { seedRbacCatalog } from './identity.seed.js';
import { JwtService } from './jwt.service.js';
import { MfaService } from './mfa.service.js';
import { PasswordService } from './password.service.js';
import { ApiKeyRepository, SessionRepository, UserRepository } from './user.repository.js';

function createAuthTestApp() {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  seedRbacCatalog(db);

  const config = loadEnvConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
  const passwords = new PasswordService(1024);
  const jwtService = new JwtService(config.JWT_ACCESS_SECRET, config.JWT_ACCESS_TTL_SECONDS);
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
    logger: createLogger('auth-test', 'silent'),
    mountModules: (apiRouter, registry) => {
      apiRouter.use(
        '/auth',
        createAuthRouter({ db, authService, mfaService, jwtService, rbacService }, registry)
      );
      apiRouter.use(
        '/audit-logs',
        createAuditRouter({ auditService, rbacService, authenticate }, registry)
      );
    },
  });

  return { app, db };
}

test('Auth API supports register, login, refresh rotation with reuse detection, MFA, API keys, and audit logs', async () => {
  const { app, db } = createAuthTestApp();

  try {
    const reg = await invokeExpressApp<{ data: { user: { id: string; email: string } } }>(app, {
      method: 'POST',
      path: '/api/v1/auth/register',
      body: {
        email: 'avinash@jobtrack.dev',
        password: 'AvinashPassword#2026',
        fullName: 'Avinash',
        role: 'job_seeker',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.data.user.email, 'avinash@jobtrack.dev');

    const loginRes = await invokeExpressApp<{
      data: { status: string; tokens: { accessToken: string; refreshToken: string } };
    }>(app, {
      method: 'POST',
      path: '/api/v1/auth/login',
      body: { email: 'avinash@jobtrack.dev', password: 'AvinashPassword#2026' },
    });
    assert.equal(loginRes.status, 200);
    const { accessToken, refreshToken } = loginRes.json.data.tokens;

    const meRes = await invokeExpressApp<{ data: { user: { email: string }; permissions: string[] } }>(
      app,
      {
        path: '/api/v1/auth/me',
        headers: { authorization: `Bearer ${accessToken}` },
      }
    );
    assert.equal(meRes.status, 200);
    assert.ok(meRes.json.data.permissions.includes('application:write'));

    // Rotate refresh token
    const refreshed = await invokeExpressApp<{ data: { accessToken: string; refreshToken: string } }>(
      app,
      {
        method: 'POST',
        path: '/api/v1/auth/refresh',
        body: { refreshToken },
      }
    );
    assert.equal(refreshed.status, 200);
    assert.notEqual(refreshed.json.data.refreshToken, refreshToken);

    // Reusing old refresh token triggers revocation
    const reused = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/auth/refresh',
      body: { refreshToken },
    });
    assert.equal(reused.status, 401);

    // Re-login and test MFA enrollment + challenge flow
    const login2 = await invokeExpressApp<{
      data: { tokens: { accessToken: string } };
    }>(app, {
      method: 'POST',
      path: '/api/v1/auth/login',
      body: { email: 'avinash@jobtrack.dev', password: 'AvinashPassword#2026' },
    });
    const tok2 = login2.json.data.tokens.accessToken;

    const enroll = await invokeExpressApp<{
      data: { deviceId: string; secret: string; backupCodes: string[] };
    }>(app, {
      method: 'POST',
      path: '/api/v1/auth/mfa/enroll',
      headers: { authorization: `Bearer ${tok2}` },
      body: { label: 'Phone' },
    });
    assert.equal(enroll.status, 201);

    const code = generateTotpCode(enroll.json.data.secret);
    const verifyMfa = await invokeExpressApp(app, {
      method: 'POST',
      path: '/api/v1/auth/mfa/verify',
      headers: { authorization: `Bearer ${tok2}` },
      body: { deviceId: enroll.json.data.deviceId, code },
    });
    assert.equal(verifyMfa.status, 200);

    const mfaLogin = await invokeExpressApp<{ data: { status: string; challengeToken: string } }>(
      app,
      {
        method: 'POST',
        path: '/api/v1/auth/login',
        body: { email: 'avinash@jobtrack.dev', password: 'AvinashPassword#2026' },
      }
    );
    assert.equal(mfaLogin.json.data.status, 'mfa_required');

    const mfaComplete = await invokeExpressApp<{ data: { tokens: { accessToken: string } } }>(
      app,
      {
        method: 'POST',
        path: '/api/v1/auth/mfa/challenge',
        body: {
          challengeToken: mfaLogin.json.data.challengeToken,
          code: enroll.json.data.backupCodes[0],
        },
      }
    );
    assert.equal(mfaComplete.status, 200);

    // Create API key and authenticate with X-API-Key
    const apiKeyCreate = await invokeExpressApp<{ data: { plaintextKey: string } }>(app, {
      method: 'POST',
      path: '/api/v1/auth/api-keys',
      headers: { authorization: `Bearer ${mfaComplete.json.data.tokens.accessToken}` },
      body: { name: 'CI Script', scopes: ['audit:read'] },
    });
    assert.equal(apiKeyCreate.status, 201);

    const auditRes = await invokeExpressApp<{ data: unknown[] }>(app, {
      path: '/api/v1/audit-logs',
      headers: { 'x-api-key': apiKeyCreate.json.data.plaintextKey },
    });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.json.data.length >= 3);
  } finally {
    db.close();
  }
});
