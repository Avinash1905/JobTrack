import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import {
  InterviewRepository,
  MockRubricRepository,
  PrepQuestionRepository,
  StarStoryRepository,
} from './interview.repository.js';
import {
  CareerRoadmapRepository,
  RoadmapMilestoneRepository,
  SkillCatalogRepository,
  StudySessionRepository,
  UserSkillRepository,
} from '../skills/skills.repository.js';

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

test('Interview repositories detect overlapping slots and persist prep stories & rubrics', () => {
  const { db, now } = setupDb();
  const interviews = new InterviewRepository(db);
  const questions = new PrepQuestionRepository(db);
  const stories = new StarStoryRepository(db);
  const rubrics = new MockRubricRepository(db);

  interviews.create({
    id: 'int_1',
    userId: 'usr_1',
    applicationId: null,
    companyName: 'Stripe',
    roleTitle: 'Backend Engineer',
    roundName: 'System Design',
    interviewType: 'system_design',
    status: 'scheduled',
    outcome: 'pending',
    scheduledStart: '2026-12-10T14:00:00.000Z',
    scheduledEnd: '2026-12-10T15:00:00.000Z',
    timezone: 'UTC',
    locationOrLink: 'https://meet.example.com/123',
    interviewerNames: ['Alex'],
    prepChecklist: [{ item: 'Review idempotency keys', done: true }],
    debriefNotes: null,
    confidenceRating: null,
    createdAt: now,
    updatedAt: now,
  });

  const conflicts = interviews.findOverlapping(
    'usr_1',
    '2026-12-10T14:30:00.000Z',
    '2026-12-10T15:30:00.000Z'
  );
  assert.equal(conflicts.length, 1);

  questions.create({
    id: 'qst_1',
    userId: 'usr_1',
    category: 'system_design',
    difficulty: 'hard',
    companyTag: 'Stripe',
    roleTag: 'Backend',
    questionText: 'Design an idempotent payment ledger',
    sampleAnswerMarkdown: 'Use idempotency keys with serializable ledger entries.',
    keyPoints: ['Idempotency', 'Double-entry ledger'],
    isCurated: false,
    practiceCount: 1,
    lastPracticedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  stories.create({
    id: 'str_1',
    userId: 'usr_1',
    title: 'Zero-Downtime DB Migration',
    competency: 'Ownership',
    situation: 'Legacy table lock risked outage.',
    task: 'Migrate 20M rows cleanly.',
    action: 'Implemented dual-write and phased backfill.',
    result: 'Zero downtime and 45% faster queries.',
    metrics: ['0 downtime', '45% faster'],
    tags: ['databases', 'ownership'],
    strengthScore: 95,
    createdAt: now,
    updatedAt: now,
  });

  rubrics.create({
    id: 'rbc_1',
    userId: 'usr_1',
    interviewId: 'int_1',
    topic: 'Payment Ledger',
    interviewType: 'system_design',
    problemSolvingScore: 5,
    communicationScore: 4,
    technicalDepthScore: 5,
    codeOrDesignQualityScore: 4,
    overallScore: 4.5,
    strengths: 'Clear partitioning strategy',
    improvements: 'Cover failure recovery earlier',
    evaluatedAt: now,
  });

  assert.equal(stories.listByUser('usr_1').length, 1);
  assert.equal(rubrics.listByUser('usr_1').length, 1);
  db.close();
});

test('Skills and career roadmap repositories persist skills, milestones, and study sessions', () => {
  const { db, now } = setupDb();
  const catalog = new SkillCatalogRepository(db);
  const userSkills = new UserSkillRepository(db);
  const roadmaps = new CareerRoadmapRepository(db);
  const milestones = new RoadmapMilestoneRepository(db);
  const sessions = new StudySessionRepository(db);

  catalog.upsert({
    id: 'skl_ts',
    name: 'TypeScript',
    slug: 'typescript',
    category: 'language',
    demandIndex: 92,
    description: 'Typed JavaScript for large-scale apps',
    createdAt: now,
  });

  userSkills.create({
    id: 'skl_u1',
    userId: 'usr_1',
    skillName: 'TypeScript',
    category: 'language',
    proficiency: 'advanced',
    yearsExperience: 3,
    targetProficiency: 'expert',
    verifiedProjectsCount: 4,
    lastAssessedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  assert.ok(userSkills.findByUserAndName('usr_1', 'typescript'));

  roadmaps.create({
    id: 'rmp_1',
    userId: 'usr_1',
    title: 'Staff Backend Readiness',
    targetRole: 'Staff Backend Engineer',
    targetTimelineWeeks: 8,
    weeklyStudyHours: 12,
    status: 'active',
    progressPercent: 0,
    createdAt: now,
    updatedAt: now,
  });

  milestones.create({
    id: 'mil_1',
    roadmapId: 'rmp_1',
    title: 'Master Distributed Consensus',
    description: 'Study Raft and Paxos',
    skillTag: 'Distributed Systems',
    weekNumber: 1,
    estimatedHours: 8,
    resourceUrl: null,
    status: 'in_progress',
    completedAt: null,
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
  });

  sessions.create({
    id: 'evt_s1',
    userId: 'usr_1',
    roadmapId: 'rmp_1',
    topic: 'Raft Leader Election',
    durationMinutes: 90,
    sessionType: 'system_design',
    notes: 'Implemented simulation notes',
    loggedAt: now,
  });

  assert.equal(milestones.listByRoadmap('rmp_1').length, 1);
  assert.equal(sessions.listByUser('usr_1').length, 1);
  db.close();
});
