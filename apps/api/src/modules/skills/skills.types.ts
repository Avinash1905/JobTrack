import { z } from 'zod';
import { SkillProficiencySchema, type SkillProficiency } from '@jobtrack/shared';

export const SkillCategorySchema = z.enum([
  'language',
  'framework',
  'database',
  'cloud',
  'architecture',
  'tooling',
  'soft_skill',
  'domain',
]);
export type SkillCategory = z.infer<typeof SkillCategorySchema>;

export const UpsertUserSkillSchema = z.object({
  skillName: z.string().trim().min(1).max(80),
  category: SkillCategorySchema.default('language'),
  proficiency: SkillProficiencySchema,
  yearsExperience: z.coerce.number().min(0).max(50).default(0),
  targetProficiency: SkillProficiencySchema.optional(),
  verifiedProjectsCount: z.coerce.number().int().min(0).default(0),
});

export const CreateRoadmapSchema = z.object({
  title: z.string().trim().min(2).max(160),
  targetRole: z.string().trim().min(2).max(120),
  targetTimelineWeeks: z.coerce.number().int().min(1).max(104).default(12),
  weeklyStudyHours: z.coerce.number().int().min(1).max(80).default(10),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        description: z.string().max(1000).default(''),
        skillTag: z.string().max(80).optional(),
        weekNumber: z.coerce.number().int().min(1).default(1),
        estimatedHours: z.coerce.number().min(0.5).max(200).default(4),
        resourceUrl: z.string().url().optional(),
      })
    )
    .default([]),
});

export const LogStudySessionSchema = z.object({
  roadmapId: z.string().optional(),
  topic: z.string().trim().min(2).max(160),
  durationMinutes: z.coerce.number().int().min(5).max(720),
  sessionType: z
    .enum(['reading', 'coding', 'system_design', 'mock_interview', 'project', 'practice'])
    .default('practice'),
  notes: z.string().max(2000).optional(),
});

export interface SkillCatalogItem {
  id: string;
  name: string;
  slug: string;
  category: SkillCategory;
  demandIndex: number;
  description: string;
  createdAt: string;
}

export interface UserSkillRecord {
  id: string;
  userId: string;
  skillName: string;
  category: SkillCategory;
  proficiency: SkillProficiency;
  yearsExperience: number;
  targetProficiency: SkillProficiency | null;
  verifiedProjectsCount: number;
  lastAssessedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareerRoadmapRecord {
  id: string;
  userId: string;
  title: string;
  targetRole: string;
  targetTimelineWeeks: number;
  weeklyStudyHours: number;
  status: 'draft' | 'active' | 'completed' | 'paused';
  progressPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapMilestoneRecord {
  id: string;
  roadmapId: string;
  title: string;
  description: string;
  skillTag: string | null;
  weekNumber: number;
  estimatedHours: number;
  resourceUrl: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudySessionRecord {
  id: string;
  userId: string;
  roadmapId: string | null;
  topic: string;
  durationMinutes: number;
  sessionType: 'reading' | 'coding' | 'system_design' | 'mock_interview' | 'project' | 'practice';
  notes: string | null;
  loggedAt: string;
}

export const PROFICIENCY_RANK: Record<SkillProficiency, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  expert: 4,
};
