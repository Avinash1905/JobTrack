import type {
  SkillCategory,
  SkillEvidenceRow,
  SkillInventoryRow,
} from './skills-tracker.types.js';

export interface RoleBenchmarkRequirement {
  skillName: string;
  requiredLevel: number;
  weight: number;
  hoursPerLevelStep: number;
}

const ROLE_BENCHMARKS: Record<string, readonly RoleBenchmarkRequirement[]> = {
  'Staff Distributed Systems Engineer': [
    { skillName: 'System Design', requiredLevel: 5, weight: 0.25, hoursPerLevelStep: 22 },
    { skillName: 'Go', requiredLevel: 4, weight: 0.18, hoursPerLevelStep: 18 },
    { skillName: 'PostgreSQL', requiredLevel: 4, weight: 0.16, hoursPerLevelStep: 16 },
    { skillName: 'Kafka', requiredLevel: 4, weight: 0.15, hoursPerLevelStep: 18 },
    { skillName: 'Kubernetes', requiredLevel: 4, weight: 0.14, hoursPerLevelStep: 20 },
    { skillName: 'Technical Strategy', requiredLevel: 4, weight: 0.12, hoursPerLevelStep: 16 },
  ],
  'Senior AI Product Engineer': [
    { skillName: 'Python', requiredLevel: 4, weight: 0.22, hoursPerLevelStep: 14 },
    { skillName: 'TypeScript', requiredLevel: 4, weight: 0.20, hoursPerLevelStep: 14 },
    { skillName: 'React', requiredLevel: 4, weight: 0.16, hoursPerLevelStep: 14 },
    { skillName: 'LLM Evaluation', requiredLevel: 4, weight: 0.20, hoursPerLevelStep: 16 },
    { skillName: 'FastAPI', requiredLevel: 4, weight: 0.12, hoursPerLevelStep: 10 },
    { skillName: 'PostgreSQL', requiredLevel: 3, weight: 0.10, hoursPerLevelStep: 16 },
  ],
  'Senior Full-Stack Engineer': [
    { skillName: 'TypeScript', requiredLevel: 4, weight: 0.24, hoursPerLevelStep: 14 },
    { skillName: 'React', requiredLevel: 4, weight: 0.22, hoursPerLevelStep: 14 },
    { skillName: 'Node.js', requiredLevel: 4, weight: 0.20, hoursPerLevelStep: 12 },
    { skillName: 'PostgreSQL', requiredLevel: 4, weight: 0.18, hoursPerLevelStep: 16 },
    { skillName: 'AWS', requiredLevel: 3, weight: 0.16, hoursPerLevelStep: 20 },
  ],
  'Platform SRE Lead': [
    { skillName: 'Kubernetes', requiredLevel: 5, weight: 0.26, hoursPerLevelStep: 20 },
    { skillName: 'Terraform', requiredLevel: 4, weight: 0.20, hoursPerLevelStep: 14 },
    { skillName: 'AWS', requiredLevel: 4, weight: 0.20, hoursPerLevelStep: 20 },
    { skillName: 'Go', requiredLevel: 4, weight: 0.16, hoursPerLevelStep: 18 },
    { skillName: 'Observability', requiredLevel: 4, weight: 0.18, hoursPerLevelStep: 12 },
  ],
};

export interface RoleGapBreakdownItem {
  skillName: string;
  requiredLevel: number;
  currentLevel: number;
  effectiveLevel: number;
  retentionPct: number;
  gapLevels: number;
  estimatedHoursToClose: number;
  roiPriorityScore: number;
  status: 'exceeds' | 'ready' | 'rusty' | 'gap';
}

export interface RoleReadinessAnalysis {
  roleName: string;
  readinessPct: number;
  totalEstimatedHoursToClose: number;
  breakdown: RoleGapBreakdownItem[];
  topRecommendations: string[];
}

export interface SpacedRepetitionPrompt {
  skillId: string;
  skillName: string;
  category: SkillCategory;
  retentionPct: number;
  daysSincePractice: number;
  urgencyScore: number;
  recommendedDrillMinutes: number;
  suggestedMode: 'kata_drill' | 'system_design' | 'deep_build' | 'debugging';
}

