import {
  BadRequestError,
  ConflictError,
  generateSortableId,
  NotFoundError,
  nowIso,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, WhereCondition } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import { buildInterviewIcsCalendar } from './ics-calendar.js';
import {
  InterviewRepository,
  MockRubricRepository,
  PrepQuestionRepository,
  StarStoryRepository,
} from './interview.repository.js';
import type {
  CreateInterviewInput,
  InterviewRecord,
  MockRubricEvaluationRecord,
  PrepQuestionRecord,
  StarStoryRecord,
  UpdateInterviewInput,
} from './interview.types.js';

const CURATED_QUESTIONS: Array<{
  category: PrepQuestionRecord['category'];
  difficulty: PrepQuestionRecord['difficulty'];
  questionText: string;
  keyPoints: string[];
}> = [
  {
    category: 'system_design',
    difficulty: 'hard',
    questionText: 'Design a distributed job queue with at-least-once delivery and dead-letter handling.',
    keyPoints: ['Visibility timeout', 'Idempotency keys', 'Exponential backoff', 'DLQ replay'],
  },
  {
    category: 'algorithms',
    difficulty: 'medium',
    questionText: 'Implement an LRU cache supporting O(1) get and put operations.',
    keyPoints: ['Hash map + doubly linked list', 'Eviction order', 'Capacity bounds'],
  },
  {
    category: 'behavioral',
    difficulty: 'medium',
    questionText: 'Describe a time you diagnosed and resolved a critical production reliability issue.',
    keyPoints: ['Root cause isolation', 'Mitigation first', 'Blameless postmortem', 'Preventive automation'],
  },
  {
    category: 'backend',
    difficulty: 'medium',
    questionText: 'How would you prevent refresh-token replay attacks in a stateless/stateful hybrid auth system?',
    keyPoints: ['Token rotation', 'Family revocation', 'Hashed storage', 'Short-lived access JWT'],
  },
];

export class InterviewService {
  private readonly interviews: InterviewRepository;
  private readonly questions: PrepQuestionRepository;
  private readonly stories: StarStoryRepository;
  private readonly rubrics: MockRubricRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.interviews = new InterviewRepository(deps.db);
    this.questions = new PrepQuestionRepository(deps.db);
    this.stories = new StarStoryRepository(deps.db);
    this.rubrics = new MockRubricRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  seedCuratedQuestions(): number {
    const existing = this.questions.count([{ column: 'is_curated', op: 'eq', value: 1 }]);
    if (existing >= CURATED_QUESTIONS.length) return 0;

    const now = nowIso();
    let added = 0;
    for (const q of CURATED_QUESTIONS) {
      this.questions.create({
        id: generateSortableId('qst'),
        userId: null,
        category: q.category,
        difficulty: q.difficulty,
        companyTag: null,
        roleTag: null,
        questionText: q.questionText,
        sampleAnswerMarkdown: '',
        keyPoints: q.keyPoints,
        isCurated: true,
        practiceCount: 0,
        lastPracticedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      added += 1;
    }
    return added;
  }

  scheduleInterview(principal: AuthPrincipal, input: CreateInterviewInput): InterviewRecord {
    this.rbac.assertPermission(principal, 'interview:write');
    if (new Date(input.scheduledEnd) <= new Date(input.scheduledStart)) {
      throw new BadRequestError('Interview end time must be after start time');
    }

    const overlaps = this.interviews.findOverlapping(
      principal.userId,
      input.scheduledStart,
      input.scheduledEnd
    );
    if (overlaps.length > 0) {
      throw new ConflictError(
        `Interview conflicts with ${overlaps[0]!.companyName} (${overlaps[0]!.roundName})`
      );
    }

    const now = nowIso();
    const record: InterviewRecord = {
      id: generateSortableId('int'),
      userId: principal.userId,
      applicationId: input.applicationId ?? null,
      companyName: input.companyName,
      roleTitle: input.roleTitle,
      roundName: input.roundName,
      interviewType: input.interviewType,
      status: 'scheduled',
      outcome: 'pending',
      scheduledStart: input.scheduledStart,
      scheduledEnd: input.scheduledEnd,
      timezone: input.timezone,
      locationOrLink: input.locationOrLink ?? null,
      interviewerNames: input.interviewerNames,
      prepChecklist: input.prepChecklist,
      debriefNotes: null,
      confidenceRating: null,
      createdAt: now,
      updatedAt: now,
    };

    this.interviews.create(record);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'create',
      entityType: 'interview',
      entityId: record.id,
      after: { companyName: record.companyName, roundName: record.roundName },
    });
    return record;
  }

