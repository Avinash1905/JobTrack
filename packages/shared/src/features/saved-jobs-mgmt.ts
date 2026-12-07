import { z } from 'zod';

export const SAVED_JOB_TRIAGE_STATUSES = [
  'inbox',
  'researching',
  'tailoring',
  'ready_to_apply',
  'applied',
  'archived',
] as const;
export type SavedJobTriageStatus = (typeof SAVED_JOB_TRIAGE_STATUSES)[number];

export const SAVED_JOB_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type SavedJobPriority = (typeof SAVED_JOB_PRIORITIES)[number];

export const ChecklistItemSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(200),
  completed: z.boolean().default(false),
  category: z.enum(['resume', 'referral', 'research', 'cover_letter', 'portfolio']).default('resume'),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const CreateSavedCollectionSchema = z.object({
  name: z.string().trim().min(2).max(64),
  description: z.string().trim().max(300).default(''),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#4f46e5'),
  iconKey: z.string().trim().min(1).max(32).default('bookmark'),
  targetWeeklyApplications: z.number().int().min(1).max(50).default(3),
});
export type CreateSavedCollectionInput = z.infer<typeof CreateSavedCollectionSchema>;

export const CreateSavedJobEntrySchema = z.object({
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
  triageStatus: z.enum(SAVED_JOB_TRIAGE_STATUSES).default('inbox'),
  priorityTier: z.enum(SAVED_JOB_PRIORITIES).default('medium'),
  excitementRating: z.number().int().min(1).max(5).default(3),
  fitScore: z.number().min(0).max(100).default(70),
  effortEstimateMins: z.number().int().min(5).max(480).default(45),
  applicationDeadline: z.string().nullable().optional(),
  followUpAt: z.string().nullable().optional(),
  referralContact: z.string().trim().max(120).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  notesMarkdown: z.string().max(10_000).default(''),
  checklist: z.array(ChecklistItemSchema).max(20).default([]),
});
export type CreateSavedJobEntryInput = z.infer<typeof CreateSavedJobEntrySchema>;

export const UpdateSavedJobEntrySchema = CreateSavedJobEntrySchema.partial();

export const DEFAULT_PREP_CHECKLIST_TEMPLATES: Record<
  'standard' | 'referral_driven' | 'senior_loop',
  readonly Omit<ChecklistItem, 'completed'>[]
> = {
  standard: [
    { id: 'chk_1', label: 'Tailor resume bullet points to top 3 JD requirements', category: 'resume' },
    { id: 'chk_2', label: 'Audit company product & recent engineering blog posts', category: 'research' },
    { id: 'chk_3', label: 'Verify compensation band & location expectations', category: 'research' },
    { id: 'chk_4', label: 'Submit application before priority window closes', category: 'resume' },
  ],
  referral_driven: [
    { id: 'chk_r1', label: 'Identify 1st/2nd degree team contacts on LinkedIn/alumni network', category: 'referral' },
    { id: 'chk_r2', label: 'Send concise referral request with 2 tailored impact metrics', category: 'referral' },
    { id: 'chk_r3', label: 'Customize resume PDF filename and keywords for ATS check', category: 'resume' },
    { id: 'chk_r4', label: 'Prepare 3-sentence "Why this team" outreach note', category: 'cover_letter' },
  ],
  senior_loop: [
    { id: 'chk_s1', label: 'Map past architecture projects to role scope & scale', category: 'portfolio' },
    { id: 'chk_s2', label: 'Tailor executive summary & leadership impact bullets', category: 'resume' },
    { id: 'chk_s3', label: 'Draft brief technical case study or portfolio link', category: 'portfolio' },
    { id: 'chk_s4', label: 'Reach out directly to hiring manager or engineering director', category: 'referral' },
  ],
};

export const TRIAGE_ALLOWED_TRANSITIONS: Record<SavedJobTriageStatus, readonly SavedJobTriageStatus[]> = {
  inbox: ['researching', 'tailoring', 'ready_to_apply', 'applied', 'archived'],
  researching: ['inbox', 'tailoring', 'ready_to_apply', 'applied', 'archived'],
  tailoring: ['researching', 'ready_to_apply', 'applied', 'archived'],
  ready_to_apply: ['tailoring', 'applied', 'archived'],
  applied: ['archived', 'ready_to_apply'],
  archived: ['inbox', 'researching'],
};