export interface CategoryMasteryRollup {
  category: SkillCategory;
  skillCount: number;
  avgLevel: number;
  avgRetentionPct: number;
  avgMarketDemand: number;
  evidencePoints: number;
}

export function computeSkillRetentionPct(
  lastPracticedAtIso: string,
  halfLifeDays: number,
  evidenceCount: number,
  nowMs = Date.now()
): number {
  const days = Math.max(0, (nowMs - new Date(lastPracticedAtIso).getTime()) / 86_400_000);
  const adjustedHalfLife = halfLifeDays * (1 + Math.min(0.65, evidenceCount * 0.12));
  const decay = Math.pow(0.5, days / Math.max(7, adjustedHalfLife));
  return Number((Math.max(0.15, Math.min(1, decay)) * 100).toFixed(1));
}

export function computeEffectiveProficiency(currentLevel: number, retentionPct: number): number {
  const factor = 0.55 + 0.45 * (retentionPct / 100);
  return Number((currentLevel * factor).toFixed(2));
}

export function analyzeRoleSkillReadiness(
  roleName: string,
  skills: readonly SkillInventoryRow[],
  evidenceBySkill: ReadonlyMap<string, readonly SkillEvidenceRow[]>,
  nowMs = Date.now()
): RoleReadinessAnalysis {
  const requirements =
    ROLE_BENCHMARKS[roleName] ?? ROLE_BENCHMARKS['Staff Distributed Systems Engineer']!;
  const skillByLowerName = new Map<string, SkillInventoryRow>();
  for (const s of skills) {
    skillByLowerName.set(s.skill_name.trim().toLowerCase(), s);
  }

  const breakdown: RoleGapBreakdownItem[] = [];
  let weightedScore = 0;
  let totalHours = 0;

  for (const req of requirements) {
    const matched = skillByLowerName.get(req.skillName.toLowerCase());
    const evCount = matched ? (evidenceBySkill.get(matched.id)?.length ?? 0) : 0;
    const retentionPct = matched
      ? computeSkillRetentionPct(matched.last_practiced_at, matched.half_life_days, evCount, nowMs)
      : 0;
    const currentLevel = matched ? matched.current_level : 0;
    const effectiveLevel = matched
      ? computeEffectiveProficiency(currentLevel, retentionPct)
      : 0;
    const attainment = Math.min(1, effectiveLevel / req.requiredLevel);
    weightedScore += attainment * req.weight * 100;

    const gapLevels = Number(Math.max(0, req.requiredLevel - effectiveLevel).toFixed(2));
    const estimatedHours = Math.round(gapLevels * req.hoursPerLevelStep);
    totalHours += estimatedHours;

    let status: RoleGapBreakdownItem['status'] = 'gap';
    if (effectiveLevel >= req.requiredLevel + 0.4) status = 'exceeds';
    else if (effectiveLevel >= req.requiredLevel - 0.15) status = 'ready';
    else if (currentLevel >= req.requiredLevel && retentionPct < 75) status = 'rusty';

    const roiPriorityScore = Number(
      ((req.weight * 100 * Math.max(0.2, gapLevels)) / Math.max(4, estimatedHours || 8) * 10).toFixed(1)
    );

    breakdown.push({
      skillName: req.skillName,
      requiredLevel: req.requiredLevel,
      currentLevel,
      effectiveLevel,
      retentionPct,
      gapLevels,
      estimatedHoursToClose: estimatedHours,
      roiPriorityScore,
      status,
    });
  }

  breakdown.sort((a, b) => b.roiPriorityScore - a.roiPriorityScore);

  const topRecommendations = breakdown
    .filter((b) => b.status === 'rusty' || b.status === 'gap')
    .slice(0, 3)
    .map((b) =>
      b.status === 'rusty'
        ? `Refresh ${b.skillName} (retention dropped to ${b.retentionPct}%) via 45-min refresher drill`
        : `Upskill ${b.skillName} (${b.effectiveLevel} -> ${b.requiredLevel}, ~${b.estimatedHoursToClose}h) for highest role-fit ROI`
    );

  return {
    roleName,
    readinessPct: Number(weightedScore.toFixed(1)),
    totalEstimatedHoursToClose: totalHours,
    breakdown,
    topRecommendations,
  };
}

