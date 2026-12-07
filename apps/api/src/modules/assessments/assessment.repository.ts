import { BaseRepository } from '../../db/base-repository.js';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type {
  AssessmentTemplateRecord,
  CandidateAssessmentRecord,
  HiringScorecardRecord,
  RubricCriterion,
} from './assessment.types.js';

type TemplateRow = {
  id: string;
  created_by_user_id: string;
  organization_id: string | null;
  title: string;
  assessment_type: AssessmentTemplateRecord['assessmentType'];
  role_level: string;
  duration_minutes: number;
  passing_score_pct: number;
  rubric_criteria_json: string;
  prompt_markdown: string;
  is_active: number;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

type CandidateRow = {
  id: string;
  template_id: string;
  application_id: string | null;
  candidate_user_id: string;
  assigned_by_user_id: string;
  status: CandidateAssessmentRecord['status'];
  submission_url: string | null;
  submission_notes: string | null;
  criterion_scores_json: string;
  weighted_score_pct: number | null;
  passed: number | null;
  due_at: string | null;
  submitted_at: string | null;
  graded_at: string | null;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

type ScorecardRow = {
  id: string;
  application_id: string;
  reviewer_user_id: string;
  interview_round: string;
  recommendation: HiringScorecardRecord['recommendation'];
  technical_score: number;
  problem_solving_score: number;
  communication_score: number;
  ownership_score: number;
  strengths_markdown: string;
  concerns_markdown: string;
  submitted_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class AssessmentTemplateRepository extends BaseRepository<AssessmentTemplateRecord, TemplateRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'assessment_templates',
      entityName: 'AssessmentTemplate',
      columns: [
        'id',
        'created_by_user_id',
        'organization_id',
        'title',
        'assessment_type',
        'role_level',
        'duration_minutes',
        'passing_score_pct',
        'rubric_criteria_json',
        'prompt_markdown',
        'is_active',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        createdByUserId: r.created_by_user_id,
        organizationId: r.organization_id,
        title: r.title,
        assessmentType: r.assessment_type,
        roleLevel: r.role_level,
        durationMinutes: r.duration_minutes,
        passingScorePct: r.passing_score_pct,
        rubricCriteria: safeJson<RubricCriterion[]>(r.rubric_criteria_json, []),
        promptMarkdown: r.prompt_markdown,
        isActive: r.is_active === 1,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }
}

export class CandidateAssessmentRepository extends BaseRepository<CandidateAssessmentRecord, CandidateRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'candidate_assessments',
      entityName: 'CandidateAssessment',
      columns: [
        'id',
        'template_id',
        'application_id',
        'candidate_user_id',
        'assigned_by_user_id',
        'status',
        'submission_url',
        'submission_notes',
        'criterion_scores_json',
        'weighted_score_pct',
        'passed',
        'due_at',
        'submitted_at',
        'graded_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        templateId: r.template_id,
        applicationId: r.application_id,
        candidateUserId: r.candidate_user_id,
        assignedByUserId: r.assigned_by_user_id,
        status: r.status,
        submissionUrl: r.submission_url,
        submissionNotes: r.submission_notes,
        criterionScores: safeJson<Record<string, number>>(r.criterion_scores_json, {}),
        weightedScorePct: r.weighted_score_pct,
        passed: r.passed === null ? null : r.passed === 1,
        dueAt: r.due_at,
        submittedAt: r.submitted_at,
        gradedAt: r.graded_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }
}

export class HiringScorecardRepository extends BaseRepository<HiringScorecardRecord, ScorecardRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'hiring_scorecards',
      entityName: 'HiringScorecard',
      columns: [
        'id',
        'application_id',
        'reviewer_user_id',
        'interview_round',
        'recommendation',
        'technical_score',
        'problem_solving_score',
        'communication_score',
        'ownership_score',
        'strengths_markdown',
        'concerns_markdown',
        'submitted_at',
        'updated_at',
      ],
      defaultSortColumn: 'submitted_at',
      mapRow: (r) => ({
        id: r.id,
        applicationId: r.application_id,
        reviewerUserId: r.reviewer_user_id,
        interviewRound: r.interview_round,
        recommendation: r.recommendation,
        technicalScore: r.technical_score,
        problemSolvingScore: r.problem_solving_score,
        communicationScore: r.communication_score,
        ownershipScore: r.ownership_score,
        strengthsMarkdown: r.strengths_markdown,
        concernsMarkdown: r.concerns_markdown,
        submittedAt: r.submitted_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  listByApplication(applicationId: string): HiringScorecardRecord[] {
    const rows = this.db.all<ScorecardRow>(
      `SELECT ${this.selectColumnsSql}
       FROM ${this.tableName}
       WHERE application_id = ?
       ORDER BY submitted_at ASC;`,
      [applicationId],
    );
    return rows.map((r) => this.mapRow(r));
  }
}
