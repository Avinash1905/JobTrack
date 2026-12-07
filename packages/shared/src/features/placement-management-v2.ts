import { z } from 'zod';

export const PLACEMENT_TIERS = ['standard', 'dream', 'super_dream', 'internship_ppo'] as const;
export type PlacementTier = (typeof PLACEMENT_TIERS)[number];

export const PLACEMENT_ROUND_TYPES = [
  'aptitude_test',
  'coding_oa',
  'group_discussion',
  'technical_interview',
  'system_design',
  'hr_managerial',
] as const;
export type PlacementRoundType = (typeof PLACEMENT_ROUND_TYPES)[number];

export const ENGINEERING_BRANCH_CATALOG = [
  { code: 'CSE', name: 'Computer Science & Engineering', typicalIntake: 180 },
  { code: 'IT', name: 'Information Technology', typicalIntake: 120 },
  { code: 'AIML', name: 'Artificial Intelligence & Machine Learning', typicalIntake: 90 },
  { code: 'ECE', name: 'Electronics & Communication Engineering', typicalIntake: 120 },
  { code: 'EEE', name: 'Electrical & Electronics Engineering', typicalIntake: 60 },
  { code: 'MECH', name: 'Mechanical Engineering', typicalIntake: 90 },
  { code: 'CIVIL', name: 'Civil Engineering', typicalIntake: 60 },
  { code: 'DATA', name: 'Data Science & Computing', typicalIntake: 60 },
] as const;

export interface EligibilityRuleInput {
  minCgpa: number;
  maxActiveBacklogs: number;
  allowedBranches: readonly string[];
  minTenthPct: number;
  minTwelfthPct: number;
  allowAlreadyPlacedUpgrade: boolean;
  campaignCtc: number;
  maxOffersPerStudent: number;
  upgradeMinMultiplier: number;
}

export interface StudentAcademicProfile {
  studentUserId: string;
  studentName: string;
  rollNumber: string;
  branch: string;
  cgpa: number;
  activeBacklogs: number;
  tenthPct: number;
  twelfthPct: number;
  priorOffersCount: number;
  priorHighestCtc: number;
}

export interface EligibilityEvaluationResult {
  eligible: boolean;
  reasons: string[];
  upgradeEligible: boolean;
  tierReadinessScore: number;
}

export function evaluateStudentEligibility(
  student: StudentAcademicProfile,
  rule: EligibilityRuleInput
): EligibilityEvaluationResult {
  const reasons: string[] = [];

  if (student.cgpa < rule.minCgpa) {
    reasons.push(`CGPA ${student.cgpa.toFixed(2)} is below minimum cutoff ${rule.minCgpa.toFixed(2)}`);
  }
  if (student.activeBacklogs > rule.maxActiveBacklogs) {
    reasons.push(`Active backlogs (${student.activeBacklogs}) exceed limit (${rule.maxActiveBacklogs})`);
  }
  if (
    rule.allowedBranches.length > 0 &&
    !rule.allowedBranches.some((b) => b.toUpperCase() === student.branch.toUpperCase())
  ) {
    reasons.push(`Branch "${student.branch}" is outside allowed list (${rule.allowedBranches.join(', ')})`);
  }
  if (student.tenthPct < rule.minTenthPct) {
    reasons.push(`10th percentage (${student.tenthPct}%) below ${rule.minTenthPct}%`);
  }
  if (student.twelfthPct < rule.minTwelfthPct) {
    reasons.push(`12th percentage (${student.twelfthPct}%) below ${rule.minTwelfthPct}%`);
  }

  let upgradeEligible = true;
  if (student.priorOffersCount >= rule.maxOffersPerStudent) {
    reasons.push(`Maximum cycle offer cap (${rule.maxOffersPerStudent}) already reached`);
    upgradeEligible = false;
  } else if (student.priorOffersCount > 0) {
    if (!rule.allowAlreadyPlacedUpgrade) {
      reasons.push('Campaign restricted to unplaced students only');
      upgradeEligible = false;
    } else if (rule.campaignCtc < student.priorHighestCtc * rule.upgradeMinMultiplier) {
      reasons.push(
        `Upgrade requires >=${rule.upgradeMinMultiplier}x prior CTC (${Math.round(
          student.priorHighestCtc * rule.upgradeMinMultiplier
        )})`
      );
      upgradeEligible = false;
    }
  }

  const cgpaMargin = Math.max(0, Math.min(2.5, student.cgpa - rule.minCgpa));
  const tierReadinessScore = Math.max(
    0,
    Math.min(100, Math.round(60 + cgpaMargin * 14 - student.activeBacklogs * 15))
  );

  return {
    eligible: reasons.length === 0,
    reasons,
    upgradeEligible,
    tierReadinessScore,
  };
}

