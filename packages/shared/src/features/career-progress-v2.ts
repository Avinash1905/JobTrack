import { z } from 'zod';

export const CAREER_DISCIPLINES_V2 = [
  'software_engineering',
  'product_management',
  'data_science',
  'design',
  'security',
  'devops_sre',
] as const;
export type CareerDisciplineV2 = (typeof CAREER_DISCIPLINES_V2)[number];

export const CAREER_LEVELS_V2 = [
  'intern',
  'junior',
  'mid',
  'senior',
  'staff',
  'principal',
  'director',
  'vp',
] as const;
export type CareerLevelV2 = (typeof CAREER_LEVELS_V2)[number];

export const COMPETENCY_CATEGORIES_V2 = [
  'technical_depth',
  'system_architecture',
  'execution_delivery',
  'leadership_influence',
  'communication',
  'domain_craft',
] as const;
export type CompetencyCategoryV2 = (typeof COMPETENCY_CATEGORIES_V2)[number];

export const MILESTONE_STATUSES_V2 = ['not_started', 'in_progress', 'blocked', 'completed'] as const;
export type MilestoneStatusV2 = (typeof MILESTONE_STATUSES_V2)[number];

export const ACTIVITY_TYPES_V2 = [
  'mock_interview',
  'system_design_drill',
  'coding_practice',
  'portfolio_build',
  'mentorship_session',
  'application_batch',
  'certification_study',
] as const;
export type ActivityTypeV2 = (typeof ACTIVITY_TYPES_V2)[number];

export interface LevelBenchmarkSpecV2 {
  level: CareerLevelV2;
  rank: number;
  label: string;
  typicalYearsRange: string;
  scopeExpectation: string;
  minReadinessThreshold: number;
  defaultCompetencyTargets: Record<CompetencyCategoryV2, number>;
}

export const CAREER_LEVEL_LADDER_V2: Record<CareerLevelV2, LevelBenchmarkSpecV2> = {
  intern: {
    level: 'intern',
    rank: 1,
    label: 'Intern / Apprentice',
    typicalYearsRange: '0 yrs',
    scopeExpectation: 'Scoped tasks with active pairing and guided PR feedback.',
    minReadinessThreshold: 60,
    defaultCompetencyTargets: {
      technical_depth: 55,
      system_architecture: 35,
      execution_delivery: 55,
      leadership_influence: 30,
      communication: 60,
      domain_craft: 50,
    },
  },
  junior: {
    level: 'junior',
    rank: 2,
    label: 'Junior / L3',
    typicalYearsRange: '0-2 yrs',
    scopeExpectation: 'Independent feature tickets within a well-defined service.',
    minReadinessThreshold: 68,
    defaultCompetencyTargets: {
      technical_depth: 68,
      system_architecture: 50,
      execution_delivery: 70,
      leadership_influence: 40,
      communication: 68,
      domain_craft: 62,
    },
  },
  mid: {
    level: 'mid',
    rank: 3,
    label: 'Mid-Level / L4',
    typicalYearsRange: '2-5 yrs',
    scopeExpectation: 'End-to-end ownership of multi-week epics and on-call reliability.',
    minReadinessThreshold: 75,
    defaultCompetencyTargets: {
      technical_depth: 78,
      system_architecture: 68,
      execution_delivery: 80,
      leadership_influence: 58,
      communication: 75,
      domain_craft: 74,
    },
  },
  senior: {
    level: 'senior',
    rank: 4,
    label: 'Senior / L5',
    typicalYearsRange: '5-8 yrs',
    scopeExpectation: 'Multi-quarter technical designs, cross-team alignment, and mentoring.',
    minReadinessThreshold: 82,
    defaultCompetencyTargets: {
      technical_depth: 86,
      system_architecture: 84,
      execution_delivery: 86,
      leadership_influence: 76,
      communication: 84,
      domain_craft: 82,
    },
  },
  staff: {
    level: 'staff',
    rank: 5,
    label: 'Staff / L6',
    typicalYearsRange: '8-12 yrs',
    scopeExpectation: 'Org-wide architecture strategy, ambiguity resolution, and force multiplication.',
    minReadinessThreshold: 88,
    defaultCompetencyTargets: {
      technical_depth: 90,
      system_architecture: 92,
      execution_delivery: 88,
      leadership_influence: 88,
      communication: 90,
      domain_craft: 88,
    },
  },
  principal: {
    level: 'principal',
    rank: 6,
    label: 'Principal / L7',
    typicalYearsRange: '12+ yrs',
    scopeExpectation: 'Company-wide multi-year technical vision and critical platform bets.',
    minReadinessThreshold: 92,
    defaultCompetencyTargets: {
      technical_depth: 94,
      system_architecture: 96,
      execution_delivery: 90,
      leadership_influence: 94,
      communication: 94,
      domain_craft: 92,
    },
  },
  director: {
    level: 'director',
    rank: 7,
    label: 'Director / M2',
    typicalYearsRange: '10+ yrs',
    scopeExpectation: 'Multi-team org delivery, hiring strategy, and executive roadmap ownership.',
    minReadinessThreshold: 90,
    defaultCompetencyTargets: {
      technical_depth: 78,
      system_architecture: 84,
      execution_delivery: 92,
      leadership_influence: 95,
      communication: 95,
      domain_craft: 86,
    },
  },
  vp: {
    level: 'vp',
    rank: 8,
    label: 'VP / Executive',
    typicalYearsRange: '14+ yrs',
    scopeExpectation: 'P&L accountability, cross-functional executive strategy, and culture shaping.',
    minReadinessThreshold: 94,
    defaultCompetencyTargets: {
      technical_depth: 72,
      system_architecture: 80,
      execution_delivery: 94,
      leadership_influence: 98,
      communication: 98,
      domain_craft: 90,
    },
  },
};

