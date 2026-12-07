import { z } from 'zod';
import { CurrencyCodeSchema, type CurrencyCode } from '@jobtrack/shared';

export const CreateCohortSchema = z.object({
  name: z.string().trim().min(2).max(160),
  academicYear: z.string().trim().min(4).max(20),
  department: z.string().trim().min(2).max(100),
  coordinatorName: z.string().trim().min(2).max(120),
  targetPlacementRate: z.coerce.number().min(0).max(100).default(85),
});

export const EnrollStudentSchema = z.object({
  userId: z.string().min(4),
  rollNumber: z.string().trim().min(2).max(40),
  branch: z.string().trim().min(2).max(60),
  cgpa: z.coerce.number().min(0).max(10),
  activeBacklogs: z.coerce.number().int().min(0).default(0),
  graduationYear: z.coerce.number().int().min(2020).max(2035),
  mentorUserId: z.string().optional(),
});

export const CreatePlacementDriveSchema = z.object({
  cohortId: z.string().min(4),
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(2).max(160),
  packageAnnual: z.coerce.number().min(0),
  currency: CurrencyCodeSchema.default('INR'),
  minCgpa: z.coerce.number().min(0).max(10).default(6.0),
  maxBacklogs: z.coerce.number().int().min(0).default(0),
  allowedBranches: z.array(z.string().trim().min(1)).default([]),
  driveDate: z.string().min(4),
  registrationDeadline: z.string().min(4),
  location: z.string().max(160).default('Campus / Hybrid'),
});

export const RecordMockTestSchema = z.object({
  cohortId: z.string().min(4),
  studentUserId: z.string().min(4),
  testTitle: z.string().trim().min(2).max(160),
  category: z.enum(['aptitude', 'coding', 'cs_fundamentals', 'system_design']),
  score: z.coerce.number().min(0),
  maxScore: z.coerce.number().positive(),
});

export interface PlacementCohortRecord {
  id: string;
  organizationId: string | null;
  createdByUserId: string;
  name: string;
  academicYear: string;
  department: string;
  coordinatorName: string;
  targetPlacementRate: number;
  status: 'planning' | 'active' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export interface StudentAcademicRecord {
  id: string;
  cohortId: string;
  userId: string;
  rollNumber: string;
  branch: string;
  cgpa: number;
  activeBacklogs: number;
  graduationYear: number;
  readinessScore: number;
  placementStatus: 'unplaced' | 'shortlisted' | 'placed' | 'opted_out';
  placedCompany: string | null;
  placedPackageAnnual: number | null;
  mentorUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlacementDriveRecord {
  id: string;
  cohortId: string;
  companyName: string;
  roleTitle: string;
  packageAnnual: number;
  currency: CurrencyCode;
  minCgpa: number;
  maxBacklogs: number;
  allowedBranches: string[];
  driveDate: string;
  registrationDeadline: string;
  location: string;
  status: 'scheduled' | 'open' | 'ongoing' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface DriveRegistrationRecord {
  id: string;
  driveId: string;
  studentUserId: string;
  resumeId: string | null;
  eligibilityPassed: boolean;
  eligibilityReasons: string[];
  stage: 'registered' | 'aptitude_cleared' | 'gd_cleared' | 'interview_shortlisted' | 'selected' | 'rejected';
  slotTime: string | null;
  registeredAt: string;
  updatedAt: string;
}

export interface PlacementMockTestRecord {
  id: string;
  cohortId: string;
  studentUserId: string;
  testTitle: string;
  category: 'aptitude' | 'coding' | 'cs_fundamentals' | 'system_design';
  score: number;
  maxScore: number;
  percentile: number | null;
  takenAt: string;
}
