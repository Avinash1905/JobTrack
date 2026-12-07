import {
  AuthorizationError,
  ConflictError,
  generateSortableId,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import type { AuditLogService } from '../audit/audit.service.js';
import {
  FeedbackThreadRepository,
  MentorshipLinkRepository,
  WeeklyCheckinRepository,
} from './mentorship.repository.js';
import type {
  FeedbackThreadRecord,
  MentorshipLinkRecord,
  WeeklyCheckinRecord,
} from './mentorship.types.js';

export class MentorshipService {
  private readonly links: MentorshipLinkRepository;
  private readonly feedback: FeedbackThreadRepository;
  private readonly checkins: WeeklyCheckinRepository;
  private readonly audit: AuditLogService;

  constructor(deps: { db: DatabaseConnection; audit: AuditLogService }) {
    this.links = new MentorshipLinkRepository(deps.db);
    this.feedback = new FeedbackThreadRepository(deps.db);
    this.checkins = new WeeklyCheckinRepository(deps.db);
    this.audit = deps.audit;
  }

  listMyMentorships(principal: AuthPrincipal): MentorshipLinkRecord[] {
    return this.links.findForParticipant(principal.userId);
  }

  createPair(
    principal: AuthPrincipal,
    input: {
      mentorUserId: string;
      menteeUserId: string;
      programName?: string;
      focusAreas?: string[];
      cadenceDays?: number;
      notes?: string;
    },
  ): MentorshipLinkRecord {
    if (input.mentorUserId === input.menteeUserId) {
      throw new ValidationError('Mentor and mentee must be distinct users');
    }

    const isAdminOrStaff = principal.role === 'admin' || principal.role === 'placement_officer';
    if (!isAdminOrStaff && principal.userId !== input.mentorUserId && principal.userId !== input.menteeUserId) {
      throw new AuthorizationError('Cannot create a mentorship pairing for other users');
    }

    const existing = this.links.findPair(input.mentorUserId, input.menteeUserId);
    if (existing) {
      throw new ConflictError('Mentorship link already exists for this mentor and mentee');
    }

    const now = new Date().toISOString();
    const id = generateSortableId('coh');
    const cadenceDays = input.cadenceDays ?? 7;
    const nextCheckin = new Date(Date.now() + cadenceDays * 86400 * 1000).toISOString();

    this.links.insertRow({
      id,
      mentor_user_id: input.mentorUserId,
      mentee_user_id: input.menteeUserId,
      program_name: sanitizePlainTextField(input.programName ?? 'Career Coaching', 120),
      focus_areas_json: JSON.stringify(input.focusAreas ?? []),
      status: isAdminOrStaff ? 'active' : 'pending',
      cadence_days: cadenceDays,
      next_checkin_at: nextCheckin,
      notes: sanitizePlainTextField(input.notes ?? '', 2000),
      created_at: now,
      updated_at: now,
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'create',
      entityType: 'mentorship_link',
      entityId: id,
      metadata: {
        mentorUserId: input.mentorUserId,
        menteeUserId: input.menteeUserId,
      },
    });

    return this.links.requireById(id);
  }

  updatePairStatus(
    principal: AuthPrincipal,
    mentorshipId: string,
    input: {
      status: MentorshipLinkRecord['status'];
      nextCheckinAt?: string;
      notes?: string;
    },
  ): MentorshipLinkRecord {
    const link = this.links.requireById(mentorshipId);
    const isAdminOrStaff = principal.role === 'admin' || principal.role === 'placement_officer';
    if (!isAdminOrStaff && principal.userId !== link.mentorUserId && principal.userId !== link.menteeUserId) {
      throw new AuthorizationError('Only participants can update this mentorship status');
    }

    this.links.updateById(mentorshipId, {
      status: input.status,
      ...(input.nextCheckinAt !== undefined ? { next_checkin_at: input.nextCheckinAt } : {}),
      ...(input.notes !== undefined ? { notes: sanitizePlainTextField(input.notes, 2000) } : {}),
      updated_at: new Date().toISOString(),
    });

    return this.links.requireById(mentorshipId);
  }

  addFeedbackThread(
    principal: AuthPrincipal,
    input: {
      mentorshipId?: string;
      recipientUserId: string;
      targetType: FeedbackThreadRecord['targetType'];
      targetId: string;
      sectionRef?: string;
      severity?: FeedbackThreadRecord['severity'];
      commentMarkdown: string;
    },
  ): FeedbackThreadRecord {
    const now = new Date().toISOString();
    const id = generateSortableId('nte');

    this.feedback.insertRow({
      id,
      mentorship_id: input.mentorshipId ?? null,
      author_user_id: principal.userId,
      recipient_user_id: input.recipientUserId,
      target_type: input.targetType,
      target_id: input.targetId,
      section_ref: input.sectionRef ? sanitizePlainTextField(input.sectionRef, 120) : null,
      severity: input.severity ?? 'suggestion',
      status: 'open',
      comment_markdown: sanitizePlainTextField(input.commentMarkdown, 4000),
      reply_markdown: null,
      resolved_at: null,
      created_at: now,
      updated_at: now,
    });

    return this.feedback.requireById(id);
  }

  listTargetFeedback(targetType: string, targetId: string): FeedbackThreadRecord[] {
    return this.feedback.listByTarget(targetType, targetId);
  }

  resolveFeedbackThread(
    principal: AuthPrincipal,
    threadId: string,
    input: {
      status: FeedbackThreadRecord['status'];
      replyMarkdown?: string;
    },
  ): FeedbackThreadRecord {
    const thread = this.feedback.requireById(threadId);
    if (
      principal.role !== 'admin' &&
      principal.userId !== thread.authorUserId &&
      principal.userId !== thread.recipientUserId
    ) {
      throw new AuthorizationError('Cannot update another user’s feedback thread');
    }

    const now = new Date().toISOString();
    this.feedback.updateById(threadId, {
      status: input.status,
      ...(input.replyMarkdown !== undefined
        ? { reply_markdown: sanitizePlainTextField(input.replyMarkdown, 4000) }
        : {}),
      ...(input.status === 'resolved' || input.status === 'wont_fix' ? { resolved_at: now } : {}),
      updated_at: now,
    });

    return this.feedback.requireById(threadId);
  }

  submitWeeklyCheckin(
    principal: AuthPrincipal,
    mentorshipId: string,
    input: {
      weekStartDate: string;
      applicationsTarget: number;
      applicationsCompleted: number;
      mockInterviewsCompleted?: number;
      hoursPracticed?: number;
      moodScore?: number;
      winsSummary: string;
      blockersSummary?: string;
    },
  ): WeeklyCheckinRecord {
    const link = this.links.requireById(mentorshipId);
    if (principal.userId !== link.menteeUserId && principal.role !== 'admin') {
      throw new AuthorizationError('Only the mentee can submit a weekly check-in');
    }

    const now = new Date().toISOString();
    const id = generateSortableId('evt');
    this.checkins.insertRow({
      id,
      mentorship_id: mentorshipId,
      mentee_user_id: link.menteeUserId,
      week_start_date: input.weekStartDate,
      applications_target: input.applicationsTarget,
      applications_completed: input.applicationsCompleted,
      mock_interviews_completed: input.mockInterviewsCompleted ?? 0,
      hours_practiced: input.hoursPracticed ?? 0,
      mood_score: input.moodScore ?? 3,
      wins_summary: sanitizePlainTextField(input.winsSummary, 3000),
      blockers_summary: sanitizePlainTextField(input.blockersSummary ?? '', 3000),
      mentor_feedback: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    });

    const nextCheckin = new Date(Date.now() + link.cadenceDays * 86400 * 1000).toISOString();
    this.links.updateById(mentorshipId, {
      next_checkin_at: nextCheckin,
      updated_at: now,
    });

    return this.checkins.requireById(id);
  }

  reviewWeeklyCheckin(
    principal: AuthPrincipal,
    checkinId: string,
    mentorFeedback: string,
  ): WeeklyCheckinRecord {
    const checkin = this.checkins.requireById(checkinId);
    const link = this.links.requireById(checkin.mentorshipId);

    if (
      principal.userId !== link.mentorUserId &&
      principal.role !== 'admin' &&
      principal.role !== 'placement_officer'
    ) {
      throw new AuthorizationError('Only the assigned mentor can review this check-in');
    }

    const now = new Date().toISOString();
    this.checkins.updateById(checkinId, {
      mentor_feedback: sanitizePlainTextField(mentorFeedback, 3000),
      reviewed_at: now,
      updated_at: now,
    });

    return this.checkins.requireById(checkinId);
  }

  listCheckins(principal: AuthPrincipal, mentorshipId: string): WeeklyCheckinRecord[] {
    const link = this.links.requireById(mentorshipId);
    if (
      principal.role !== 'admin' &&
      principal.role !== 'placement_officer' &&
      principal.userId !== link.mentorUserId &&
      principal.userId !== link.menteeUserId
    ) {
      throw new AuthorizationError('Access denied to mentorship check-ins');
    }
    return this.checkins.listByMentorship(mentorshipId);
  }
}
