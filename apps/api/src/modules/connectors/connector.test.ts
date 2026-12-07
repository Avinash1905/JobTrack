import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import { AuditLogService } from '../audit/audit.service.js';
import { FeedConnectorService } from './connector.service.js';
import { normalizeAshbyFeed, normalizeGreenhouseFeed, normalizeLeverFeed } from './provider-normalizers.js';

function seedRecruiter(db: ReturnType<typeof createDatabaseConnection>) {
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, full_name, password_hash, role, status, created_at, updated_at)
     VALUES ('usr_rec_feed', 'rec@acme.dev', 'Riya Recruiter', 'hash1', 'recruiter', 'active', ?, ?);`,
    [now, now],
  );
}

test('Provider normalizers extract skills, salaries, work mode, and clean HTML', () => {
  const gh = normalizeGreenhouseFeed('Acme Cloud', {
    jobs: [
      {
        id: 101,
        title: 'Senior Backend Engineer',
        location: { name: 'Remote - San Francisco' },
        departments: [{ name: 'Platform' }],
        content: '<p>Build microservices in <b>Go</b>, Kubernetes, PostgreSQL. Comp: $180k - $220k.</p>',
        absolute_url: 'https://boards.greenhouse.io/acme/jobs/101',
      },
    ],
  });
  assert.equal(gh.length, 1);
  assert.equal(gh[0]!.workMode, 'remote');
  assert.equal(gh[0]!.experienceLevel, 'senior');
  assert.ok(gh[0]!.skills.includes('Kubernetes'));
  assert.equal(gh[0]!.salaryMin, 180000);
  assert.equal(gh[0]!.salaryMax, 220000);

  const lever = normalizeLeverFeed('Beta AI', [
    {
      id: 'lv-1',
      text: 'Staff ML Engineer',
      workplaceType: 'hybrid',
      categories: { department: 'AI', location: 'New York' },
      descriptionPlain: 'Python, PyTorch, AWS infrastructure.',
    },
  ]);
  assert.equal(lever[0]!.workMode, 'hybrid');
  assert.equal(lever[0]!.experienceLevel, 'staff');

  const ashby = normalizeAshbyFeed('Gamma Labs', {
    jobs: [{ id: 'ash-1', title: 'Software Engineer Intern', isRemote: true, descriptionPlain: 'TypeScript & React' }],
  });
  assert.equal(ashby[0]!.employmentType, 'internship');
  assert.equal(ashby[0]!.workMode, 'remote');
});

test('FeedConnectorService blocks SSRF URLs, deduplicates fingerprints, and expires removed postings', () => {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  seedRecruiter(db);

  const service = new FeedConnectorService({ db, audit: new AuditLogService(db) });
  const recruiter: AuthPrincipal = {
    userId: 'usr_rec_feed',
    email: 'rec@acme.dev',
    role: 'recruiter',
    scopes: [],
  };

  assert.throws(() =>
    service.createConnector(recruiter, {
      name: 'Unsafe',
      provider: 'greenhouse',
      companyName: 'Acme',
      feedUrl: 'https://169.254.169.254/latest/meta-data',
    }),
  );

  const connector = service.createConnector(recruiter, {
    name: 'Acme Greenhouse Feed',
    provider: 'greenhouse',
    companyName: 'Acme',
    feedUrl: 'https://boards-api.greenhouse.io/v1/boards/acme/jobs',
  });

  const run1 = service.ingestPayload(recruiter, connector.id, {
    jobs: [
      { id: '1', title: 'Senior API Engineer', location: { name: 'Remote' }, content: 'TypeScript PostgreSQL' },
      { id: '2', title: 'Frontend Engineer', location: { name: 'Austin' }, content: 'React TypeScript' },
    ],
  });
  assert.equal(run1.insertedCount, 2);
  assert.equal(run1.updatedCount, 0);

  const run2 = service.ingestPayload(
    recruiter,
    connector.id,
    {
      jobs: [{ id: '1', title: 'Senior API Engineer (Updated)', location: { name: 'Remote' }, content: 'TypeScript PostgreSQL' }],
    },
    true,
  );
  assert.equal(run2.insertedCount, 0);
  assert.equal(run2.updatedCount, 1);
  assert.equal(run2.expiredCount, 1);

  db.close();
});
