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

export interface SkillBenchmarkSpec {
  skillName: string;
  category: SkillCategory;
  defaultHalfLifeDays: number;
  marketDemandIndex: number;
  hoursPerLevelStep: number;
}

export const SKILL_MARKET_CATALOG: readonly SkillBenchmarkSpec[] = [
  { skillName: 'TypeScript', category: 'language', defaultHalfLifeDays: 60, marketDemandIndex: 94, hoursPerLevelStep: 14 },
  { skillName: 'Python', category: 'language', defaultHalfLifeDays: 55, marketDemandIndex: 96, hoursPerLevelStep: 14 },
  { skillName: 'Go', category: 'language', defaultHalfLifeDays: 45, marketDemandIndex: 86, hoursPerLevelStep: 18 },
  { skillName: 'Rust', category: 'language', defaultHalfLifeDays: 35, marketDemandIndex: 76, hoursPerLevelStep: 24 },
  { skillName: 'React', category: 'framework', defaultHalfLifeDays: 50, marketDemandIndex: 93, hoursPerLevelStep: 14 },
  { skillName: 'Node.js', category: 'framework', defaultHalfLifeDays: 55, marketDemandIndex: 88, hoursPerLevelStep: 12 },
  { skillName: 'FastAPI', category: 'framework', defaultHalfLifeDays: 45, marketDemandIndex: 84, hoursPerLevelStep: 10 },
  { skillName: 'PostgreSQL', category: 'database', defaultHalfLifeDays: 50, marketDemandIndex: 92, hoursPerLevelStep: 16 },
  { skillName: 'Redis', category: 'database', defaultHalfLifeDays: 45, marketDemandIndex: 82, hoursPerLevelStep: 10 },
  { skillName: 'Kafka', category: 'architecture', defaultHalfLifeDays: 35, marketDemandIndex: 85, hoursPerLevelStep: 18 },
  { skillName: 'Kubernetes', category: 'cloud', defaultHalfLifeDays: 35, marketDemandIndex: 90, hoursPerLevelStep: 20 },
  { skillName: 'Terraform', category: 'cloud', defaultHalfLifeDays: 40, marketDemandIndex: 83, hoursPerLevelStep: 14 },
  { skillName: 'AWS', category: 'cloud', defaultHalfLifeDays: 45, marketDemandIndex: 94, hoursPerLevelStep: 20 },
  { skillName: 'System Design', category: 'architecture', defaultHalfLifeDays: 40, marketDemandIndex: 95, hoursPerLevelStep: 22 },
  { skillName: 'PyTorch', category: 'ai_ml', defaultHalfLifeDays: 30, marketDemandIndex: 91, hoursPerLevelStep: 24 },
  { skillName: 'LLM Evaluation', category: 'ai_ml', defaultHalfLifeDays: 28, marketDemandIndex: 92, hoursPerLevelStep: 16 },
  { skillName: 'Observability', category: 'tooling', defaultHalfLifeDays: 45, marketDemandIndex: 84, hoursPerLevelStep: 12 },
  { skillName: 'Technical Strategy', category: 'leadership', defaultHalfLifeDays: 60, marketDemandIndex: 87, hoursPerLevelStep: 16 },
];

export interface RoleSkillRequirement {
  skillName: string;
  requiredLevel: number;
  weight: number;
}