export interface ComparisonWeights {
  compensation: number;
  fitScore: number;
  excitement: number;
  urgency: number;
  prepEfficiency: number;
}

export const DEFAULT_COMPARISON_WEIGHTS: ComparisonWeights = {
  compensation: 0.25,
  fitScore: 0.30,
  excitement: 0.20,
  urgency: 0.15,
  prepEfficiency: 0.10,
};

export function isTriageTransitionValid(
  from: SavedJobTriageStatus,
  to: SavedJobTriageStatus
): boolean {
  if (from === to) return true;
  return TRIAGE_ALLOWED_TRANSITIONS[from].includes(to);
}

export function computeChecklistCompletionPct(checklist: readonly ChecklistItem[]): number {
  if (checklist.length === 0) return 0;
  const done = checklist.filter((item) => item.completed).length;
  return Math.round((done / checklist.length) * 100);
}

export function computeSavedJobUrgencyScore(input: {
  priorityTier: SavedJobPriority;
  fitScore: number;
  excitementRating: number;
  applicationDeadline: string | null;
  checklistCompletionPct: number;
  nowMs?: number;
}): {
  compositeScore: number;
  deadlineDaysRemaining: number | null;
  recommendedAction: string;
} {
  const now = input.nowMs ?? Date.now();
  const tierBase: Record<SavedJobPriority, number> = {
    low: 12,
    medium: 25,
    high: 40,
    urgent: 55,
  };

  let deadlineBoost = 0;
  let deadlineDaysRemaining: number | null = null;
  if (input.applicationDeadline) {
    const ms = Date.parse(input.applicationDeadline);
    if (Number.isFinite(ms)) {
      deadlineDaysRemaining = Math.ceil((ms - now) / 86_400_000);
      if (deadlineDaysRemaining <= 0) deadlineBoost = 30;
      else if (deadlineDaysRemaining <= 3) deadlineBoost = 26;
      else if (deadlineDaysRemaining <= 7) deadlineBoost = 18;
      else if (deadlineDaysRemaining <= 14) deadlineBoost = 10;
    }
  }

  const fitPart = Math.round(input.fitScore * 0.22);
  const excitePart = input.excitementRating * 3;
  const prepReadinessBoost = Math.round(input.checklistCompletionPct * 0.08);
  const compositeScore = Math.min(
    100,
    tierBase[input.priorityTier] + deadlineBoost + fitPart + excitePart + prepReadinessBoost
  );

  let recommendedAction = 'Review role details and assign target folder';
  if (deadlineDaysRemaining !== null && deadlineDaysRemaining <= 3) {
    recommendedAction = 'Deadline imminent: finalize checklist and submit immediately';
  } else if (input.checklistCompletionPct >= 75) {
    recommendedAction = 'Prep complete: promote to Ready to Apply and submit';
  } else if (input.fitScore >= 85 && input.excitementRating >= 4) {
    recommendedAction = 'High-conviction match: request referral before applying';
  } else if (input.checklistCompletionPct < 25) {
    recommendedAction = 'Start resume tailoring and company research checklist';
  }

  return {
    compositeScore,
    deadlineDaysRemaining,
    recommendedAction,
  };
}

export const CURATED_SAVED_FOLDER_PRESETS: readonly CreateSavedCollectionInput[] = [
  {
    name: 'High-Conviction Targets',
    description: 'Top-tier roles with strong domain fit and warm referral paths.',
    colorHex: '#4f46e5',
    iconKey: 'star',
    targetWeeklyApplications: 3,
  },
  {
    name: 'Fast-Track Remote',
    description: 'Distributed roles with transparent salary bands and streamlined loops.',
    colorHex: '#059669',
    iconKey: 'globe',
    targetWeeklyApplications: 4,
  },
  {
    name: 'Reach & Staff+ Opportunities',
    description: 'Stretch principal/staff roles requiring deeper portfolio tailoring.',
    colorHex: '#d97706',
    iconKey: 'rocket',
    targetWeeklyApplications: 2,
  },
  {
    name: 'Backlog & Watchlist',
    description: 'Interesting companies to monitor for newly opened reqs.',
    colorHex: '#64748b',
    iconKey: 'clock',
    targetWeeklyApplications: 1,
  },
];
