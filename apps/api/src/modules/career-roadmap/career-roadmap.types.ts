import { z } from 'zod';

export const NODE_CATEGORIES = [
  'foundations',
  'system_design',
  'coding_practice',
  'capstone_project',
  'domain_deep_dive',
  'leadership',
  'interview_prep',
] as const;

export const NODE_STATUSES = [
  'pending',
  'in_progress',
  'blocked',
  'completed',
  'skipped',
] as const;

export const TRACK_STATUSES = ['draft', 'active', 'paused', 'completed', 'archived'] as const;

export const ARTIFACT_TYPES = [
  'github_repo',
  'architecture_doc',
  'blog_post',
  'benchmark_report',
  'certification',
  'live_demo',
] as const;

export const VERIFICATION_STATUSES = [
  'draft',
  'self_verified',
  'mentor_reviewed',
  'published',
] as const;

export const CreateTrackInputSchema = z.object({
  title: z.string().min(3).max(160),
  currentRole: z.string().min(2).max(120),
  targetRole: z.string().min(2).max(120),
  targetLevel: z.string().min(1).max(24).default('L5'),
  weeklyHoursBudget: z.number().min(1).max(60).default(10),
  targetWeeks: z.number().int().min(2).max(104).default(12),
  templateKey: z.string().optional(),
});

export const UpdateTrackInputSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  weeklyHoursBudget: z.number().min(1).max(60).optional(),
  targetWeeks: z.number().int().min(2).max(104).optional(),
  status: z.enum(TRACK_STATUSES).optional(),
});

export const AddRoadmapNodeInputSchema = z.object({
  nodeCode: z.string().min(2).max(24),
  title: z.string().min(3).max(160),
  category: z.enum(NODE_CATEGORIES),
  weekNumber: z.number().int().min(1).max(104),
  estimatedHours: z.number().min(0.5).max(120).default(6),
  prerequisiteCodes: z.array(z.string()).max(12).default([]),
  skillTags: z.array(z.string().max(50)).max(15).default([]),
  deliverables: z.array(z.string().max(240)).max(10).default([]),
  priorityScore: z.number().int().min(1).max(100).default(70),
  notes: z.string().max(3000).default(''),
});

export const UpdateRoadmapNodeInputSchema = z.object({
  status: z.enum(NODE_STATUSES).optional(),
  loggedHoursDelta: z.number().min(0).max(40).optional(),
  weekNumber: z.number().int().min(1).max(104).optional(),
  notes: z.string().max(3000).optional(),
});

export const LogWeeklyCheckinInputSchema = z.object({
  weekNumber: z.number().int().min(1).max(104),
  plannedHours: z.number().min(1).max(80),
  actualHours: z.number().min(0).max(80),
  confidenceRating: z.number().int().min(1).max(5),
  winsSummary: z.string().max(2000).default(''),
  blockersSummary: z.string().max(2000).default(''),
  nextWeekFocus: z.string().max(1000).default(''),
});

export const CreateArtifactInputSchema = z.object({
  nodeId: z.string().optional(),
  artifactType: z.enum(ARTIFACT_TYPES),
  title: z.string().min(3).max(160),
  url: z.string().url().optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('self_verified'),
  impactSummary: z.string().max(2000).default(''),
});

export const SimulateTrackQuerySchema = z.object({
  weeklyHours: z.coerce.number().min(2).max(50).default(12),
});

export interface RoadmapTrackRow {
  id: string;
  user_id: string;
  title: string;
  current_role: string;
  target_role: string;
  target_level: string;
  weekly_hours_budget: number;
  target_weeks: number;
  status: (typeof TRACK_STATUSES)[number];
  readiness_score: number;
  pace_status: 'ahead' | 'on_track' | 'at_risk' | 'behind';
  started_at: string;
  target_completion_at: string;
  created_at: string;
  updated_at: string;
}

export interface RoadmapNodeRow {
  id: string;
  track_id: string;
  user_id: string;
  node_code: string;
  title: string;
  category: (typeof NODE_CATEGORIES)[number];
  week_number: number;
  estimated_hours: number;
  logged_hours: number;
  prerequisite_codes_json: string;
  skill_tags_json: string;
  deliverables_json: string;
  priority_score: number;
  status: (typeof NODE_STATUSES)[number];
  notes: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RoadmapCheckinRow {
  id: string;
  track_id: string;
  user_id: string;
  week_number: number;
  planned_hours: number;
  actual_hours: number;
  confidence_rating: number;
  momentum_score: number;
  wins_summary: string;
  blockers_summary: string;
  next_week_focus: string;
  created_at: string;
}

export interface RoadmapArtifactRow {
  id: string;
  track_id: string;
  node_id: string | null;
  user_id: string;
  artifact_type: (typeof ARTIFACT_TYPES)[number];
  title: string;
  url: string | null;
  verification_status: (typeof VERIFICATION_STATUSES)[number];
  impact_summary: string;
  created_at: string;
  updated_at: string;
}
