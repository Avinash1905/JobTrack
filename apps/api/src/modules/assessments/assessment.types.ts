import { z } from 'zod';

export const RubricCriterionSchema = z.object({
  key: z.string().min(1).max(60),
  label: z.string().min(2).max(120),
  weightPct: z.number().min(1).max(100),
  maxPoints: z.number().min(1).max(100),
});

export const CreateAssessmentTemplateSchema = z.object({
  title: z.string().min(3).max(160),
  assessmentType: z.enum(['coding_challenge', 'take_home', 'system_design', 'case_study', 'portfolio_review']),
  roleLevel: z.string().min(2).max(60),
  durationMinutes: z.number().int().min(15).max(1440).optional(),
  passingScorePct: z.number().min(10).max(100).optional(),
  rubricCriteria: z.array(RubricCriterionSchema).min(1).max(12),
  promptMarkdown: z.string().min(10).max(12000),
});

export const AssignAssessmentSchema = z.object({
  templateId: z.string().min(4),
  applicationId: z.string().optional(),
  candidateUserId: z.string().min(4),
  dueAt: z.string().optional(),
});

export const GradeAssessmentSchema = z.object({
  criterionScores: z.record(z.string(), z.number().min(0)),
});

export const HiringScorecardInputSchema = z.object({
  applicationId: z.string().min(4),
  interviewRound: z.string().min(2).max(100),
  recommendation: z.enum(['strong_hire', 'hire', 'lean_hire', 'lean_no', 'no_hire']),
  technicalScore: z.number().int().min(1).max(5),
  problemSolvingScore: z.number().int().min(1).max(5),
  communicationScore: z.number().int().min(1).max(5),
  ownershipScore: z.number().int().min(1).max(5),
  strengthsMarkdown: z.string().max(4000).optional(),
  concernsMarkdown: z.string().max(4000).optional(),
});

export interface RubricCriterion {
  key: string;
  label: string;
  weightPct: number;
  maxPoints: number;
}

export interface AssessmentTemplateRecord {
  id: string;
  createdByUserId: string;
  organizationId: string | null;
  title: string;
  assessmentType: 'coding_challenge' | 'take_home' | 'system_design' | 'case_study' | 'portfolio_review';
  roleLevel: string;
  durationMinutes: number;
  passingScorePct: number;
  rubricCriteria: RubricCriterion[];
  promptMarkdown: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateAssessmentRecord {
  id: string;
  templateId: string;
  applicationId: string | null;
  candidateUserId: string;
  assignedByUserId: string;
  status: 'assigned' | 'in_progress' | 'submitted' | 'graded' | 'expired';
  submissionUrl: string | null;
  submissionNotes: string | null;
  criterionScores: Record<string, number>;
  weightedScorePct: number | null;
  passed: boolean | null;
  dueAt: string | null;
  submittedAt: string | null;
  gradedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HiringScorecardRecord {
  id: string;
  applicationId: string;
  reviewerUserId: string;
  interviewRound: string;
  recommendation: 'strong_hire' | 'hire' | 'lean_hire' | 'lean_no' | 'no_hire';
  technicalScore: number;
  problemSolvingScore: number;
  communicationScore: number;
  ownershipScore: number;
  strengthsMarkdown: string;
  concernsMarkdown: string;
  submittedAt: string;
  updatedAt: string;
}

export interface CommitteeConsensusSummary {
  applicationId: string;
  totalReviews: number;
  averageTechnical: number;
  averageProblemSolving: number;
  averageCommunication: number;
  averageOwnership: number;
  overallAverage: number;
  consensusDecision: 'strong_hire' | 'hire' | 'lean_hire' | 'lean_no' | 'no_hire' | 'pending';
  hasHighVarianceDisagreement: boolean;
  maxRecommendationSpread: number;
}