export function classifyCtcTier(
  ctcAnnual: number,
  dreamThreshold: number,
  superDreamThreshold: number,
  isInternshipPpo = false
): PlacementTier {
  if (isInternshipPpo) return 'internship_ppo';
  if (ctcAnnual >= superDreamThreshold) return 'super_dream';
  if (ctcAnnual >= dreamThreshold) return 'dream';
  return 'standard';
}

export function computePackageDistributionMetrics(packages: readonly number[]): {
  count: number;
  min: number;
  median: number;
  mean: number;
  p90: number;
  max: number;
  giniCoefficient: number;
} {
  if (packages.length === 0) {
    return { count: 0, min: 0, median: 0, mean: 0, p90: 0, max: 0, giniCoefficient: 0 };
  }
  const sorted = [...packages].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const mid = Math.floor(n / 2);
  const median =
    n % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  const p90Idx = Math.min(n - 1, Math.floor(0.9 * (n - 1)));

  let absDiffSum = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      absDiffSum += Math.abs((sorted[i] ?? 0) - (sorted[j] ?? 0));
    }
  }
  const gini = mean > 0 ? Number((absDiffSum / (2 * n * n * mean)).toFixed(4)) : 0;

  return {
    count: n,
    min: sorted[0] ?? 0,
    median: Math.round(median),
    mean: Math.round(mean),
    p90: sorted[p90Idx] ?? 0,
    max: sorted[n - 1] ?? 0,
    giniCoefficient: gini,
  };
}

export const createCycleSchema = z.object({
  name: z.string().trim().min(3).max(120),
  academicYear: z.string().trim().min(4).max(30),
  campusName: z.string().trim().min(2).max(120),
  targetPlacementPct: z.number().min(0).max(100).default(88),
  dreamTierThreshold: z.number().min(0).default(1200000),
  superDreamThreshold: z.number().min(0).default(2200000),
  maxOffersPerStudent: z.number().int().min(1).max(5).default(2),
});

export const createCampaignSchema = z.object({
  cycleId: z.string().min(3).max(80),
  companyName: z.string().trim().min(2).max(120),
  roleTitle: z.string().trim().min(2).max(120),
  ctcAnnual: z.number().min(0),
  baseSalaryAnnual: z.number().min(0).default(0),
  joiningBonus: z.number().min(0).default(0),
  equityAnnual: z.number().min(0).default(0),
  currency: z.string().trim().min(3).max(8).default('INR'),
  minCgpa: z.number().min(0).max(10).default(6.5),
  maxActiveBacklogs: z.number().int().min(0).max(20).default(0),
  allowedBranches: z.array(z.string().trim().min(1).max(20)).min(1).max(20),
  minTenthPct: z.number().min(0).max(100).default(60),
  minTwelfthPct: z.number().min(0).max(100).default(60),
  allowAlreadyPlacedUpgrade: z.boolean().default(true),
  intakeCapacity: z.number().int().min(1).max(500).default(15),
  driveDate: z.string().min(8).max(40),
  registrationDeadline: z.string().min(8).max(40),
  venue: z.string().trim().min(2).max(140).default('Placement Block / Hybrid'),
  isInternshipPpo: z.boolean().default(false),
});

export const registerStudentSchema = z.object({
  studentUserId: z.string().min(3).max(80).optional(),
  studentName: z.string().trim().min(2).max(120),
  rollNumber: z.string().trim().min(2).max(40),
  branch: z.string().trim().min(1).max(20),
  cgpa: z.number().min(0).max(10),
  activeBacklogs: z.number().int().min(0).max(20).default(0),
  tenthPct: z.number().min(0).max(100).default(75),
  twelfthPct: z.number().min(0).max(100).default(75),
  priorOffersCount: z.number().int().min(0).max(5).default(0),
  priorHighestCtc: z.number().min(0).default(0),
});

export const scheduleSlotsSchema = z.object({
  startIso: z.string().min(8).max(40),
  slotDurationMinutes: z.number().int().min(15).max(180).default(30),
  bufferMinutes: z.number().int().min(0).max(60).default(5),
});

export const issueOfferSchema = z.object({
  registrationId: z.string().min(3).max(80),
  offeredCtc: z.number().min(0),
  isPpo: z.boolean().default(false),
  decisionDeadline: z.string().min(8).max(40),
});

export interface PlacementComplianceRuleSpec {
  code: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'blocking';
  defaultEnabled: boolean;
}

