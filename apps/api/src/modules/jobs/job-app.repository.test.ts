import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import { JobBookmarkRepository, JobRepository, SavedSearchRepository } from './job.repository.js';
import { normalizeAnnualSalary } from './job.types.js';
import {
  ApplicationEventRepository,
  ApplicationNoteRepository,
  ApplicationRepository,
  PipelineStageRepository,
  ReferralRepository,
} from '../applications/application.repository.js';

function setupDb() {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['usr_1', 'avinash@jobtrack.dev', 'hash', 'Avinash', 'job_seeker', 'active', now, now]
  );
  return { db, now };
}

test('JobRepository, SavedSearchRepository, and JobBookmarkRepository persist job catalog data', () => {
  const { db, now } = setupDb();
  const jobs = new JobRepository(db);
  const searches = new SavedSearchRepository(db);
  const bookmarks = new JobBookmarkRepository(db);

  assert.equal(normalizeAnnualSalary(100, 'hourly'), 208000);
  assert.equal(normalizeAnnualSalary(10000, 'monthly'), 120000);

  jobs.create({
    id: 'job_1',
    externalId: null,
    fingerprint: 'fp_stripe_backend',
    postedByUserId: 'usr_1',
    organizationId: null,
    companyName: 'Stripe',
    title: 'Senior Backend Engineer',
    slug: 'stripe-senior-backend-engineer',
    department: 'Payments',
    location: 'Remote',
    workMode: 'remote',
    employmentType: 'full_time',
    experienceLevel: 'senior',
    salaryMin: 180000,
    salaryMax: 220000,
    salaryCurrency: 'USD',
    salaryPeriod: 'annual',
    normalizedAnnualMin: 180000,
    normalizedAnnualMax: 220000,
    description: 'Build distributed payments APIs in TypeScript and Go.',
    requirements: ['5+ years distributed systems'],
    skills: ['TypeScript', 'PostgreSQL', 'Distributed Systems'],
    benefits: ['Health', 'Equity'],
    applyUrl: 'https://stripe.com/jobs/1',
    source: 'internal',
    status: 'open',
    applicationDeadline: null,
    viewCount: 0,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  assert.ok(jobs.findByFingerprint('fp_stripe_backend'));
  jobs.incrementViews('job_1');
  assert.equal(jobs.requireById('job_1').viewCount, 1);

  searches.create({
    id: 'sch_1',
    userId: 'usr_1',
    name: 'Remote TypeScript',
    queryText: 'typescript AND remote',
    filters: { workMode: 'remote' },
    alertFrequency: 'daily',
    lastRunAt: null,
    lastMatchCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  assert.equal(searches.listByUser('usr_1').length, 1);

  bookmarks.upsert('usr_1', 'job_1', 'top-picks', 'Great comp');
  assert.equal(bookmarks.listJobIds('usr_1').length, 1);
  assert.equal(bookmarks.remove('usr_1', 'job_1'), true);

  db.close();
});

test('Application repositories persist applications, stages, notes, events, and referrals', () => {
  const { db, now } = setupDb();
  const apps = new ApplicationRepository(db);
  const stages = new PipelineStageRepository(db);
  const notes = new ApplicationNoteRepository(db);
  const events = new ApplicationEventRepository(db);
  const referrals = new ReferralRepository(db);

  stages.create({
    id: 'stg_1',
    userId: 'usr_1',
    key: 'applied',
    label: 'Applied',
    sortOrder: 1,
    wipLimit: 25,
    slaDays: 7,
    color: '#4f46e5',
    isTerminal: false,
    createdAt: now,
  });
  assert.equal(stages.listByUser('usr_1').length, 1);

  apps.create({
    id: 'app_1',
    userId: 'usr_1',
    jobId: null,
    resumeId: null,
    companyName: 'Linear',
    jobTitle: 'Product Engineer',
    jobUrl: null,
    location: 'Remote',
    workMode: 'remote',
    employmentType: 'full_time',
    status: 'applied',
    stageKey: 'applied',
    priority: 'high',
    source: 'referral',
    expectedSalary: 190000,
    offeredSalary: null,
    currency: 'USD',
    matchScore: 88,
    appliedAt: now,
    deadlineAt: null,
    followUpAt: null,
    stageEnteredAt: now,
    archivedAt: null,
    tags: ['product', 'typescript'],
    customFields: {},
    createdAt: now,
    updatedAt: now,
  });

  assert.equal(apps.countByStage('usr_1').applied, 1);

  notes.create({
    id: 'nte_1',
    applicationId: 'app_1',
    userId: 'usr_1',
    category: 'research',
    content: 'Review sync engine architecture blog post.',
    isPinned: true,
    createdAt: now,
    updatedAt: now,
  });
  assert.equal(notes.listByApplication('app_1').length, 1);

  events.create({
    id: 'evt_1',
    applicationId: 'app_1',
    userId: 'usr_1',
    eventType: 'stage_changed',
    fromStage: 'saved',
    toStage: 'applied',
    summary: 'Submitted application with tailored resume',
    metadata: {},
    occurredAt: now,
  });
  assert.equal(events.listByApplication('app_1').length, 1);

  referrals.create({
    id: 'ref_1',
    applicationId: 'app_1',
    userId: 'usr_1',
    referrerName: 'Priya Sharma',
    referrerEmail: 'priya@linear.app',
    referrerRole: 'Staff Engineer',
    relationship: 'Former colleague',
    status: 'submitted',
    requestedAt: now,
    submittedAt: now,
    notes: 'Submitted internal referral link',
    createdAt: now,
    updatedAt: now,
  });
  assert.equal(referrals.listByApplication('app_1').length, 1);

  db.close();
});
