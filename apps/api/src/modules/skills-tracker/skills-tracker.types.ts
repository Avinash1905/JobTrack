import { z } from 'zod';

export const SKILL_CATEGORIES = [
  'language',
  'framework',
  'database',
  'cloud',
  'architecture',
  'ai_ml',
  'tooling',
  'leadership',
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const EVIDENCE_TYPES = [
  'production_project',
  'oss_contribution',
  'benchmark',
  'certification',
  'tech_talk',
  'code_review',
] as const;

export const SESSION_MODES = [
  'deep_build',
  'kata_drill',
  'system_design',
  'debugging',
  'reading_notes',
  'mock_interview',
] as const;

export const UpsertSkillInventoryInputSchema = z.object({
  skillName: z.string().min(1).max(100),
  category: z.enum(SKILL_CATEGORIES).default('language'),
  currentLevel: z.number().int().min(1).max(5).default(3),
  targetLevel: z.number().int().min(1).max(5).default(4),
  confidenceScore: z.number().int().min(0).max(100).default(75),
  yearsExperience: z.number().min(0).max(50).default(1),
  halfLifeDays: z.number().int().min(7).max(365).default(45),
  marketDemandIndex: z.number().int().min(1).max(100).default(80),
  isCoreFocus: z.boolean().default(true),
});

export const LogSkillPracticeInputSchema = z.object({
  durationMinutes: z.number().int().min(5).max(600),
  sessionMode: z.enum(SESSION_MODES).default('deep_build'),
  difficulty: z.number().int().min(1).max(5).default(3),
  notes: z.string().max(2000).default(''),
});

export const AddSkillEvidenceInputSchema = z.object({
  evidenceType: z.enum(EVIDENCE_TYPES),
  title: z.string().min(3).max(160),
  referenceUrl: z.string().url().optional(),
  impactMetric: z.string().max(240).default(''),
  verificationLevel: z.enum(['self', 'peer', 'mentor', 'certified']).default('self'),
  pointsAwarded: z.number().int().min(1).max(50).default(12),
});

export const AddSkillAssessmentInputSchema = z.object({
  assessorType: z.enum(['self', 'mentor', 'automated_rubric']).default('self'),
  scorePct: z.number().int().min(0).max(100),
  strengths: z.array(z.string().max(160)).max(10).default([]),
  gaps: z.array(z.string().max(160)).max(10).default([]),
});

export const SkillGapQuerySchema = z.object({
  roleName: z.string().min(2).default('Staff Distributed Systems Engineer'),
});

export const CreateSkillLearningGoalInputSchema = z.object({
  skillId: z.string().min(4),
  targetLevel: z.number().int().min(1).max(5),
  weeklyMinutesBudget: z.number().int().min(15).max(2400).default(180),
  targetDate: z.string().min(8),
  notes: z.string().max(1000).default(''),
});

export const BatchAssessSkillsInputSchema = z.object({
  updates: z
    .array(
      z.object({
        skillId: z.string().min(4),
        currentLevel: z.number().int().min(1).max(5),
        confidenceScore: z.number().int().min(0).max(100),
      })
    )
    .min(1)
    .max(30),
});

export interface SkillLearningGoalRow {
  id: string;
  user_id: string;
  skill_id: string;
  target_level: number;
  weekly_minutes_budget: number;
  target_date: string;
  status: 'active' | 'achieved' | 'paused';
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SkillInventoryRow {
  id: string;
  user_id: string;
  skill_name: string;
  slug: string;
  category: SkillCategory;
  current_level: number;
  target_level: number;
  confidence_score: number;
  years_experience: number;
  half_life_days: number;
  market_demand_index: number;
  retention_pct: number;
  is_core_focus: number;
  last_practiced_at: string;
  created_at: string;
  updated_at: string;
}

export interface SkillEvidenceRow {
  id: string;
  skill_id: string;
  user_id: string;
  evidence_type: (typeof EVIDENCE_TYPES)[number];
  title: string;
  reference_url: string | null;
  impact_metric: string;
  verification_level: 'self' | 'peer' | 'mentor' | 'certified';
  points_awarded: number;
  logged_at: string;
}

export interface SkillPracticeSessionRow {
  id: string;
  skill_id: string;
  user_id: string;
  duration_minutes: number;
  session_mode: (typeof SESSION_MODES)[number];
  difficulty: number;
  retention_boost: number;
  notes: string;
  practiced_at: string;
}
