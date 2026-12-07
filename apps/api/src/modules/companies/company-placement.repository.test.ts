import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import {
  CompanyRepository,
  CompanyReviewRepository,
  OutreachLogRepository,
  RecruiterContactRepository,
} from './company.repository.js';
import {
  DriveRegistrationRepository,
  MockTestRepository,
  PlacementCohortRepository,
  PlacementDriveRepository,
  StudentAcademicRepository,
} from '../placement/placement.repository.js';

function setupDb() {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['usr_1', 'tpo@uni.edu', 'hash', 'Placement Officer', 'placement_officer', 'active', now, now]
  );
  db.run(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['usr_stu', 'student@uni.edu', 'hash', 'Avinash Student', 'student', 'active', now, now]
  );
  return { db, now };
}

test('Company and Recruiter CRM repositories persist companies, reviews, contacts, and outreach', () => {
  const { db, now } = setupDb();
  const companies = new CompanyRepository(db);
  const reviews = new CompanyReviewRepository(db);
  const recruiters = new RecruiterContactRepository(db);
  const outreach = new OutreachLogRepository(db);

  companies.create({
    id: 'cmp_1',
    userId: 'usr_1',
    name: 'Stripe',
    slug: 'stripe',
    industry: 'Fintech',
    sizeBand: 'enterprise',
    headquarters: 'San Francisco',
    websiteUrl: 'https://stripe.com',
    careersUrl: 'https://stripe.com/jobs',
    techStack: ['Ruby', 'Go', 'TypeScript'],
    cultureNotes: 'High writing culture',
    isWatchlisted: true,
    priorityTier: 'tier_1',
    createdAt: now,
    updatedAt: now,
  });
  assert.ok(companies.findBySlug('stripe'));

  reviews.create({
    id: 'evt_r1',
    companyId: 'cmp_1',
    userId: 'usr_1',
    cultureRating: 5,
    compensationRating: 5,
    workLifeRating: 4,
    growthRating: 5,
    pros: 'Strong engineering rigor',
    cons: 'Fast pace',
    interviewDifficulty: 'hard',
    createdAt: now,
  });
  assert.equal(reviews.listByCompany('cmp_1').length, 1);

  recruiters.create({
    id: 'rec_1',
    userId: 'usr_1',
    companyId: 'cmp_1',
    companyName: 'Stripe',
    fullName: 'Neha Verma',
    email: 'neha@stripe.com',
    phone: null,
    linkedinUrl: null,
    title: 'Technical Recruiter',
    relationshipStrength: 'warm',
    nextFollowUpAt: null,
    notes: 'Met at campus tech talk',
    createdAt: now,
    updatedAt: now,
  });

  outreach.create({
    id: 'out_1',
    userId: 'usr_1',
    recruiterId: 'rec_1',
    channel: 'email',
    subject: 'Following up on Backend SWE role',
    messageBody: 'Hi Neha, sharing my updated portfolio.',
    responseReceived: false,
    sentAt: now,
    repliedAt: null,
  });
  assert.equal(outreach.listByRecruiter('rec_1').length, 1);
  db.close();
});

test('Placement cell repositories persist cohorts, student records, drives, registrations, and mock tests', () => {
  const { db, now } = setupDb();
  const cohorts = new PlacementCohortRepository(db);
  const students = new StudentAcademicRepository(db);
  const drives = new PlacementDriveRepository(db);
  const regs = new DriveRegistrationRepository(db);
  const tests = new MockTestRepository(db);

  cohorts.create({
    id: 'coh_1',
    organizationId: null,
    createdByUserId: 'usr_1',
    name: 'B.Tech CSE 2027',
    academicYear: '2026-2027',
    department: 'CSE',
    coordinatorName: 'Dr. Rao',
    targetPlacementRate: 90,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  students.create({
    id: 'usr_srec1',
    cohortId: 'coh_1',
    userId: 'usr_stu',
    rollNumber: '23CS101',
    branch: 'CSE',
    cgpa: 8.9,
    activeBacklogs: 0,
    graduationYear: 2027,
    readinessScore: 82,
    placementStatus: 'unplaced',
    placedCompany: null,
    placedPackageAnnual: null,
    mentorUserId: null,
    createdAt: now,
    updatedAt: now,
  });
  assert.ok(students.findByCohortAndUser('coh_1', 'usr_stu'));

  drives.create({
    id: 'drv_1',
    cohortId: 'coh_1',
    companyName: 'Atlassian',
    roleTitle: 'SDE-1',
    packageAnnual: 3200000,
    currency: 'INR',
    minCgpa: 7.5,
    maxBacklogs: 0,
    allowedBranches: ['CSE', 'IT'],
    driveDate: '2026-12-22',
    registrationDeadline: '2026-12-18',
    location: 'Campus',
    status: 'open',
    createdAt: now,
    updatedAt: now,
  });

  regs.create({
    id: 'evt_dr1',
    driveId: 'drv_1',
    studentUserId: 'usr_stu',
    resumeId: null,
    eligibilityPassed: true,
    eligibilityReasons: [],
    stage: 'registered',
    slotTime: '10:00 AM',
    registeredAt: now,
    updatedAt: now,
  });
  assert.equal(regs.listByDrive('drv_1').length, 1);

  tests.create({
    id: 'evt_mt1',
    cohortId: 'coh_1',
    studentUserId: 'usr_stu',
    testTitle: 'DSA Mock 1',
    category: 'coding',
    score: 88,
    maxScore: 100,
    percentile: 94.5,
    takenAt: now,
  });
  assert.equal(tests.listByStudent('usr_stu').length, 1);
  db.close();
});
