import { z } from 'zod';

export const MentorshipLinkInputSchema = z.object({
  mentorUserId: z.string().min(4),
  menteeUserId: z.string().min(4),
  programName: z.string().min(2).max(120).optional(),
  focusAreas: z.array(z.string().min(1).max(60)).max(12).optional(),
  cadenceDays: z.number().int().min(1).max(90).optional(),
  notes: z.string().max(2000).optional(),
});

export const MentorshipStatusUpdateSchema = z.object({
  status: z.enum(['pending', 'active', 'paused', 'completed', 'declined']),
  nextCheckinAt: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const FeedbackThreadInputSchema = z.object({
  mentorshipId: z.string().optional(),
  recipientUserId: z.string().min(4),
  targetType: z.enum(['resume', 'cover_letter', 'application', 'star_story', 'roadmap']),
  targetId: z.string().min(4),
  sectionRef: z.string().max(120).optional(),
  severity: z.enum(['praise', 'suggestion', 'action_required', 'blocker']).optional(),
  commentMarkdown: z.string().min(3).max(4000),
});

export const FeedbackResolutionSchema = z.object({
  status: z.enum(['open', 'acknowledged', 'resolved', 'wont_fix']),
  replyMarkdown: z.string().max(4000).optional(),
});

export const WeeklyCheckinInputSchema = z.object({
  weekStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  applicationsTarget: z.number().int().min(0).max(100),
  applicationsCompleted: z.number().int().min(0).max(500),
  mockInterviewsCompleted: z.number().int().min(0).max(50).optional(),
  hoursPracticed: z.number().min(0).max(168).optional(),
  moodScore: z.number().int().min(1).max(5).optional(),
  winsSummary: z.string().max(3000),
  blockersSummary: z.string().max(3000).optional(),
});

export const MentorCheckinReviewSchema = z.object({
  mentorFeedback: z.string().min(2).max(3000),
});

export interface MentorshipLinkRecord {
  id: string;
  mentorUserId: string;
  menteeUserId: string;
  programName: string;
  focusAreas: string[];
  status: 'pending' | 'active' | 'paused' | 'completed' | 'declined';
  cadenceDays: number;
  nextCheckinAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackThreadRecord {
  id: string;
  mentorshipId: string | null;
  authorUserId: string;
  recipientUserId: string;
  targetType: 'resume' | 'cover_letter' | 'application' | 'star_story' | 'roadmap';
  targetId: string;
  sectionRef: string | null;
  severity: 'praise' | 'suggestion' | 'action_required' | 'blocker';
  status: 'open' | 'acknowledged' | 'resolved' | 'wont_fix';
  commentMarkdown: string;
  replyMarkdown: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyCheckinRecord {
  id: string;
  mentorshipId: string;
  menteeUserId: string;
  weekStartDate: string;
  applicationsTarget: number;
  applicationsCompleted: number;
  mockInterviewsCompleted: number;
  hoursPracticed: number;
  moodScore: number;
  winsSummary: string;
  blockersSummary: string;
  mentorFeedback: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