export const ACTIVITY_XP_CATALOG_V2: Record<
  ActivityTypeV2,
  { label: string; baseXpPerHour: number; primaryCompetency: CompetencyCategoryV2 }
> = {
  mock_interview: {
    label: 'Mock Interview Loop',
    baseXpPerHour: 120,
    primaryCompetency: 'communication',
  },
  system_design_drill: {
    label: 'System Design Architecture Drill',
    baseXpPerHour: 110,
    primaryCompetency: 'system_architecture',
  },
  coding_practice: {
    label: 'Algorithm & Coding Kata',
    baseXpPerHour: 90,
    primaryCompetency: 'technical_depth',
  },
  portfolio_build: {
    label: 'Production Portfolio Build',
    baseXpPerHour: 100,
    primaryCompetency: 'execution_delivery',
  },
  mentorship_session: {
    label: 'Mentor Calibration & Review',
    baseXpPerHour: 85,
    primaryCompetency: 'leadership_influence',
  },
  application_batch: {
    label: 'Targeted Role Outreach',
    baseXpPerHour: 70,
    primaryCompetency: 'domain_craft',
  },
  certification_study: {
    label: 'Deep Certification Study',
    baseXpPerHour: 80,
    primaryCompetency: 'technical_depth',
  },
};

export const CreateCareerTrackSchemaV2 = z.object({
  title: z.string().min(3).max(120),
  discipline: z.enum(CAREER_DISCIPLINES_V2).default('software_engineering'),
  currentLevel: z.enum(['intern', 'junior', 'mid', 'senior', 'staff', 'principal', 'director']).default('mid'),
  targetLevel: z.enum(['junior', 'mid', 'senior', 'staff', 'principal', 'director', 'vp']).default('senior'),
  targetRoleTitle: z.string().min(3).max(120),
  targetCompUsd: z.number().int().min(0).max(5_000_000).nullable().optional(),
  targetDate: z.string().optional(),
  weeklyHoursBudget: z.number().int().min(1).max(80).default(10),
});
export type CreateCareerTrackInputV2 = z.infer<typeof CreateCareerTrackSchemaV2>;

