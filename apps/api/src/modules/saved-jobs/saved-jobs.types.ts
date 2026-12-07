import { z } from 'zod';

export const TriageStatusEnum = z.enum([
  'inbox',
  'researching',
  'tailoring',
  'ready_to_apply',
  'applied',
  'archived',
]);
export type TriageStatus = z.infer<typeof TriageStatusEnum>;

export const PriorityTierEnum = z.enum(['low', 'medium', 'high', 'urgent']);
export type PriorityTier = z.infer<typeof PriorityTierEnum>;

export const ChecklistItemInputSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(200),
  completed: z.boolean().default(false),
  category: z.enum(['resume', 'referral', 'research', 'cover_letter', 'portfolio']).default('resume'),
});
export type ChecklistItemDto = z.infer<typeof ChecklistItemInputSchema>;

export const CreateCollectionBodySchema = z.object({
  name: z.string().trim().min(2).max(64),
  description: z.string().trim().max(300).default(''),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#4f46e5'),
  iconKey: z.string().trim().min(1).max(32).default('bookmark'),
  targetWeeklyApplications: z.number().int().min(1).max(50).default(3),
});
export type CreateCollectionBody = z.infer<typeof CreateCollectionBodySchema>;

export const UpdateCollectionBodySchema = CreateCollectionBodySchema.partial().extend({
  isArchived: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});
export type UpdateCollectionBody = z.infer<typeof UpdateCollectionBodySchema>;

export const CreateSavedJobBodySchema = z.object({
  jobId: z.string().min(4).max(64).nullable().optional(),
  collectionId: z.string().min(4).max(64).nullable().optional(),
  companyName: z.string().trim().min(1).max(120),
  jobTitle: z.string().trim().min(2).max(160),
  jobUrl: z.string().url().max(500).nullable().optional(),
  location: z.string().trim().max(120).default(''),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).default('remote'),
  salaryMin: z.number().min(0).max(5_000_000).nullable().optional(),
  salaryMax: z.number().min(0).max(5_000_000).nullable().optional(),
  salaryCurrency: z.string().length(3).default('USD'),
  triageStatus: TriageStatusEnum.default('inbox'),
  priorityTier: PriorityTierEnum.default('medium'),
  excitementRating: z.number().int().min(1).max(5).default(3),
  fitScore: z.number().min(0).max(100).default(70),
  effortEstimateMins: z.number().int().min(5).max(480).default(45),
  applicationDeadline: z.string().nullable().optional(),
  followUpAt: z.string().nullable().optional(),
  referralContact: z.string().trim().max(120).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  notesMarkdown: z.string().max(10_000).default(''),
  checklist: z.array(ChecklistItemInputSchema).max(20).default([]),
});
export type CreateSavedJobBody = z.infer<typeof CreateSavedJobBodySchema>;

export const UpdateSavedJobBodySchema = CreateSavedJobBodySchema.partial().extend({
  snoozedUntil: z.string().nullable().optional(),
});
export type UpdateSavedJobBody = z.infer<typeof UpdateSavedJobBodySchema>;

export const BulkTriageBodySchema = z.object({
  savedJobIds: z.array(z.string().min(4).max(64)).min(1).max(50),
  action: z.enum(['set_status', 'set_priority', 'move_collection', 'archive', 'add_tag']),
  triageStatus: TriageStatusEnum.optional(),
  priorityTier: PriorityTierEnum.optional(),
  collectionId: z.string().min(4).max(64).nullable().optional(),
  tag: z.string().trim().min(1).max(40).optional(),
});
export type BulkTriageBody = z.infer<typeof BulkTriageBodySchema>;

export const CreateComparisonBodySchema = z.object({
  title: z.string().trim().min(2).max(120),
  savedJobIds: z.array(z.string().min(4).max(64)).min(2).max(6),
  weights: z
    .object({
      compensation: z.number().min(0).max(1).default(0.25),
      fitScore: z.number().min(0).max(1).default(0.30),
      excitement: z.number().min(0).max(1).default(0.20),
      urgency: z.number().min(0).max(1).default(0.15),
      prepEfficiency: z.number().min(0).max(1).default(0.10),
    })
    .default({}),
  notes: z.string().max(2000).default(''),
});
export type CreateComparisonBody = z.infer<typeof CreateComparisonBodySchema>;

export const ListSavedJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  collectionId: z.string().optional(),
  triageStatus: TriageStatusEnum.optional(),
  priorityTier: PriorityTierEnum.optional(),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  search: z.string().max(120).optional(),
  sortBy: z.enum(['urgency', 'fit_score', 'deadline', 'saved_at', 'salary_max']).default('urgency'),
  includeArchived: z.coerce.boolean().default(false),
});

export const SavedJobIdParamSchema = z.object({
  savedJobId: z.string().min(4).max(64),
});

export const CollectionIdParamSchema = z.object({
  collectionId: z.string().min(4).max(64),
});

export interface SavedJobCollectionRow {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  description: string;
  color_hex: string;
  icon_key: string;
  sort_order: number;
  is_default: number;
  is_archived: number;
  target_weekly_applications: number;
  created_at: string;
  updated_at: string;
}

export interface SavedJobEntryRow {
  id: string;
  user_id: string;
  job_id: string | null;
  collection_id: string | null;
  company_name: string;
  job_title: string;
  job_url: string | null;
  location: string;
  work_mode: 'remote' | 'hybrid' | 'onsite';
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  triage_status: TriageStatus;
  priority_tier: PriorityTier;
  excitement_rating: number;
  fit_score: number;
  effort_estimate_mins: number;
  application_deadline: string | null;
  follow_up_at: string | null;
  referral_contact: string | null;
  tags_json: string;
  notes_markdown: string;
  checklist_json: string;
  converted_application_id: string | null;
  snoozed_until: string | null;
  saved_at: string;
  updated_at: string;
}

export interface SavedJobEnrichedDto {
  id: string;
  userId: string;
  jobId: string | null;
  collectionId: string | null;
  companyName: string;
  jobTitle: string;
  jobUrl: string | null;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  triageStatus: TriageStatus;
  priorityTier: PriorityTier;
  excitementRating: number;
  fitScore: number;
  effortEstimateMins: number;
  applicationDeadline: string | null;
  followUpAt: string | null;
  referralContact: string | null;
  tags: string[];
  notesMarkdown: string;
  checklist: ChecklistItemDto[];
  checklistCompletionPct: number;
  urgencyScore: number;
  deadlineDaysRemaining: number | null;
  recommendedAction: string;
  convertedApplicationId: string | null;
  snoozedUntil: string | null;
  savedAt: string;
  updatedAt: string;
}

export interface SavedJobComparisonResultItem {
  savedJobId: string;
  companyName: string;
  jobTitle: string;
  weightedScore: number;
  compensationScore: number;
  fitComponent: number;
  excitementComponent: number;
  urgencyComponent: number;
  efficiencyComponent: number;
  rank: number;
}

export interface SavedJobsPortfolioAnalytics {
  totalActive: number;
  byTriageStatus: Record<TriageStatus, number>;
  byPriority: Record<PriorityTier, number>;
  avgFitScore: number;
  avgChecklistCompletionPct: number;
  expiringWithin7Days: number;
  staleInboxOver14Days: number;
  totalEstimatedPrepHours: number;
  topTags: Array<{ tag: string; count: number }>;
  collectionBreakdown: Array<{
    collectionId: string;
    name: string;
    colorHex: string;
    count: number;
    readyCount: number;
    avgFitScore: number;
  }>;
}
