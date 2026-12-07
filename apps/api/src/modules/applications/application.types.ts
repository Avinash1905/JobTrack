import { z } from 'zod';
import {
  ApplicationPrioritySchema,
  ApplicationStatusSchema,
  CurrencyCodeSchema,
  WorkModeSchema,
  type ApplicationPriority,
  type ApplicationStatus,
  type CurrencyCode,
  type WorkMode,
} from '@jobtrack/shared';

export const CreateApplicationInputSchema = z.object({
  jobId: z.string().optional(),
  resumeId: z.string().optional(),
  companyName: z.string().trim().min(1).max(160),
  jobTitle: z.string().trim().min(2).max(200),
  jobUrl: z.string().url().optional(),
  location: z.string().max(160).optional(),
  workMode: WorkModeSchema.default('remote'),
  employmentType: z.string().max(40).default('full_time'),
  status: ApplicationStatusSchema.default('saved'),
  priority: ApplicationPrioritySchema.default('medium'),
  source: z.string().max(64).default('direct'),
  expectedSalary: z.coerce.number().min(0).optional(),
  currency: CurrencyCodeSchema.default('USD'),
  deadlineAt: z.string().optional(),
  followUpAt: z.string().optional(),
  tags: z.array(z.string().trim().min(1)).default([]),
  customFields: z.record(z.unknown()).default({}),
});
export type CreateApplicationInput = z.infer<typeof CreateApplicationInputSchema>;

export const UpdateApplicationInputSchema = CreateApplicationInputSchema.partial().extend({
  offeredSalary: z.coerce.number().min(0).optional(),
  matchScore: z.coerce.number().min(0).max(100).optional(),
  stageKey: z.string().min(1).max(60).optional(),
});
export type UpdateApplicationInput = z.infer<typeof UpdateApplicationInputSchema>;

export const CreateNoteInputSchema = z.object({
  category: z.enum(['general', 'research', 'interview_prep', 'follow_up', 'offer']).default('general'),
  content: z.string().trim().min(1).max(10000),
  isPinned: z.boolean().default(false),
});

export const CreateReferralInputSchema = z.object({
  referrerName: z.string().trim().min(2).max(120),
  referrerEmail: z.string().email().optional(),
  referrerRole: z.string().max(120).optional(),
  relationship: z.string().max(120).optional(),
  status: z.enum(['identified', 'requested', 'submitted', 'confirmed', 'declined']).default('requested'),
  notes: z.string().max(2000).optional(),
});

export interface ApplicationRecord {
  id: string;
  userId: string;
  jobId: string | null;
  resumeId: string | null;
  companyName: string;
  jobTitle: string;
  jobUrl: string | null;
  location: string | null;
  workMode: WorkMode;
  employmentType: string;
  status: ApplicationStatus;
  stageKey: string;
  priority: ApplicationPriority;
  source: string;
  expectedSalary: number | null;
  offeredSalary: number | null;
  currency: CurrencyCode;
  matchScore: number | null;
  appliedAt: string | null;
  deadlineAt: string | null;
  followUpAt: string | null;
  stageEnteredAt: string;
  archivedAt: string | null;
  tags: string[];
  customFields: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineStageRecord {
  id: string;
  userId: string;
  key: string;
  label: string;
  sortOrder: number;
  wipLimit: number | null;
  slaDays: number | null;
  color: string;
  isTerminal: boolean;
  createdAt: string;
}

export interface ApplicationNoteRecord {
  id: string;
  applicationId: string;
  userId: string;
  category: 'general' | 'research' | 'interview_prep' | 'follow_up' | 'offer';
  content: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationEventRecord {
  id: string;
  applicationId: string;
  userId: string;
  eventType: string;
  fromStage: string | null;
  toStage: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface ReferralRecord {
  id: string;
  applicationId: string;
  userId: string;
  referrerName: string;
  referrerEmail: string | null;
  referrerRole: string | null;
  relationship: string | null;
  status: 'identified' | 'requested' | 'submitted' | 'confirmed' | 'declined';
  requestedAt: string | null;
  submittedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
