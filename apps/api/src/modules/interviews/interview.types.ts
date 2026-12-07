import { z } from 'zod';
import {
  InterviewOutcomeSchema,
  InterviewStatusSchema,
  InterviewTypeSchema,
  type InterviewOutcome,
  type InterviewStatus,
  type InterviewType,
} from '@jobtrack/shared';

export const CreateInterviewInputSchema = z.object({
  applicationId: z.string().optional(),
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(2).max(160),
  roundName: z.string().trim().min(2).max(120),
  interviewType: InterviewTypeSchema,
  scheduledStart: z.string().datetime(),
  scheduledEnd: z.string().datetime(),
  timezone: z.string().default('UTC'),
  locationOrLink: z.string().max(400).optional(),
  interviewerNames: z.array(z.string().trim().min(1)).default([]),
  prepChecklist: z.array(z.object({ item: z.string(), done: z.boolean().default(false) })).default([]),
});
export type CreateInterviewInput = z.infer<typeof CreateInterviewInputSchema>;

export const UpdateInterviewInputSchema = CreateInterviewInputSchema.partial().extend({
  status: InterviewStatusSchema.optional(),
  outcome: InterviewOutcomeSchema.optional(),
  debriefNotes: z.string().max(10000).optional(),
  confidenceRating: z.coerce.number().int().min(1).max(5).optional(),
});
export type UpdateInterviewInput = z.infer<typeof UpdateInterviewInputSchema>;

export const PrepQuestionInputSchema = z.object({
  category: z.enum([
    'algorithms',
    'system_design',
    'behavioral',
    'frontend',
    'backend',
    'database',
    'leadership',
    'product',
  ]),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  companyTag: z.string().max(100).optional(),
  roleTag: z.string().max(100).optional(),
  questionText: z.string().trim().min(5).max(2000),
  sampleAnswerMarkdown: z.string().max(10000).default(''),
  keyPoints: z.array(z.string().trim().min(1)).default([]),
});

export const StarStoryInputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  competency: z.string().trim().min(2).max(80),
  situation: z.string().trim().min(10).max(4000),
  task: z.string().trim().min(10).max(4000),
  action: z.string().trim().min(10).max(6000),
  result: z.string().trim().min(10).max(4000),
  metrics: z.array(z.string().trim().min(1)).default([]),
  tags: z.array(z.string().trim().min(1)).default([]),
});

export const MockEvaluationInputSchema = z.object({
  interviewId: z.string().optional(),
  topic: z.string().trim().min(2).max(200),
  interviewType: InterviewTypeSchema,
  problemSolvingScore: z.coerce.number().int().min(1).max(5),
  communicationScore: z.coerce.number().int().min(1).max(5),
  technicalDepthScore: z.coerce.number().int().min(1).max(5),
  codeOrDesignQualityScore: z.coerce.number().int().min(1).max(5),
  strengths: z.string().max(4000).default(''),
  improvements: z.string().max(4000).default(''),
});

export interface InterviewRecord {
  id: string;
  userId: string;
  applicationId: string | null;
  companyName: string;
  roleTitle: string;
  roundName: string;
  interviewType: InterviewType;
  status: InterviewStatus;
  outcome: InterviewOutcome;
  scheduledStart: string;
  scheduledEnd: string;
  timezone: string;
  locationOrLink: string | null;
  interviewerNames: string[];
  prepChecklist: Array<{ item: string; done: boolean }>;
  debriefNotes: string | null;
  confidenceRating: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PrepQuestionRecord {
  id: string;
  userId: string | null;
  category:
    | 'algorithms'
    | 'system_design'
    | 'behavioral'
    | 'frontend'
    | 'backend'
    | 'database'
    | 'leadership'
    | 'product';
  difficulty: 'easy' | 'medium' | 'hard';
  companyTag: string | null;
  roleTag: string | null;
  questionText: string;
  sampleAnswerMarkdown: string;
  keyPoints: string[];
  isCurated: boolean;
  practiceCount: number;
  lastPracticedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StarStoryRecord {
  id: string;
  userId: string;
  title: string;
  competency: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  metrics: string[];
  tags: string[];
  strengthScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface MockRubricEvaluationRecord {
  id: string;
  userId: string;
  interviewId: string | null;
  topic: string;
  interviewType: InterviewType;
  problemSolvingScore: number;
  communicationScore: number;
  technicalDepthScore: number;
  codeOrDesignQualityScore: number;
  overallScore: number;
  strengths: string;
  improvements: string;
  evaluatedAt: string;
}
