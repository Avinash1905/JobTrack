import { z } from 'zod';

export type AtsProvider = 'greenhouse' | 'lever' | 'ashby' | 'workday' | 'custom_json';

export const CreateFeedConnectorSchema = z.object({
  name: z.string().min(2).max(120),
  provider: z.enum(['greenhouse', 'lever', 'ashby', 'workday', 'custom_json']),
  companyName: z.string().min(1).max(140),
  feedUrl: z.string().url(),
  syncIntervalMinutes: z.number().int().min(15).max(10080).optional(),
  enabled: z.boolean().optional(),
});

export const IngestFeedPayloadSchema = z.object({
  payload: z.unknown(),
  expireMissing: z.boolean().optional(),
});

export interface FeedConnectorRecord {
  id: string;
  createdByUserId: string;
  organizationId: string | null;
  name: string;
  provider: AtsProvider;
  companyName: string;
  feedUrl: string;
  enabled: boolean;
  syncIntervalMinutes: number;
  lastSyncedAt: string | null;
  lastStatus: 'success' | 'partial' | 'failed' | null;
  lastImportedCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeedSyncRunRecord {
  id: string;
  connectorId: string;
  triggeredByUserId: string | null;
  status: 'running' | 'success' | 'partial' | 'failed';
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  expiredCount: number;
  errorSummary: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface NormalizedFeedJob {
  externalId: string;
  fingerprint: string;
  companyName: string;
  title: string;
  slug: string;
  department: string | null;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  employmentType: 'full_time' | 'part_time' | 'internship' | 'contract' | 'freelance' | 'apprenticeship';
  experienceLevel: 'intern' | 'entry' | 'associate' | 'mid' | 'senior' | 'staff' | 'principal' | 'executive';
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  description: string;
  skills: string[];
  applyUrl: string | null;
  publishedAt: string;
}
