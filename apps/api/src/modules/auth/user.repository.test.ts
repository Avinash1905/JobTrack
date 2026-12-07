import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import {
  ApiKeyRepository,
  MfaDeviceRepository,
  RefreshTokenRepository,
  SessionRepository,
  UserRepository,
} from './user.repository.js';
import { seedRbacCatalog } from './identity.seed.js';

function setupIdentityDb() {
  const db = createDatabaseConnection(':memory:');
  const runner = new MigrationRunner(db);
  runner.migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  return db;
}

test('User, Session, RefreshToken, MFA, and ApiKey repositories persist and query cleanly', () => {
  const db = setupIdentityDb();
  const users = new UserRepository(db);
  const sessions = new SessionRepository(db);
  const tokens = new RefreshTokenRepository(db);
  const mfa = new MfaDeviceRepository(db);
  const keys = new ApiKeyRepository(db);

  const now = new Date().toISOString();
  users.create({
    id: 'usr_001',
    email: 'Avinash@JobTrack.dev',
    passwordHash: 'scrypt:salt:hash',
    fullName: 'Avinash',
    role: 'job_seeker',
    status: 'active',
    emailVerifiedAt: now,
    mfaEnabled: false,
    organizationId: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  });

  const found = users.findByEmail('avinash@jobtrack.dev');
  assert.ok(found);
  assert.equal(found.fullName, 'Avinash');

  sessions.create({
    id: 'ses_001',
    userId: 'usr_001',
    ipAddress: '127.0.0.1',
    userAgent: 'TestAgent',
    deviceLabel: 'Laptop',
    lastActiveAt: now,
    expiresAt: '2099-01-01T00:00:00Z',
    revokedAt: null,
    createdAt: now,
  });
  assert.equal(sessions.listActiveByUser('usr_001').length, 1);

  tokens.create({
    id: 'tok_001',
    userId: 'usr_001',
    sessionId: 'ses_001',
    tokenHash: 'hash_abc',
    familyId: 'fam_001',
    expiresAt: '2099-01-01T00:00:00Z',
    usedAt: null,
    revokedAt: null,
    createdAt: now,
  });
  assert.ok(tokens.findByTokenHash('hash_abc'));

  mfa.create({
    id: 'mfa_001',
    userId: 'usr_001',
    label: 'Authenticator',
    secretEncrypted: 'SECRET',
    backupCodesHash: ['h1', 'h2'],
    verifiedAt: now,
    lastUsedAt: null,
    createdAt: now,
  });
  assert.ok(mfa.findPrimaryVerifiedByUser('usr_001'));

  keys.create({
    id: 'key_001',
    userId: 'usr_001',
    name: 'CLI Key',
    keyPrefix: 'jt_live_',
    keyHash: 'kh_123',
    scopes: ['job:read', 'application:write'],
    lastUsedAt: null,
    expiresAt: null,
    revokedAt: null,
    createdAt: now,
  });
  assert.equal(keys.listByUser('usr_001').length, 1);

  db.close();
});

test('seedRbacCatalog seeds roles, permissions, and role mappings idempotently', () => {
  const db = setupIdentityDb();
  const first = seedRbacCatalog(db);
  assert.equal(first.rolesSeeded, 6);
  assert.equal(first.permissionsSeeded, 25);

  const second = seedRbacCatalog(db);
  assert.equal(second.rolesSeeded, 6);

  const count = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM role_permissions WHERE role_name = ?;', [
    'admin',
  ]);
  assert.equal(count?.c, 25);
  db.close();
});