export const PLACEMENT_COMPLIANCE_RULES: readonly PlacementComplianceRuleSpec[] = [
  {
    code: 'MAX_OFFERS_CAP',
    title: 'Maximum Offers Per Student',
    description: 'Prevents students who reached the cycle offer cap from registering in additional standard drives.',
    severity: 'blocking',
    defaultEnabled: true,
  },
  {
    code: 'DREAM_UPGRADE_MULTIPLIER',
    title: '1.3x Dream Tier Upgrade Gate',
    description: 'Allows placed students to sit for higher-tier campaigns only if offered CTC >= 1.3x prior package.',
    severity: 'blocking',
    defaultEnabled: true,
  },
  {
    code: 'PPO_COOLING_WINDOW',
    title: 'PPO Acceptance Cooling-Off Period',
    description: 'Requires explicit student acceptance/decline of pending PPO offers within 7 calendar days.',
    severity: 'warning',
    defaultEnabled: true,
  },
  {
    code: 'NO_SHOW_PENALTY',
    title: 'Shortlisted Interview No-Show Audit',
    description: 'Flags candidates who miss an assigned interview room slot without 24-hour coordinator notice.',
    severity: 'warning',
    defaultEnabled: true,
  },
  {
    code: 'BRANCH_PARITY_MONITOR',
    title: 'Cross-Department Opportunity Parity',
    description: 'Alerts placement coordinators when any eligible branch falls >20% below campus placement average.',
    severity: 'info',
    defaultEnabled: true,
  },
];

export interface OfferComplianceCheckResult {
  compliant: boolean;
  violations: string[];
  warnings: string[];
  effectiveOfferLimitRemaining: number;
}

export function evaluateOfferParityAndCompliance(params: {
  existingOffersCount: number;
  existingHighestCtc: number;
  proposedCtc: number;
  maxOffersPerStudent: number;
  upgradeMultiplier: number;
  isPpo: boolean;
  pendingResponseCount: number;
}): OfferComplianceCheckResult {
  const violations: string[] = [];
  const warnings: string[] = [];

  if (params.existingOffersCount >= params.maxOffersPerStudent) {
    violations.push(`Student already holds ${params.existingOffersCount}/${params.maxOffersPerStudent} permitted offers.`);
  }
  if (
    params.existingOffersCount > 0 &&
    !params.isPpo &&
    params.proposedCtc < params.existingHighestCtc * params.upgradeMultiplier
  ) {
    violations.push(
      `Proposed CTC (${params.proposedCtc}) fails ${params.upgradeMultiplier}x upgrade threshold (${Math.round(
        params.existingHighestCtc * params.upgradeMultiplier
      )}).`
    );
  }
  if (params.pendingResponseCount > 0) {
    warnings.push(`Student has ${params.pendingResponseCount} pending offer decision(s) awaiting response.`);
  }

  return {
    compliant: violations.length === 0,
    violations,
    warnings,
    effectiveOfferLimitRemaining: Math.max(0, params.maxOffersPerStudent - params.existingOffersCount),
  };
}

export interface DepartmentPlacementForecast {
  branch: string;
  currentPlacedCount: number;
  totalStudents: number;
  currentPlacementPct: number;
  projectedAdditionalPlacements: number;
  projectedFinalPct: number;
  status: 'exceeding' | 'on_track' | 'needs_drives';
}

export function computeDepartmentForecast(params: {
  branch: string;
  currentPlacedCount: number;
  totalStudents: number;
  activeShortlistedCount: number;
  historicalShortlistToOfferRate: number;
  targetPlacementPct: number;
}): DepartmentPlacementForecast {
  const safeTotal = Math.max(1, params.totalStudents);
  const currentPlacementPct = Number(((params.currentPlacedCount / safeTotal) * 100).toFixed(1));
  const projectedAdditional = Math.round(params.activeShortlistedCount * params.historicalShortlistToOfferRate);
  const cappedPlaced = Math.min(safeTotal, params.currentPlacedCount + projectedAdditional);
  const projectedFinalPct = Number(((cappedPlaced / safeTotal) * 100).toFixed(1));
  const status =
    projectedFinalPct >= params.targetPlacementPct + 3
      ? 'exceeding'
      : projectedFinalPct >= params.targetPlacementPct - 5
        ? 'on_track'
        : 'needs_drives';

  return {
    branch: params.branch,
    currentPlacedCount: params.currentPlacedCount,
    totalStudents: params.totalStudents,
    currentPlacementPct,
    projectedAdditionalPlacements: projectedAdditional,
    projectedFinalPct,
    status,
  };
}
