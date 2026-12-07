import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import { AuditLogService } from '../audit/audit.service.js';
import { MentorshipService } from './mentorship.service.js';

function seedTwoUsers(db: ReturnType<typeof createDatabaseConnection>) {
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, full_name, password_hash, role, status, created_at, updated_at)
     VALUES ('usr_mentor', 'mentor@jobtrack.dev', 'Maya Mentor', 'hash1', 'mentor', 'active', ?, ?),
            ('usr_student', 'student@jobtrack.dev', 'Arjun Student', 'hash2', 'student', 'active', ?, ?);`,
    [now, now, now, now],
  );
}

test('MentorshipService supports pairing, feedback threads, and weekly accountability check-ins', () => {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  seedTwoUsers(db);

  const service = new MentorshipService({ db, audit: new AuditLogService(db) });
  const mentor: AuthPrincipal = {
    userId: 'usr_mentor',
    email: 'mentor@jobtrack.dev',
    role: 'mentor',
    scopes: [],
  };
  const student: AuthPrincipal = {
    userId: 'usr_student',
    email: 'student@jobtrack.dev',
    role: 'student',
    scopes: [],
  };

  const pair = service.createPair(mentor, {
    mentorUserId: 'usr_mentor',
    menteeUserId: 'usr_student',
    programName: 'Backend Placement Cohort',
    focusAreas: ['System Design', 'Resume Quantification'],
    cadenceDays: 7,
  });
  assert.equal(pair.status, 'pending');

  const active = service.updatePairStatus(student, pair.id, { status: 'active' });
  assert.equal(active.status, 'active');

  const thread = service.addFeedbackThread(mentor, {
    mentorshipId: pair.id,
    recipientUserId: 'usr_student',
    targetType: 'resume',
    targetId: 'res_001',
    sectionRef: 'Experience #1',
    severity: 'action_required',
    commentMarkdown: 'Add latency reduction % metric to your API caching bullet.',
  });
  assert.equal(thread.status, 'open');

  const resolved = service.resolveFeedbackThread(student, thread.id, {
    status: 'resolved',
    replyMarkdown: 'Updated with p99 improvement from 240ms to 38ms.',
  });
  assert.equal(resolved.status, 'resolved');
  assert.ok(resolved.resolvedAt);

  const checkin = service.submitWeeklyCheckin(student, pair.id, {
    weekStartDate: '2026-11-30',
    applicationsTarget: 10,
    applicationsCompleted: 12,
    mockInterviewsCompleted: 2,
    hoursPracticed: 14.5,
    moodScore: 4,
    winsSummary: 'Completed 2 backend mocks and got OA invite.',
  });
  assert.equal(checkin.applicationsCompleted, 12);

  const reviewed = service.reviewWeeklyCheckin(
    mentor,
    checkin.id,
    'Strong cadence! Focus next week on distributed locking edge cases.',
  );
  assert.ok(reviewed.mentorFeedback?.includes('Strong cadence'));
  assert.ok(reviewed.reviewedAt);

  db.close();
});