export function buildSpacedRepetitionQueue(
  skills: readonly SkillInventoryRow[],
  evidenceBySkill: ReadonlyMap<string, readonly SkillEvidenceRow[]>,
  nowMs = Date.now()
): SpacedRepetitionPrompt[] {
  const prompts: SpacedRepetitionPrompt[] = [];

  for (const s of skills) {
    const evCount = evidenceBySkill.get(s.id)?.length ?? 0;
    const retention = computeSkillRetentionPct(
      s.last_practiced_at,
      s.half_life_days,
      evCount,
      nowMs
    );
    const days = Math.max(
      0,
      Math.floor((nowMs - new Date(s.last_practiced_at).getTime()) / 86_400_000)
    );

    const decayUrgency = (100 - retention) * 0.7;
    const demandBoost = s.market_demand_index * 0.22;
    const focusBoost = s.is_core_focus === 1 ? 10 : 0;
    const urgencyScore = Number(Math.min(100, decayUrgency + demandBoost + focusBoost).toFixed(1));

    const suggestedMode: SpacedRepetitionPrompt['suggestedMode'] =
      s.category === 'architecture'
        ? 'system_design'
        : s.category === 'language'
          ? 'kata_drill'
          : s.category === 'cloud'
            ? 'debugging'
            : 'deep_build';

    prompts.push({
      skillId: s.id,
      skillName: s.skill_name,
      category: s.category,
      retentionPct: retention,
      daysSincePractice: days,
      urgencyScore,
      recommendedDrillMinutes: retention < 65 ? 60 : 35,
      suggestedMode,
    });
  }

  prompts.sort((a, b) => b.urgencyScore - a.urgencyScore);
  return prompts;
}

export function aggregateCategoryMastery(
  skills: readonly SkillInventoryRow[],
  evidenceBySkill: ReadonlyMap<string, readonly SkillEvidenceRow[]>
): CategoryMasteryRollup[] {
  const byCat = new Map<SkillCategory, SkillInventoryRow[]>();
  for (const s of skills) {
    const arr = byCat.get(s.category) ?? [];
    arr.push(s);
    byCat.set(s.category, arr);
  }

  const rollups: CategoryMasteryRollup[] = [];
  for (const [category, rows] of byCat.entries()) {
    const n = rows.length;
    const avgLevel = Number((rows.reduce((sum, r) => sum + r.current_level, 0) / n).toFixed(2));
    const avgRetention = Number(
      (rows.reduce((sum, r) => sum + r.retention_pct, 0) / n).toFixed(1)
    );
    const avgDemand = Number(
      (rows.reduce((sum, r) => sum + r.market_demand_index, 0) / n).toFixed(1)
    );
    const evidencePoints = rows.reduce((sum, r) => {
      const evs = evidenceBySkill.get(r.id) ?? [];
      return sum + evs.reduce((es, e) => es + e.points_awarded, 0);
    }, 0);

    rollups.push({
      category,
      skillCount: n,
      avgLevel,
      avgRetentionPct: avgRetention,
      avgMarketDemand: avgDemand,
      evidencePoints,
    });
  }

  rollups.sort((a, b) => b.avgLevel - a.avgLevel);
  return rollups;
}

export interface DecayProjectionPoint {
  dayOffset: number;
  projectedRetentionPct: number;
  projectedEffectiveLevel: number;
}

export interface PracticeCadenceSummary {
  totalSessionsLast30d: number;
  totalMinutesLast30d: number;
  avgSessionMinutes: number;
  avgDifficulty: number;
  cadenceTier: 'elite' | 'consistent' | 'sporadic' | 'inactive';
}

export interface SkillSynergySuggestion {
  skillName: string;
  synergyScore: number;
  alignedExistingSkills: string[];
  reason: string;
}