  listInterviews(
    principal: AuthPrincipal,
    filters: { status?: string; page?: number; pageSize?: number }
  ): { items: InterviewRecord[]; pagination: PaginationMeta } {
    this.rbac.assertPermission(principal, 'interview:read');
    const where: WhereCondition[] = [{ column: 'user_id', op: 'eq', value: principal.userId }];
    if (filters.status) {
      where.push({ column: 'status', op: 'eq', value: filters.status });
    }
    return this.interviews.list({
      where,
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: 'scheduled_start',
      sortDir: 'asc',
    });
  }

  updateInterview(
    principal: AuthPrincipal,
    interviewId: string,
    patch: UpdateInterviewInput
  ): InterviewRecord {
    this.rbac.assertPermission(principal, 'interview:write');
    const current = this.interviews.requireById(interviewId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: current.userId });

    const nextStart = patch.scheduledStart ?? current.scheduledStart;
    const nextEnd = patch.scheduledEnd ?? current.scheduledEnd;
    if (new Date(nextEnd) <= new Date(nextStart)) {
      throw new BadRequestError('Interview end time must be after start time');
    }

    if (patch.scheduledStart || patch.scheduledEnd) {
      const overlaps = this.interviews.findOverlapping(
        principal.userId,
        nextStart,
        nextEnd,
        interviewId
      );
      if (overlaps.length > 0) {
        throw new ConflictError(`Rescheduled time conflicts with ${overlaps[0]!.companyName}`);
      }
    }

    this.interviews.updateById(interviewId, {
      ...(patch.companyName !== undefined ? { company_name: patch.companyName } : {}),
      ...(patch.roleTitle !== undefined ? { role_title: patch.roleTitle } : {}),
      ...(patch.roundName !== undefined ? { round_name: patch.roundName } : {}),
      ...(patch.interviewType !== undefined ? { interview_type: patch.interviewType } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.outcome !== undefined ? { outcome: patch.outcome } : {}),
      ...(patch.scheduledStart !== undefined ? { scheduled_start: patch.scheduledStart } : {}),
      ...(patch.scheduledEnd !== undefined ? { scheduled_end: patch.scheduledEnd } : {}),
      ...(patch.locationOrLink !== undefined ? { location_or_link: patch.locationOrLink } : {}),
      ...(patch.interviewerNames !== undefined
        ? { interviewer_names_json: JSON.stringify(patch.interviewerNames) }
        : {}),
      ...(patch.prepChecklist !== undefined
        ? { prep_checklist_json: JSON.stringify(patch.prepChecklist) }
        : {}),
      ...(patch.debriefNotes !== undefined ? { debrief_notes: patch.debriefNotes } : {}),
      ...(patch.confidenceRating !== undefined ? { confidence_rating: patch.confidenceRating } : {}),
      updated_at: nowIso(),
    });

