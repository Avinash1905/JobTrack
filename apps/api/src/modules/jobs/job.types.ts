import { z } from 'zod';
import {
  CurrencyCodeSchema,
  EmploymentTypeSchema,
  ExperienceLevelSchema,
  WorkModeSchema,
  type CurrencyCode,
  type EmploymentType,
  type ExperienceLevel,
  type WorkMode,
} from '@jobtrack/shared';

export const JobStatusSchema = z.enum(['draft', 'open', 'paused', 'closed', 'expired']);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const SalaryPeriodSchema = z.enum(['annual', 'monthly', 'hourly']);
export type SalaryPeriod = z.infer<typeof SalaryPeriodSchema>;

export const CreateJobInputSchema = z.object({
  externalId: z.string().max(120).optional(),
  companyName: z.string().trim().min(1).max(160),
  title: z.string().trim().min(2).max(200),
  department: z.string().trim().max(120).optional(),
  location: z.string().trim().min(1).max(160),
  workMode: WorkModeSchema.default('remote'),
  employmentType: EmploymentTypeSchema.default('full_time'),
  experienceLevel: ExperienceLevelSchema.default('mid'),
  salaryMin: z.coerce.number().min(0).optional(),
  salaryMax: z.coerce.number().min(0).optional(),
  salaryCurrency: CurrencyCodeSchema.default('USD'),
  salaryPeriod: SalaryPeriodSchema.default('annual'),
  description: z.string().min(10).max(25000),
  requirements: z.array(z.string().trim().min(1)).default([]),
  skills: z.array(z.string().trim().min(1)).default([]),
  benefits: z.array(z.string().trim().min(1)).default([]),
  applyUrl: z.string().url().optional(),
  source: z.string().trim().max(64).default('internal'),
  status: JobStatusSchema.default('open'),
  applicationDeadline: z.string().optional(),
});
export type CreateJobInput = z.infer<typeof CreateJobInputSchema>;

export const UpdateJobInputSchema = CreateJobInputSchema.partial();
export type UpdateJobInput = z.infer<typeof UpdateJobInputSchema>;

export const JobSearchQuerySchema = z.object({
  q: z.string().max(300).optional(),
  company: z.string().max(120).optional(),
  location: z.string().max(120).optional(),
  workMode: WorkModeSchema.optional(),
  employmentType: EmploymentTypeSchema.optional(),
  experienceLevel: ExperienceLevelSchema.optional(),
  minSalaryAnnual: z.coerce.number().min(0).optional(),
  skill: z.string().max(80).optional(),
  status: JobStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['published_at', 'normalized_annual_max', 'created_at', 'title']).default('published_at'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});
export type JobSearchQuery = z.infer<typeof JobSearchQuerySchema>;

export const SavedSearchInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  queryText: z.string().max(300).default(''),
  filters: z.record(z.unknown()).default({}),
  alertFrequency: z.enum(['instant', 'daily', 'weekly', 'off']).default('daily'),
});

export interface JobRecord {
  id: string;
  externalId: string | null;
  fingerprint: string;
  postedByUserId: string | null;
  organizationId: string | null;
  companyName: string;
  title: string;
  slug: string;
  department: string | null;
  location: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: CurrencyCode;
  salaryPeriod: SalaryPeriod;
  normalizedAnnualMin: number | null;
  normalizedAnnualMax: number | null;
  description: string;
  requirements: string[];
  skills: string[];
  benefits: string[];
  applyUrl: string | null;
  source: string;
  status: JobStatus;
  applicationDeadline: string | null;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedSearchRecord {
  id: string;
  userId: string;
  name: string;
  queryText: string;
  filters: Record<string, unknown>;
  alertFrequency: 'instant' | 'daily' | 'weekly' | 'off';
  lastRunAt: string | null;
  lastMatchCount: number;
  createdAt: string;
  updatedAt: string;
}

export function normalizeAnnualSalary(
  amount: number | null | undefined,
  period: SalaryPeriod
): number | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return null;
  switch (period) {
    case 'annual':
      return Math.round(amount);
    case 'monthly':
      return Math.round(amount * 12);
    case 'hourly':
      return Math.round(amount * 2080);
  }
}