export const TARGET_ROLE_SKILL_MATRIX: Record<string, readonly RoleSkillRequirement[]> = {
  'Staff Distributed Systems Engineer': [
    { skillName: 'System Design', requiredLevel: 5, weight: 0.25 },
    { skillName: 'Go', requiredLevel: 4, weight: 0.18 },
    { skillName: 'PostgreSQL', requiredLevel: 4, weight: 0.16 },
    { skillName: 'Kafka', requiredLevel: 4, weight: 0.15 },
    { skillName: 'Kubernetes', requiredLevel: 4, weight: 0.14 },
    { skillName: 'Technical Strategy', requiredLevel: 4, weight: 0.12 },
  ],
  'Senior AI Product Engineer': [
    { skillName: 'Python', requiredLevel: 4, weight: 0.22 },
    { skillName: 'TypeScript', requiredLevel: 4, weight: 0.20 },
    { skillName: 'React', requiredLevel: 4, weight: 0.16 },
    { skillName: 'LLM Evaluation', requiredLevel: 4, weight: 0.20 },
    { skillName: 'FastAPI', requiredLevel: 4, weight: 0.12 },
    { skillName: 'PostgreSQL', requiredLevel: 3, weight: 0.10 },
  ],
  'Senior Full-Stack Engineer': [
    { skillName: 'TypeScript', requiredLevel: 4, weight: 0.24 },
    { skillName: 'React', requiredLevel: 4, weight: 0.22 },
    { skillName: 'Node.js', requiredLevel: 4, weight: 0.20 },
    { skillName: 'PostgreSQL', requiredLevel: 4, weight: 0.18 },
    { skillName: 'AWS', requiredLevel: 3, weight: 0.16 },
  ],
  'Platform SRE Lead': [
    { skillName: 'Kubernetes', requiredLevel: 5, weight: 0.26 },
    { skillName: 'Terraform', requiredLevel: 4, weight: 0.20 },
    { skillName: 'AWS', requiredLevel: 4, weight: 0.20 },
    { skillName: 'Go', requiredLevel: 4, weight: 0.16 },
    { skillName: 'Observability', requiredLevel: 4, weight: 0.18 },
  ],
};

export const SkillInventoryItemSchema = z.object({
  id: z.string(),
  skillName: z.string(),
  category: z.enum(SKILL_CATEGORIES),
  currentLevel: z.number().int().min(1).max(5),
  targetLevel: z.number().int().min(1).max(5),
  confidenceScore: z.number().min(0).max(100),
  yearsExperience: z.number().min(0),
  halfLifeDays: z.number().int().min(7),
  marketDemandIndex: z.number().int().min(1).max(100),
  retentionPct: z.number().min(0).max(100),
  lastPracticedAt: z.string(),
});

export type SkillInventoryItemDto = z.infer<typeof SkillInventoryItemSchema>;

export function computeEbbinghausRetentionPct(
  lastPracticedAtIso: string,
  halfLifeDays: number,
  evidenceCount = 0,
  nowMs = Date.now()
): number {
  const elapsedDays = Math.max(
    0,
    (nowMs - new Date(lastPracticedAtIso).getTime()) / 86_400_000
  );
  const effectiveHalfLife = halfLifeDays * (1 + Math.min(0.6, evidenceCount * 0.12));
  const decayFactor = Math.pow(0.5, elapsedDays / Math.max(7, effectiveHalfLife));
  return Number((Math.max(0.15, Math.min(1, decayFactor)) * 100).toFixed(1));
}

export function computeEffectiveSkillLevel(currentLevel: number, retentionPct: number): number {
  const multiplier = 0.55 + 0.45 * (retentionPct / 100);
  return Number((currentLevel * multiplier).toFixed(2));
}

export interface CompetencyLevelDescriptor {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  scopeExpectation: string;
  verificationSignal: string;
}

export const SKILL_COMPETENCY_LADDER: readonly CompetencyLevelDescriptor[] = [
  {
    level: 1,
    label: 'Foundational',
    scopeExpectation: 'Completes guided tutorials and small scoped bugfixes',
    verificationSignal: 'Basic syntax & conceptual quiz > 70%',
  },
  {
    level: 2,
    label: 'Working Practitioner',
    scopeExpectation: 'Ships routine production features with peer code review',
    verificationSignal: '1+ merged production module with tests',
  },
  {
    level: 3,
    label: 'Independent Senior',
    scopeExpectation: 'Owns complex subsystems, profiling, and failure-mode hardening',
    verificationSignal: 'Production benchmark or architecture doc',
  },
  {
    level: 4,
    label: 'Staff / Domain Specialist',
    scopeExpectation: 'Designs multi-team standards and resolves ambiguous bottlenecks',
    verificationSignal: 'Org-wide RFC or latency/reliability case study',
  },
  {
    level: 5,
    label: 'Principal / Industry Bar',
    scopeExpectation: 'Shapes technical strategy and mentors senior engineers across teams',
    verificationSignal: 'Published benchmarks, OSS leadership, or patents',
  },
];

