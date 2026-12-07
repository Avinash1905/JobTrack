import { BaseRepository } from '../../db/base-repository.js';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type {
  FeedbackThreadRecord,
  MentorshipLinkRecord,
  WeeklyCheckinRecord,
} from './mentorship.types.js';

type MentorshipRow = {
  id: string;
  mentor_user_id: string;
  mentee_user_id: string;
  program_name: string;
  focus_areas_json: string;
  status: MentorshipLinkRecord['status'];
  cadence_days: number;
  next_checkin_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

type FeedbackRow = {
  id: string;
  mentorship_id: string | null;
  author_user_id: string;
  recipient_user_id: string;
  target_type: FeedbackThreadRecord['targetType'];
  target_id: string;
  section_ref: string | null;
  severity: FeedbackThreadRecord['severity'];
  status: FeedbackThreadRecord['status'];
  comment_markdown: string;
  reply_markdown: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

type CheckinRow = {
  id: string;
  mentorship_id: string;
  mentee_user_id: string;
  week_start_date: string;
  applications_target: number;
  applications_completed: number;
  mock_interviews_completed: number;
  hours_practiced: number;
  mood_score: number;
  wins_summary: string;
  blockers_summary: string;
  mentor_feedback: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

function safeJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export class MentorshipLinkRepository extends BaseRepository<MentorshipLinkRecord, MentorshipRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'mentorship_links',
      entityName: 'MentorshipLink',
      columns: [
        'id',
        'mentor_user_id',
        'mentee_user_id',
        'program_name',
        'focus_areas_json',
        'status',
        'cadence_days',
        'next_checkin_at',
        'notes',
        'created_at',
        'updated_at',
      ],
      defaultSortColumn: 'updated_at',
      mapRow: (row) => ({
        id: row.id,
        mentorUserId: row.mentor_user_id,
        menteeUserId: row.mentee_user_id,
        programName: row.program_name,
        focusAreas: safeJsonArray(row.focus_areas_json),
        status: row.status,
        cadenceDays: row.cadence_days,
        nextCheckinAt: row.next_checkin_at,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  findForParticipant(userId: string): MentorshipLinkRecord[] {
    const rows = this.db.all<MentorshipRow>(
      `SELECT ${this.selectColumnsSql}
       FROM ${this.tableName}
       WHERE mentor_user_id = ? OR mentee_user_id = ?
       ORDER BY updated_at DESC;`,
      [userId, userId],
    );
    return rows.map((row) => this.mapRow(row));
  }

  findPair(mentorUserId: string, menteeUserId: string): MentorshipLinkRecord | null {
    const row = this.db.get<MentorshipRow>(
      `SELECT ${this.selectColumnsSql}
       FROM ${this.tableName}
       WHERE mentor_user_id = ? AND mentee_user_id = ?
       LIMIT 1;`,
      [mentorUserId, menteeUserId],
    );
    return row ? this.mapRow(row) : null;
  }
}

export class FeedbackThreadRepository extends BaseRepository<FeedbackThreadRecord, FeedbackRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'review_feedback_threads',
      entityName: 'FeedbackThread',
      columns: [
        'id',
        'mentorship_id',
        'author_user_id',
        'recipient_user_id',
        'target_type',
        'target_id',
        'section_ref',
        'severity',
        'status',
        'comment_markdown',
        'reply_markdown',
        'resolved_at',
        'created_at',
        'updated_at',
      ],
      defaultSortColumn: 'created_at',
      mapRow: (row) => ({
        id: row.id,
        mentorshipId: row.mentorship_id,
        authorUserId: row.author_user_id,
        recipientUserId: row.recipient_user_id,
        targetType: row.target_type,
        targetId: row.target_id,
        sectionRef: row.section_ref,
        severity: row.severity,
        status: row.status,
        commentMarkdown: row.comment_markdown,
        replyMarkdown: row.reply_markdown,
        resolvedAt: row.resolved_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  listByTarget(targetType: string, targetId: string): FeedbackThreadRecord[] {
    const rows = this.db.all<FeedbackRow>(
      `SELECT ${this.selectColumnsSql}
       FROM ${this.tableName}
       WHERE target_type = ? AND target_id = ?
       ORDER BY created_at DESC;`,
      [targetType, targetId],
    );
    return rows.map((r) => this.mapRow(r));
  }
}

export class WeeklyCheckinRepository extends BaseRepository<WeeklyCheckinRecord, CheckinRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'weekly_checkins',
      entityName: 'WeeklyCheckin',
      columns: [
        'id',
        'mentorship_id',
        'mentee_user_id',
        'week_start_date',
        'applications_target',
        'applications_completed',
        'mock_interviews_completed',
        'hours_practiced',
        'mood_score',
        'wins_summary',
        'blockers_summary',
        'mentor_feedback',
        'reviewed_at',
        'created_at',
        'updated_at',
      ],
      defaultSortColumn: 'week_start_date',
      mapRow: (row) => ({
        id: row.id,
        mentorshipId: row.mentorship_id,
        menteeUserId: row.mentee_user_id,
        weekStartDate: row.week_start_date,
        applicationsTarget: row.applications_target,
        applicationsCompleted: row.applications_completed,
        mockInterviewsCompleted: row.mock_interviews_completed,
        hoursPracticed: row.hours_practiced,
        moodScore: row.mood_score,
        winsSummary: row.wins_summary,
        blockersSummary: row.blockers_summary,
        mentorFeedback: row.mentor_feedback,
        reviewedAt: row.reviewed_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  listByMentorship(mentorshipId: string): WeeklyCheckinRecord[] {
    const rows = this.db.all<CheckinRow>(
      `SELECT ${this.selectColumnsSql}
       FROM ${this.tableName}
       WHERE mentorship_id = ?
       ORDER BY week_start_date DESC;`,
      [mentorshipId],
    );
    return rows.map((r) => this.mapRow(r));
  }
}
