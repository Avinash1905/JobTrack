import type { InterviewOutcome, InterviewStatus, InterviewType } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  InterviewRecord,
  MockRubricEvaluationRecord,
  PrepQuestionRecord,
  StarStoryRecord,
} from './interview.types.js';

interface InterviewRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  application_id: string | null;
  company_name: string;
  role_title: string;
  round_name: string;
  interview_type: string;
  status: string;
  outcome: string;
  scheduled_start: string;
  scheduled_end: string;
  timezone: string;
  location_or_link: string | null;
  interviewer_names_json: string;
  prep_checklist_json: string;
  debrief_notes: string | null;
  confidence_rating: number | null;
  created_at: string;
  updated_at: string;
}

export class InterviewRepository extends BaseRepository<InterviewRecord, InterviewRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'interviews',
      entityName: 'Interview',
      defaultSortColumn: 'scheduled_start',
      columns: [
        'id',
        'user_id',
        'application_id',
        'company_name',
        'role_title',
        'round_name',
        'interview_type',
        'status',
        'outcome',
        'scheduled_start',
        'scheduled_end',
        'timezone',
        'location_or_link',
        'interviewer_names_json',
        'prep_checklist_json',
        'debrief_notes',
        'confidence_rating',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        applicationId: r.application_id,
        companyName: r.company_name,
        roleTitle: r.role_title,
        roundName: r.round_name,
        interviewType: r.interview_type as InterviewType,
        status: r.status as InterviewStatus,
        outcome: r.outcome as InterviewOutcome,
        scheduledStart: r.scheduled_start,
        scheduledEnd: r.scheduled_end,
        timezone: r.timezone,
        locationOrLink: r.location_or_link,
        interviewerNames: JSON.parse(r.interviewer_names_json) as string[],
        prepChecklist: JSON.parse(r.prep_checklist_json) as Array<{ item: string; done: boolean }>,
        debriefNotes: r.debrief_notes,
        confidenceRating: r.confidence_rating,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: InterviewRecord): InterviewRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      application_id: rec.applicationId,
      company_name: rec.companyName,
      role_title: rec.roleTitle,
      round_name: rec.roundName,
      interview_type: rec.interviewType,
      status: rec.status,
      outcome: rec.outcome,
      scheduled_start: rec.scheduledStart,
      scheduled_end: rec.scheduledEnd,
      timezone: rec.timezone,
      location_or_link: rec.locationOrLink,
      interviewer_names_json: JSON.stringify(rec.interviewerNames),
      prep_checklist_json: JSON.stringify(rec.prepChecklist),
      debrief_notes: rec.debriefNotes,
      confidence_rating: rec.confidenceRating,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  findOverlapping(
    userId: string,
    startIso: string,
    endIso: string,
    excludeId?: string
  ): InterviewRecord[] {
    const rows = this.db.all<InterviewRow>(
      `SELECT ${this.selectColumnsSql}
       FROM interviews
       WHERE user_id = ?
         AND status IN ('scheduled', 'confirmed', 'rescheduled')
         AND scheduled_start < ?
         AND scheduled_end > ?
         ${excludeId ? 'AND id != ?' : ''};`,
      excludeId ? [userId, endIso, startIso, excludeId] : [userId, endIso, startIso]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface PrepQuestionRow extends Record<string, SqlParam> {
  id: string;
  user_id: string | null;
  category: string;
  difficulty: string;
  company_tag: string | null;
  role_tag: string | null;
  question_text: string;
  sample_answer_markdown: string;
  key_points_json: string;
  is_curated: number;
  practice_count: number;
  last_practiced_at: string | null;
  created_at: string;
  updated_at: string;
}

export class PrepQuestionRepository extends BaseRepository<PrepQuestionRecord, PrepQuestionRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'interview_prep_questions',
      entityName: 'PrepQuestion',
      columns: [
        'id',
        'user_id',
        'category',
        'difficulty',
        'company_tag',
        'role_tag',
        'question_text',
        'sample_answer_markdown',
        'key_points_json',
        'is_curated',
        'practice_count',
        'last_practiced_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        category: r.category as PrepQuestionRecord['category'],
        difficulty: r.difficulty as PrepQuestionRecord['difficulty'],
        companyTag: r.company_tag,
        roleTag: r.role_tag,
        questionText: r.question_text,
        sampleAnswerMarkdown: r.sample_answer_markdown,
        keyPoints: JSON.parse(r.key_points_json) as string[],
        isCurated: Boolean(r.is_curated),
        practiceCount: r.practice_count,
        lastPracticedAt: r.last_practiced_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: PrepQuestionRecord): PrepQuestionRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      category: rec.category,
      difficulty: rec.difficulty,
      company_tag: rec.companyTag,
      role_tag: rec.roleTag,
      question_text: rec.questionText,
      sample_answer_markdown: rec.sampleAnswerMarkdown,
      key_points_json: JSON.stringify(rec.keyPoints),
      is_curated: rec.isCurated ? 1 : 0,
      practice_count: rec.practiceCount,
      last_practiced_at: rec.lastPracticedAt,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }
}

