import {
  AuthorizationError,
  generateSortableId,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { assertSafeExternalUrl } from '../../security/ssrf-guard.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  AssessmentTemplateRepository,
  CandidateAssessmentRepository,
  HiringScorecardRepository,
} from './assessment.repository.js';
import type {
  AssessmentTemplateRecord,
  CandidateAssessmentRecord,
  CommitteeConsensusSummary,
  HiringScorecardRecord,
  RubricCriterion,
} from './assessment.types.js';

const RECOMMENDATION_RANK: Record<HiringScorecardRecord['recommendation'], number> = {
  no_hire: 1,
  lean_no: 2,
  lean_hire: 3,
  hire: 4,
  strong_hire: 5,
};

export class AssessmentScorecardService {
  private readonly templates: AssessmentTemplateRepository;
  private readonly assignments: CandidateAssessmentRepository;
  private readonly scorecards: HiringScorecardRepository;

  constructor(db: DatabaseConnection) {
    this.templates = new AssessmentTemplateRepository(db);
    this.assignments = new CandidateAssessmentRepository(db);
    this.scorecards = new HiringScorecardRepository(db);
  }

  private assertRecruiterOrAdmin(principal: AuthPrincipal): void {
    if (!['recruiter', 'placement_officer', 'admin'].includes(principal.role)) {
      throw new AuthorizationError('Recruiter or admin role required for assessment management');
    }
  }

  createTemplate(
    principal: AuthPrincipal,
    input: {
      title: string;
      assessmentType: AssessmentTemplateRecord['assessmentType'];
      roleLevel: string;
      durationMinutes?: number;
      passingScorePct?: number;
      rubricCriteria: RubricCriterion[];
      promptMarkdown: string;
    },
  ): AssessmentTemplateRecord {
    this.assertRecruiterOrAdmin(principal);

    const weightSum = input.rubricCriteria.reduce((acc, c) => acc + c.weightPct, 0);
    if (Math.abs(weightSum - 100) > 0.01) {
      throw new ValidationError(`Rubric criteria weights must total 100%, received ${weightSum}%`);
    }

    const now = new Date().toISOString();
    const id = generateSortableId('rbc');
    this.templates.insertRow({
      id,
      created_by_user_id: principal.userId,
      organization_id: principal.organizationId ?? null,
      title: sanitizePlainTextField(input.title, 160),
      assessment_type: input.assessmentType,
      role_level: sanitizePlainTextField(input.roleLevel, 60),
      duration_minutes: input.durationMinutes ?? 90,
      passing_score_pct: input.passingScorePct ?? 70,
      rubric_criteria_json: JSON.stringify(input.rubricCriteria),
      prompt_markdown: sanitizePlainTextField(input.promptMarkdown, 12000),
      is_active: 1,
      created_at: now,
      updated_at: now,
    });

    return this.templates.requireById(id);
  }

  assignToCandidate(
    principal: AuthPrincipal,
    input: {
      templateId: string;
      applicationId?: string;
      candidateUserId: string;
      dueAt?: string;
    },
  ): CandidateAssessmentRecord {
    this.assertRecruiterOrAdmin(principal);
    this.templates.requireById(input.templateId);

    const now = new Date().toISOString();
    const id = generateSortableId('int');
    this.assignments.insertRow({
      id,
      template_id: input.templateId,
      application_id: input.applicationId ?? null,
      candidate_user_id: input.candidateUserId,
      assigned_by_user_id: principal.userId,
      status: 'assigned',
      submission_url: null,
      submission_notes: null,
      criterion_scores_json: '{}',
      weighted_score_pct: null,
      passed: null,
      due_at: input.dueAt ?? null,
      submitted_at: null,
      graded_at: null,
      created_at: now,
      updated_at: now,
    });

    return this.assignments.requireById(id);
  }

  submitWork(
    principal: AuthPrincipal,
    assessmentId: string,
    submissionUrl: string,
    submissionNotes = '',
  ): CandidateAssessmentRecord {
    const rec = this.assignments.requireById(assessmentId);
    if (rec.candidateUserId !== principal.userId && principal.role !== 'admin') {
      throw new AuthorizationError('Only assigned candidate may submit assessment');
    }

    const safeUrl = assertSafeExternalUrl(submissionUrl, { allowHttp: false });
    const now = new Date().toISOString();
    this.assignments.updateById(assessmentId, {
      status: 'submitted',
      submission_url: safeUrl,
      submission_notes: sanitizePlainTextField(submissionNotes, 3000),
      submitted_at: now,
      updated_at: now,
    });
    return this.assignments.requireById(assessmentId);
  }

