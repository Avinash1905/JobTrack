import { z } from 'zod';

export const CAREER_DISCIPLINES = [
  'software_engineering',
  'product_management',
  'data_science',
  'design',
  'security',
  'devops_sre',
] as const;

export const CURRENT_LEVELS = ['intern', 'junior', 'mid', 'senior', 'staff', 'principal', 'director'] as const;
export const TARGET_LEVELS = ['junior', 'mid', 'senior', 'staff', 'principal', 'director', 'vp'] as const;
export const COMPETENCY_CATEGORIES = [
  'technical_depth',
  'system_architecture',
  'execution_delivery',
  'leadership_influence',
  'communication',
  'domain_craft',
] as const;
export const MILESTONE_CATEGORIES = [
  'skill_certification',
  'portfolio_project',
  'interview_prep',
  'leadership_impact',
  'networking',
  'compensation_prep',
] as const;
export const MILESTONE_STATUSES = ['not_started', 'in_progress', 'blocked', 'completed'] as const;
export const MILESTONE_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export const ACTIVITY_TYPES = [
  'mock_interview',
  'system_design_drill',
  'coding_practice',
  'portfolio_build',
  'mentorship_session',
  'application_batch',
  'certification_study',
] as const;

export const createTrackSchema = z.object({
  title: z.string().min(3).max(120),
  discipline: z.enum(CAREER_DISCIPLINES).default('software_engineering'),
  currentLevel: z.enum(CURRENT_LEVELS).default('mid'),
  targetLevel: z.enum(TARGET_LEVELS).default('senior'),
  targetRoleTitle: z.string().min(3).max(120),
  targetCompUsd: z.number().int().min(0).max(5_000_000).nullable().optional(),
  targetDate: z.string().optional(),
  weeklyHoursBudget: z.number().int().min(1).max(80).default(10),
  seedDefaultCompetencies: z.boolean().default(true),
});
export type CreateTrackBody = z.infer<typeof createTrackSchema>;

export const updateTrackSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  targetLevel: z.enum(TARGET_LEVELS).optional(),
  targetRoleTitle: z.string().min(3).max(120).optional(),
  targetCompUsd: z.number().int().min(0).max(5_000_000).nullable().optional(),
  targetDate: z.string().nullable().optional(),
  status: z.enum(['active', 'paused', 'achieved', 'archived']).optional(),
  weeklyHoursBudget: z.number().int().min(1).max(80).optional(),
});
export type UpdateTrackBody = z.infer<typeof updateTrackSchema>;

export const upsertCompetencySchema = z.object({
  competencyKey: z.string().min(2).max(60),
  label: z.string().min(2).max(120),
  category: z.enum(COMPETENCY_CATEGORIES),
  currentScore: z.number().int().min(0).max(100),
  targetScore: z.number().int().min(10).max(100),
  weight: z.number().min(0.2).max(5).default(1),
  notes: z.string().max(1000).default(''),
});
export type UpsertCompetencyBody = z.infer<typeof upsertCompetencySchema>;

export const createMilestoneSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().max(2000).default(''),
  category: z.enum(MILESTONE_CATEGORIES),
  priority: z.enum(MILESTONE_PRIORITIES).default('medium'),
  xpReward: z.number().int().min(10).max(5000).default(120),
  estimatedHours: z.number().min(0.5).max(500).default(8),
  dependsOnMilestoneId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
});
export type CreateMilestoneBody = z.infer<typeof createMilestoneSchema>;

export const updateMilestoneSchema = z.object({
  title: z.string().min(3).max(140).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(MILESTONE_STATUSES).optional(),
  priority: z.enum(MILESTONE_PRIORITIES).optional(),
  progressPct: z.number().int().min(0).max(100).optional(),
  evidenceUrl: z.string().url().nullable().optional(),
  dueDate: z.string().nullable().optional(),
});
export type UpdateMilestoneBody = z.infer<typeof updateMilestoneSchema>;

export const logActivitySchema = z.object({
  activityType: z.enum(ACTIVITY_TYPES),
  title: z.string().min(3).max(140),
  minutesSpent: z.number().int().min(5).max(720).default(45),
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().max(1000).default(''),
});
export type LogActivityBody = z.infer<typeof logActivitySchema>;

export const createCheckinSchema = z.object({
  mentorName: z.string().min(2).max(100).default('Self-Reflection'),
  confidenceRating: z.number().int().min(1).max(5),
  winsSummary: z.string().min(10).max(2000),
  blockersSummary: z.string().max(2000).default(''),
  nextSprintFocus: z.string().min(6).max(1000),
  checkinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type CreateCheckinBody = z.infer<typeof createCheckinSchema>;

export const trackIdParamSchema = z.object({ trackId: z.string().min(4).max(64) });
export const milestoneIdParamSchema = z.object({
  trackId: z.string().min(4).max(64),
  milestoneId: z.string().min(4).max(64),
});

export interface CareerTrackRow {
  id: string;
  user_id: string;
  title: string;
  discipline: string;
  current_level: string;
  target_level: string;
  target_role_title: string;
  target_comp_usd: number | null;
  target_date: string | null;
  status: string;
  weekly_hours_budget: number;
  created_at: string;
  updated_at: string;
}

export interface CareerCompetencyRow {
  id: string;
  track_id: string;
  user_id: string;
  competency_key: string;
  label: string;
  category: string;
  current_score: number;
  target_score: number;
  weight: number;
  last_assessed_at: string;
  notes: string;
}

export interface CareerMilestoneRow {
  id: string;
  track_id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: string;
  progress_pct: number;
  xp_reward: number;
  estimated_hours: number;
  depends_on_milestone_id: string | null;
  evidence_url: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerActivityRow {
  id: string;
  track_id: string;
  user_id: string;
  activity_type: string;
  title: string;
  minutes_spent: number;
  base_xp: number;
  multiplier: number;
  awarded_xp: number;
  activity_date: string;
  notes: string;
  created_at: string;
}

export interface CareerSnapshotRow {
  id: string;
  track_id: string;
  user_id: string;
  readiness_score: number;
  competency_score: number;
  milestone_score: number;
  velocity_score: number;
  total_xp: number;
  current_streak_days: number;
  snapshot_date: string;
  created_at: string;
}

export interface CareerCheckinRow {
  id: string;
  track_id: string;
  user_id: string;
  mentor_name: string;
  confidence_rating: number;
  wins_summary: string;
  blockers_summary: string;
  next_sprint_focus: string;
  checkin_date: string;
  created_at: string;
}