const SYNERGY_PAIR_GRAPH: ReadonlyArray<readonly [string, string, number]> = [
  ['TypeScript', 'React', 0.92],
  ['TypeScript', 'Node.js', 0.89],
  ['PostgreSQL', 'Redis', 0.84],
  ['PostgreSQL', 'Kafka', 0.82],
  ['Go', 'Kubernetes', 0.88],
  ['Go', 'Kafka', 0.85],
  ['AWS', 'Terraform', 0.90],
  ['AWS', 'Kubernetes', 0.87],
  ['Python', 'PyTorch', 0.91],
  ['Python', 'LLM Evaluation', 0.89],
  ['Python', 'FastAPI', 0.86],
  ['System Design', 'Observability', 0.85],
];

export function projectRetentionTimeline(
  currentLevel: number,
  halfLifeDays: number,
  evidenceCount: number,
  horizonsDays: readonly number[] = [0, 7, 14, 30, 45, 60, 90]
): DecayProjectionPoint[] {
  const adjustedHalfLife = halfLifeDays * (1 + Math.min(0.65, evidenceCount * 0.12));
  return horizonsDays.map((dayOffset) => {
    const decay = Math.pow(0.5, dayOffset / Math.max(7, adjustedHalfLife));
    const projectedRetentionPct = Number((Math.max(0.15, Math.min(1, decay)) * 100).toFixed(1));
    const projectedEffectiveLevel = computeEffectiveProficiency(
      currentLevel,
      projectedRetentionPct
    );
    return {
      dayOffset,
      projectedRetentionPct,
      projectedEffectiveLevel,
    };
  });
}

export function analyzePracticeCadence(
  sessions: readonly { duration_minutes: number; difficulty: number; practiced_at: string }[],
  nowMs = Date.now()
): PracticeCadenceSummary {
  const cutoffMs = nowMs - 30 * 86_400_000;
  const recent = sessions.filter((s) => new Date(s.practiced_at).getTime() >= cutoffMs);
  if (recent.length === 0) {
    return {
      totalSessionsLast30d: 0,
      totalMinutesLast30d: 0,
      avgSessionMinutes: 0,
      avgDifficulty: 0,
      cadenceTier: 'inactive',
    };
  }
  const totalMinutes = recent.reduce((s, r) => s + r.duration_minutes, 0);
  const avgDiff = Number(
    (recent.reduce((s, r) => s + r.difficulty, 0) / recent.length).toFixed(2)
  );
  let cadenceTier: PracticeCadenceSummary['cadenceTier'] = 'sporadic';
  if (recent.length >= 12 && totalMinutes >= 600) cadenceTier = 'elite';
  else if (recent.length >= 5 && totalMinutes >= 220) cadenceTier = 'consistent';

  return {
    totalSessionsLast30d: recent.length,
    totalMinutesLast30d: totalMinutes,
    avgSessionMinutes: Math.round(totalMinutes / recent.length),
    avgDifficulty: avgDiff,
    cadenceTier,
  };
}

export function recommendAdjacentSkillSynergies(
  skills: readonly SkillInventoryRow[]
): SkillSynergySuggestion[] {
  const knownLower = new Map<string, SkillInventoryRow>();
  for (const s of skills) {
    knownLower.set(s.skill_name.trim().toLowerCase(), s);
  }

  const candidateMap = new Map<string, { score: number; aligned: string[] }>();
  for (const [a, b, weight] of SYNERGY_PAIR_GRAPH) {
    const hasA = knownLower.has(a.toLowerCase());
    const hasB = knownLower.has(b.toLowerCase());
    if (hasA && !hasB) {
      const entry = candidateMap.get(b) ?? { score: 0, aligned: [] };
      entry.score += weight * 100;
      entry.aligned.push(a);
      candidateMap.set(b, entry);
    } else if (hasB && !hasA) {
      const entry = candidateMap.get(a) ?? { score: 0, aligned: [] };
      entry.score += weight * 100;
      entry.aligned.push(b);
      candidateMap.set(a, entry);
    }
  }

  return [...candidateMap.entries()]
    .map(([skillName, info]) => ({
      skillName,
      synergyScore: Number(Math.min(100, info.score).toFixed(1)),
      alignedExistingSkills: info.aligned,
      reason: `High co-occurrence in job specs alongside ${info.aligned.join(', ')}`,
    }))
    .sort((a, b) => b.synergyScore - a.synergyScore);
}
