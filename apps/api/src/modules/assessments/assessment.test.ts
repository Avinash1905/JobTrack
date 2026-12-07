import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import { AssessmentScorecardService } from './assessment.service.js';

function seedFixture(db: ReturnType<typeof createDatabaseConnection>) {
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, full_name, password_hash, role, status, created_at, updated_at)
     VALUES ('usr_rec_1', 'rec1@acme.dev', 'Recruiter 1', 'h', 'recruiter', 'active', ?, ?),
            ('usr_rec_2', 'rec2@acme.dev', 'Recruiter 2', 'h', 'recruiter', 'active', ?, ?),
            ('usr_cand_1', 'cand1@acme.dev', 'Candidate 1', 'h', 'job_seeker', 'active', ?, ?);`,
    [now, now, now, now, now, now],
  );
  db.run(
    `INSERT INTO applications (id, user_id, company_name, job_title, status, stage_key, stage_entered_at, created_at, updated_at)
     VALUES ('app_assess_1', 'usr_cand_1', 'Acme Cloud', 'Staff Backend Eng', 'interviewing', 'interview', ?, ?, ?);`,
    [now, now, now],
  );
}

test('AssessmentScorecardService grades weighted rubrics and detects hiring committee disagreement', () => {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  seedFixture(db);

  const service = new AssessmentScorecardService(db);
  const rec1: AuthPrincipal = { userId: 'usr_rec_1', email: 'rec1@acme.dev', role: 'recruiter', scopes: [] };
  const rec2: AuthPrincipal = { userId: 'usr_rec_2', email: 'rec2@acme.dev', role: 'recruiter', scopes: [] };
  const cand: AuthPrincipal = { userId: 'usr_cand_1', email: 'cand1@acme.dev', role: 'job_seeker', scopes: [] };

  const template = service.createTemplate(rec1, {
    title: 'Distributed Rate Limiter Take-Home',
    assessmentType: 'take_home',
    roleLevel: 'senior',
    passingScorePct: 75,
    rubricCriteria: [
      { key: 'correctness', label: 'Correctness & Concurrency', weightPct: 50, maxPoints: 10 },
      { key: 'tests', label: 'Automated Test Coverage', weightPct: 30, maxPoints: 10 },
      { key: 'clarity', label: 'Code & README Clarity', weightPct: 20, maxPoints: 10 },
    ],
    promptMarkdown: 'Implement a token-bucket rate limiter with sliding window metrics.',
  });

  const assigned = service.assignToCandidate(rec1, {
    templateId: template.id,
    applicationId: 'app_assess_1',
    candidateUserId: 'usr_cand_1',
  });

  const submitted = service.submitWork(
    cand,
    assigned.id,
    'https://github.com/example/rate-limiter-solution',
    'Included Docker benchmarks and load tests.',
  );
  assert.equal(submitted.status, 'submitted');

  const graded = service.gradeSubmission(rec1, assigned.id, {
    correctness: 9,
    tests: 8,
    clarity: 9,
  });
  // 0.9*50 + 0.8*30 + 0.9*20 = 45 + 24 + 18 = 87
  assert.equal(graded.weightedScorePct, 87);
  assert.equal(graded.passed, true);

  service.submitHiringScorecard(rec1, {
    applicationId: 'app_assess_1',
    interviewRound: 'System Design',
    recommendation: 'strong_hire',
    technicalScore: 5,
    problemSolvingScore: 5,
    communicationScore: 4,
    ownershipScore: 5,
    strengthsMarkdown: 'Deep understanding of consensus and failover.',
  });

  service.submitHiringScorecard(rec2, {
    applicationId: 'app_assess_1',
    interviewRound: 'Coding Deep Dive',
    recommendation: 'lean_no',
    technicalScore: 3,
    problemSolvingScore: 2,
    communicationScore: 3,
    ownershipScore: 3,
    concernsMarkdown: 'Struggled with edge case locking under bursts.',
  });

  const consensus = service.computeCommitteeConsensus('app_assess_1');
  assert.equal(consensus.totalReviews, 2);
  assert.equal(consensus.hasHighVarianceDisagreement, true);
  assert.equal(consensus.maxRecommendationSpread, 3);
  assert.equal(consensus.consensusDecision, 'hire');

  db.close();
});
