import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import { seedRbacCatalog } from '../auth/identity.seed.js';
import { RbacService } from '../rbac/rbac.service.js';
import { AuditLogService } from '../audit/audit.service.js';

function createMigratedDb() {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  seedRbacCatalog(db);
  return db;
}

test('RbacService enforces role permissions and resource ownership boundaries', () => {
  const db = createMigratedDb();
  const rbac = new RbacService(db);

  const student = {
    userId: 'usr_s1',
    email: 'student@uni.edu',
    role: 'student' as const,
    scopes: [],
  };

  assert.equal(rbac.hasPermission(student, 'job:read'), true);
  assert.equal(rbac.hasPermission(student, 'admin:users'), false);
  assert.throws(() => rbac.assertPermission(student, 'admin:users'), /Missing required permission/);

  rbac.assertResourceAccess(student, { ownerUserId: 'usr_s1' });
  assert.throws(
    () => rbac.assertResourceAccess(student, { ownerUserId: 'usr_other' }),
    /do not have access/
  );

  const officer = {
    userId: 'usr_po1',
    email: 'tpo@uni.edu',
    role: 'placement_officer' as const,
    organizationId: 'org_uni_1',
    scopes: [],
  };
  rbac.assertResourceAccess(officer, { ownerUserId: 'usr_s1', organizationId: 'org_uni_1' });

  db.close();
});

test('AuditLogService records and filters immutable audit events', () => {
  const db = createMigratedDb();
  const audit = new AuditLogService(db);

  db.run(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['usr_1', 'a@b.com', 'hash', 'Avinash', 'job_seeker', 'active', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z']
  );

  audit.record({
    actorUserId: 'usr_1',
    actorRole: 'job_seeker',
    action: 'create',
    entityType: 'application',
    entityId: 'app_1',
    after: { company: 'Stripe', status: 'applied' },
  });
  audit.record({
    actorUserId: 'usr_1',
    actorRole: 'job_seeker',
    action: 'stage_changed',
    entityType: 'application',
    entityId: 'app_1',
    before: { status: 'applied' },
    after: { status: 'interviewing' },
  });

  const page = audit.query({ entityType: 'application', entityId: 'app_1' });
  assert.equal(page.items.length, 2);
  assert.equal(page.items[0]?.entityId, 'app_1');

  db.close();
});