export const SKILL_SYNERGY_GRAPH: ReadonlyArray<{
  skill: string;
  prerequisites: readonly string[];
  adjacentSynergies: readonly string[];
  recommendedWeeklyMinutes: number;
}> = [
  {
    skill: 'TypeScript',
    prerequisites: [],
    adjacentSynergies: ['React', 'Node.js', 'PostgreSQL'],
    recommendedWeeklyMinutes: 120,
  },
  {
    skill: 'React',
    prerequisites: ['TypeScript'],
    adjacentSynergies: ['Design Systems', 'Playwright', 'GraphQL'],
    recommendedWeeklyMinutes: 120,
  },
  {
    skill: 'PostgreSQL',
    prerequisites: [],
    adjacentSynergies: ['Redis', 'Kafka', 'System Design'],
    recommendedWeeklyMinutes: 150,
  },
  {
    skill: 'Kubernetes',
    prerequisites: ['AWS', 'Observability'],
    adjacentSynergies: ['Terraform', 'Go'],
    recommendedWeeklyMinutes: 180,
  },
  {
    skill: 'Kafka',
    prerequisites: ['PostgreSQL', 'Go'],
    adjacentSynergies: ['System Design', 'Observability'],
    recommendedWeeklyMinutes: 180,
  },
  {
    skill: 'LLM Evaluation',
    prerequisites: ['Python'],
    adjacentSynergies: ['FastAPI', 'PyTorch', 'PostgreSQL'],
    recommendedWeeklyMinutes: 160,
  },
];

export function projectSkillDecayCurve(
  halfLifeDays: number,
  evidenceCount: number,
  checkpointsDays: readonly number[] = [0, 7, 14, 30, 45, 60, 90]
): Array<{ day: number; retentionPct: number; effectiveFactor: number }> {
  const adjustedHalfLife = halfLifeDays * (1 + Math.min(0.65, evidenceCount * 0.12));
  return checkpointsDays.map((day) => {
    const raw = Math.pow(0.5, Math.max(0, day) / Math.max(7, adjustedHalfLife));
    const retentionPct = Number((Math.max(0.15, Math.min(1, raw)) * 100).toFixed(1));
    const effectiveFactor = Number((0.55 + 0.45 * (retentionPct / 100)).toFixed(3));
    return { day, retentionPct, effectiveFactor };
  });
}

export function allocateWeeklyPracticeMinutes(
  items: readonly { skillName: string; retentionPct: number; gapLevels: number; marketDemandIndex: number }[],
  weeklyBudgetMinutes: number
): Array<{ skillName: string; allocatedMinutes: number; priorityScore: number }> {
  if (items.length === 0 || weeklyBudgetMinutes <= 0) return [];
  const scored = items.map((item) => {
    const decayNeed = Math.max(5, 100 - item.retentionPct);
    const gapFactor = 1 + Math.max(0, item.gapLevels) * 0.85;
    const demandFactor = 0.6 + (item.marketDemandIndex / 100) * 0.6;
    const priorityScore = Number((decayNeed * gapFactor * demandFactor).toFixed(1));
    return { skillName: item.skillName, priorityScore };
  });
  const totalPriority = scored.reduce((s, x) => s + x.priorityScore, 0) || 1;
  return scored
    .map((s) => ({
      skillName: s.skillName,
      allocatedMinutes: Math.max(15, Math.round((s.priorityScore / totalPriority) * weeklyBudgetMinutes)),
      priorityScore: s.priorityScore,
    }))
    .sort((a, b) => b.priorityScore - a.priorityScore);
}