    return this.interviews.requireById(interviewId);
  }

  exportIcs(principal: AuthPrincipal, interviewId?: string): string {
    this.rbac.assertPermission(principal, 'interview:read');
    if (interviewId) {
      const item = this.interviews.requireById(interviewId);
      this.rbac.assertResourceAccess(principal, { ownerUserId: item.userId });
      return buildInterviewIcsCalendar([item]);
    }
    const list = this.interviews.list({
      where: [{ column: 'user_id', op: 'eq', value: principal.userId }],
      page: 1,
      pageSize: 200,
    });
    return buildInterviewIcsCalendar(list.items);
  }

  addPrepQuestion(
    principal: AuthPrincipal,
    input: {
      category: PrepQuestionRecord['category'];
      difficulty: PrepQuestionRecord['difficulty'];
      companyTag?: string;
      roleTag?: string;
      questionText: string;
      sampleAnswerMarkdown: string;
      keyPoints: string[];
    }
  ): PrepQuestionRecord {
    this.rbac.assertPermission(principal, 'interview:write');
    const now = nowIso();
    return this.questions.create({
      id: generateSortableId('qst'),
      userId: principal.userId,
      category: input.category,
      difficulty: input.difficulty,
      companyTag: input.companyTag ?? null,
      roleTag: input.roleTag ?? null,
      questionText: input.questionText,
      sampleAnswerMarkdown: input.sampleAnswerMarkdown,
      keyPoints: input.keyPoints,
      isCurated: false,
      practiceCount: 0,
      lastPracticedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  listPrepQuestions(filters: { category?: string; difficulty?: string; page?: number; pageSize?: number }) {
    this.seedCuratedQuestions();
    const where: WhereCondition[] = [];
    if (filters.category) where.push({ column: 'category', op: 'eq', value: filters.category });
    if (filters.difficulty) where.push({ column: 'difficulty', op: 'eq', value: filters.difficulty });
    return this.questions.list({ where, page: filters.page, pageSize: filters.pageSize });
  }

  recordQuestionPractice(principal: AuthPrincipal, questionId: string): PrepQuestionRecord {
    this.rbac.assertPermission(principal, 'interview:write');
    const q = this.questions.requireById(questionId);
    const now = nowIso();
    this.questions.updateById(q.id, {
      practice_count: q.practiceCount + 1,
      last_practiced_at: now,
      updated_at: now,
    });
    return this.questions.requireById(q.id);
  }

  createStarStory(
    principal: AuthPrincipal,
    input: {
      title: string;
      competency: string;
      situation: string;
      task: string;
      action: string;
      result: string;
      metrics: string[];
      tags: string[];
    }
  ): StarStoryRecord {
    this.rbac.assertPermission(principal, 'interview:write');
    const now = nowIso();
    const strengthScore = this.computeStarStrength(input);
    return this.stories.create({
      id: generateSortableId('str'),
      userId: principal.userId,
      title: input.title,
      competency: input.competency,
      situation: input.situation,
      task: input.task,
      action: input.action,
      result: input.result,
      metrics: input.metrics,
      tags: input.tags,
      strengthScore,
      createdAt: now,
      updatedAt: now,
    });
  }

  listStarStories(principal: AuthPrincipal): StarStoryRecord[] {
    this.rbac.assertPermission(principal, 'interview:read');
    return this.stories.listByUser(principal.userId);
  }

  recordMockEvaluation(
    principal: AuthPrincipal,
    input: {
      interviewId?: string;
      topic: string;
      interviewType: MockRubricEvaluationRecord['interviewType'];
      problemSolvingScore: number;
      communicationScore: number;
      technicalDepthScore: number;
      codeOrDesignQualityScore: number;
      strengths: string;
      improvements: string;
    }
  ): MockRubricEvaluationRecord {
    this.rbac.assertPermission(principal, 'interview:write');
    const overallScore = Number(
      (
        (input.problemSolvingScore +
          input.communicationScore +
          input.technicalDepthScore +
          input.codeOrDesignQualityScore) /
        4
      ).toFixed(2)
    );

    return this.rubrics.create({
      id: generateSortableId('rbc'),
      userId: principal.userId,
      interviewId: input.interviewId ?? null,
      topic: input.topic,
      interviewType: input.interviewType,
      problemSolvingScore: input.problemSolvingScore,
      communicationScore: input.communicationScore,
      technicalDepthScore: input.technicalDepthScore,
      codeOrDesignQualityScore: input.codeOrDesignQualityScore,
      overallScore,
      strengths: input.strengths,
      improvements: input.improvements,
      evaluatedAt: nowIso(),
    });
  }

  getMockSummary(principal: AuthPrincipal): {
    evaluations: MockRubricEvaluationRecord[];
    averageOverall: number;
  } {
    this.rbac.assertPermission(principal, 'interview:read');
    const evaluations = this.rubrics.listByUser(principal.userId);
    const avg =
      evaluations.length === 0
        ? 0
        : Number(
            (evaluations.reduce((sum, e) => sum + e.overallScore, 0) / evaluations.length).toFixed(2)
          );
    return { evaluations, averageOverall: avg };
  }

  deleteInterview(principal: AuthPrincipal, interviewId: string): void {
    this.rbac.assertPermission(principal, 'interview:write');
    const current = this.interviews.requireById(interviewId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: current.userId });
    if (!this.interviews.deleteById(interviewId)) {
      throw new NotFoundError('Interview', interviewId);
    }
  }

  private computeStarStrength(input: {
    situation: string;
    task: string;
    action: string;
    result: string;
    metrics: string[];
  }): number {
    let score = 40;
    if (input.action.length >= 80) score += 20;
    if (input.result.length >= 40) score += 15;
    if (input.metrics.length > 0) score += 15;
    if (/\d+%|\$\d+|\d+x|\d+ms/i.test(input.result)) score += 10;
    return Math.min(100, score);
  }
}