export function computeXpLevelV2(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const level = Math.floor(Math.sqrt(safeXp / 120)) + 1;
  const floorXp = 120 * (level - 1) * (level - 1);
  const ceilXp = 120 * level * level;
  const span = Math.max(1, ceilXp - floorXp);
  const progressPct = Math.min(100, Math.round(((safeXp - floorXp) / span) * 100));
  return {
    level,
    currentLevelXp: safeXp - floorXp,
    nextLevelXp: ceilXp - floorXp,
    progressPct,
  };
}

export function computeStreakMultiplierV2(streakDays: number): number {
  const clamped = Math.max(0, streakDays);
  return Number((1 + Math.min(0.5, clamped * 0.02)).toFixed(2));
}

export function computeWeightedReadinessV2(input: {
  competencies: readonly { currentScore: number; targetScore: number; weight: number }[];
  milestones: readonly { progressPct: number; priority: 'low' | 'medium' | 'high' | 'critical' }[];
  weeklyMinutesLogged: number;
  weeklyMinutesBudget: number;
}): {
  readinessScore: number;
  competencyScore: number;
  milestoneScore: number;
  velocityScore: number;
} {
  let compWeighted = 0;
  let compTotalW = 0;
  for (const c of input.competencies) {
    const ratio = c.targetScore > 0 ? Math.min(1, c.currentScore / c.targetScore) : 1;
    compWeighted += ratio * 100 * c.weight;
    compTotalW += c.weight;
  }
  const competencyScore = compTotalW > 0 ? Number((compWeighted / compTotalW).toFixed(1)) : 50;

  const priorityWeights: Record<string, number> = { low: 1, medium: 1.5, high: 2.2, critical: 3 };
  let milWeighted = 0;
  let milTotalW = 0;
  for (const m of input.milestones) {
    const pw = priorityWeights[m.priority] ?? 1.5;
    milWeighted += m.progressPct * pw;
    milTotalW += pw;
  }
  const milestoneScore = milTotalW > 0 ? Number((milWeighted / milTotalW).toFixed(1)) : 0;

  const targetMins = Math.max(60, input.weeklyMinutesBudget * 60);
  const velocityScore = Number(Math.min(100, (input.weeklyMinutesLogged / targetMins) * 100).toFixed(1));

  const readinessScore = Number(
    (competencyScore * 0.5 + milestoneScore * 0.3 + velocityScore * 0.2).toFixed(1)
  );
  return { readinessScore, competencyScore, milestoneScore, velocityScore };
}

export interface DisciplineSkillTemplateV2 {
  discipline: CareerDisciplineV2;
  competencies: readonly {
    key: string;
    label: string;
    category: CompetencyCategoryV2;
    weight: number;
  }[];
}