  gradeSubmission(
    principal: AuthPrincipal,
    assessmentId: string,
    criterionScores: Record<string, number>,
  ): CandidateAssessmentRecord {
    this.assertRecruiterOrAdmin(principal);
    const assignment = this.assignments.requireById(assessmentId);
    const template = this.templates.requireById(assignment.templateId);

    let totalWeightedPct = 0;
    for (const criterion of template.rubricCriteria) {
      const earned = Math.min(criterion.maxPoints, Math.max(0, criterionScores[criterion.key] ?? 0));
      const ratio = earned / criterion.maxPoints;
      totalWeightedPct += ratio * criterion.weightPct;
    }

    const finalScore = Number(totalWeightedPct.toFixed(2));
    const passed = finalScore >= template.passingScorePct;
    const now = new Date().toISOString();

    this.assignments.updateById(assessmentId, {
      status: 'graded',
      criterion_scores_json: JSON.stringify(criterionScores),
      weighted_score_pct: finalScore,
      passed: passed ? 1 : 0,
      graded_at: now,
      updated_at: now,
    });

    return this.assignments.requireById(assessmentId);
  }

  submitHiringScorecard(
    principal: AuthPrincipal,
    input: {
      applicationId: string;
      interviewRound: string;
      recommendation: HiringScorecardRecord['recommendation'];
      technicalScore: number;
      problemSolvingScore: number;
      communicationScore: number;
      ownershipScore: number;
      strengthsMarkdown?: string;
      concernsMarkdown?: string;
    },
  ): HiringScorecardRecord {
    this.assertRecruiterOrAdmin(principal);
    const now = new Date().toISOString();
    const id = generateSortableId('rbc');

    this.scorecards.insertRow({
      id,
      application_id: input.applicationId,
      reviewer_user_id: principal.userId,
      interview_round: sanitizePlainTextField(input.interviewRound, 100),
      recommendation: input.recommendation,
      technical_score: input.technicalScore,
      problem_solving_score: input.problemSolvingScore,
      communication_score: input.communicationScore,
      ownership_score: input.ownershipScore,
      strengths_markdown: sanitizePlainTextField(input.strengthsMarkdown ?? '', 4000),
      concerns_markdown: sanitizePlainTextField(input.concernsMarkdown ?? '', 4000),
      submitted_at: now,
      updated_at: now,
    });

    return this.scorecards.requireById(id);
  }

  computeCommitteeConsensus(applicationId: string): CommitteeConsensusSummary {
    const reviews = this.scorecards.listByApplication(applicationId);
    if (reviews.length === 0) {
      return {
        applicationId,
        totalReviews: 0,
        averageTechnical: 0,
        averageProblemSolving: 0,
        averageCommunication: 0,
        averageOwnership: 0,
        overallAverage: 0,
        consensusDecision: 'pending',
        hasHighVarianceDisagreement: false,
        maxRecommendationSpread: 0,
      };
    }

    const avg = (vals: number[]): number =>
      Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2));

    const avgTech = avg(reviews.map((r) => r.technicalScore));
    const avgProb = avg(reviews.map((r) => r.problemSolvingScore));
    const avgComm = avg(reviews.map((r) => r.communicationScore));
    const avgOwn = avg(reviews.map((r) => r.ownershipScore));
    const overallAverage = Number(((avgTech + avgProb + avgComm + avgOwn) / 4).toFixed(2));

    const ranks = reviews.map((r) => RECOMMENDATION_RANK[r.recommendation]);
    const avgRank = ranks.reduce((s, v) => s + v, 0) / ranks.length;
    const minRank = Math.min(...ranks);
    const maxRank = Math.max(...ranks);
    const maxRecommendationSpread = maxRank - minRank;

    let consensusDecision: CommitteeConsensusSummary['consensusDecision'] = 'lean_hire';
    if (avgRank >= 4.5) consensusDecision = 'strong_hire';
    else if (avgRank >= 3.5) consensusDecision = 'hire';
    else if (avgRank >= 2.75) consensusDecision = 'lean_hire';
    else if (avgRank >= 1.75) consensusDecision = 'lean_no';
    else consensusDecision = 'no_hire';

    return {
      applicationId,
      totalReviews: reviews.length,
      averageTechnical: avgTech,
      averageProblemSolving: avgProb,
      averageCommunication: avgComm,
      averageOwnership: avgOwn,
      overallAverage,
      consensusDecision,
      hasHighVarianceDisagreement: maxRecommendationSpread >= 2,
      maxRecommendationSpread,
    };
  }
}