interface StarStoryRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  title: string;
  competency: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  metrics_json: string;
  tags_json: string;
  strength_score: number;
  created_at: string;
  updated_at: string;
}

export class StarStoryRepository extends BaseRepository<StarStoryRecord, StarStoryRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'star_stories',
      entityName: 'StarStory',
      columns: [
        'id',
        'user_id',
        'title',
        'competency',
        'situation',
        'task',
        'action',
        'result',
        'metrics_json',
        'tags_json',
        'strength_score',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        title: r.title,
        competency: r.competency,
        situation: r.situation,
        task: r.task,
        action: r.action,
        result: r.result,
        metrics: JSON.parse(r.metrics_json) as string[],
        tags: JSON.parse(r.tags_json) as string[],
        strengthScore: r.strength_score,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: StarStoryRecord): StarStoryRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      title: rec.title,
      competency: rec.competency,
      situation: rec.situation,
      task: rec.task,
      action: rec.action,
      result: rec.result,
      metrics_json: JSON.stringify(rec.metrics),
      tags_json: JSON.stringify(rec.tags),
      strength_score: rec.strengthScore,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByUser(userId: string): StarStoryRecord[] {
    const rows = this.db.all<StarStoryRow>(
      `SELECT ${this.selectColumnsSql} FROM star_stories WHERE user_id = ? ORDER BY updated_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface MockRubricRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  interview_id: string | null;
  topic: string;
  interview_type: string;
  problem_solving_score: number;
  communication_score: number;
  technical_depth_score: number;
  code_or_design_quality_score: number;
  overall_score: number;
  strengths: string;
  improvements: string;
  evaluated_at: string;
}

export class MockRubricRepository extends BaseRepository<MockRubricEvaluationRecord, MockRubricRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'mock_rubric_evaluations',
      entityName: 'MockRubricEvaluation',
      defaultSortColumn: 'evaluated_at',
      columns: [
        'id',
        'user_id',
        'interview_id',
        'topic',
        'interview_type',
        'problem_solving_score',
        'communication_score',
        'technical_depth_score',
        'code_or_design_quality_score',
        'overall_score',
        'strengths',
        'improvements',
        'evaluated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        interviewId: r.interview_id,
        topic: r.topic,
        interviewType: r.interview_type as InterviewType,
        problemSolvingScore: r.problem_solving_score,
        communicationScore: r.communication_score,
        technicalDepthScore: r.technical_depth_score,
        codeOrDesignQualityScore: r.code_or_design_quality_score,
        overallScore: r.overall_score,
        strengths: r.strengths,
        improvements: r.improvements,
        evaluatedAt: r.evaluated_at,
      }),
    });
  }

  create(rec: MockRubricEvaluationRecord): MockRubricEvaluationRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      interview_id: rec.interviewId,
      topic: rec.topic,
      interview_type: rec.interviewType,
      problem_solving_score: rec.problemSolvingScore,
      communication_score: rec.communicationScore,
      technical_depth_score: rec.technicalDepthScore,
      code_or_design_quality_score: rec.codeOrDesignQualityScore,
      overall_score: rec.overallScore,
      strengths: rec.strengths,
      improvements: rec.improvements,
      evaluated_at: rec.evaluatedAt,
    });
    return rec;
  }

  listByUser(userId: string): MockRubricEvaluationRecord[] {
    const rows = this.db.all<MockRubricRow>(
      `SELECT ${this.selectColumnsSql} FROM mock_rubric_evaluations WHERE user_id = ? ORDER BY evaluated_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