export const DISCIPLINE_COMPETENCY_TEMPLATES_V2: Record<CareerDisciplineV2, DisciplineSkillTemplateV2> = {
  software_engineering: {
    discipline: 'software_engineering',
    competencies: [
      { key: 'algorithms_data_structures', label: 'Algorithms & Language Mastery', category: 'technical_depth', weight: 1.4 },
      { key: 'distributed_systems', label: 'Distributed Architecture & Scale', category: 'system_architecture', weight: 1.5 },
      { key: 'production_ops', label: 'Testing, Observability & Delivery', category: 'execution_delivery', weight: 1.2 },
      { key: 'tech_leadership', label: 'RFCs, Mentorship & Alignment', category: 'leadership_influence', weight: 1.3 },
    ],
  },
  product_management: {
    discipline: 'product_management',
    competencies: [
      { key: 'product_strategy', label: 'Product Vision & Market Strategy', category: 'domain_craft', weight: 1.5 },
      { key: 'experimentation_metrics', label: 'Metrics, Funnel & A/B Rigor', category: 'technical_depth', weight: 1.3 },
      { key: 'roadmap_execution', label: 'Cross-Functional Execution', category: 'execution_delivery', weight: 1.4 },
      { key: 'stakeholder_influence', label: 'Executive Alignment & Narrative', category: 'communication', weight: 1.4 },
    ],
  },
  data_science: {
    discipline: 'data_science',
    competencies: [
      { key: 'statistical_modeling', label: 'Statistical & Causal Inference', category: 'technical_depth', weight: 1.5 },
      { key: 'ml_production_systems', label: 'ML Pipelines & Feature Stores', category: 'system_architecture', weight: 1.4 },
      { key: 'business_translation', label: 'Decision Impact & Storytelling', category: 'communication', weight: 1.3 },
      { key: 'experiment_velocity', label: 'Model Evaluation & Iteration', category: 'execution_delivery', weight: 1.2 },
    ],
  },
  design: {
    discipline: 'design',
    competencies: [
      { key: 'interaction_systems', label: 'Interaction & Design Systems', category: 'domain_craft', weight: 1.5 },
      { key: 'user_research', label: 'Qualitative & Quantitative Research', category: 'technical_depth', weight: 1.3 },
      { key: 'design_critique', label: 'Critique Facilitation & Vision', category: 'leadership_influence', weight: 1.3 },
      { key: 'eng_handoff', label: 'Accessibility & Eng Collaboration', category: 'execution_delivery', weight: 1.2 },
    ],
  },
  security: {
    discipline: 'security',
    competencies: [
      { key: 'threat_modeling', label: 'Threat Modeling & AppSec', category: 'system_architecture', weight: 1.5 },
      { key: 'iam_crypto', label: 'IAM, Zero Trust & Cryptography', category: 'technical_depth', weight: 1.4 },
      { key: 'incident_response', label: 'Detection & Incident Command', category: 'execution_delivery', weight: 1.3 },
      { key: 'risk_governance', label: 'Compliance & Executive Risk Briefs', category: 'communication', weight: 1.2 },
    ],
  },
  devops_sre: {
    discipline: 'devops_sre',
    competencies: [
      { key: 'kubernetes_cloud', label: 'Cloud Infra, K8s & IaC', category: 'system_architecture', weight: 1.5 },
      { key: 'slo_observability', label: 'SLOs, Error Budgets & Tracing', category: 'technical_depth', weight: 1.4 },
      { key: 'automation_ci', label: 'CI/CD & Release Safety', category: 'execution_delivery', weight: 1.3 },
      { key: 'postmortem_culture', label: 'Blameless Reliability Leadership', category: 'leadership_influence', weight: 1.2 },
    ],
  },
};

export function evaluatePromotionReadinessChecklistV2(input: {
  readinessScore: number;
  targetLevel: CareerLevelV2;
  completedMilestones: number;
  totalMilestones: number;
  streakDays: number;
}): {
  readyForTargetLoop: boolean;
  thresholdRequired: number;
  blockers: string[];
} {
  const spec = CAREER_LEVEL_LADDER_V2[input.targetLevel];
  const thresholdRequired = spec.minReadinessThreshold;
  const blockers: string[] = [];

  if (input.readinessScore < thresholdRequired) {
    blockers.push(`Readiness score (${input.readinessScore}%) is below ${spec.label} threshold (${thresholdRequired}%).`);
  }
  if (input.totalMilestones > 0 && input.completedMilestones / input.totalMilestones < 0.6) {
    blockers.push('Fewer than 60% of planned track milestones are completed.');
  }
  if (input.streakDays < 3) {
    blockers.push('Establish at least a 3-day preparation streak to stabilize interview cadence.');
  }

  return {
    readyForTargetLoop: blockers.length === 0,
    thresholdRequired,
    blockers,
  };
}
