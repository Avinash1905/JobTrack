import { z } from 'zod';
import { CurrencyCodeSchema, type CurrencyCode } from '@jobtrack/shared';

export const UpsertProfileInputSchema = z.object({
  slug: z.string().trim().min(3).max(80).regex(/^[a-z0-9-]+$/).optional(),
  headline: z.string().trim().max(200).default(''),
  summary: z.string().trim().max(5000).default(''),
  location: z.string().trim().max(160).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  websiteUrl: z.string().url().nullable().optional(),
  githubUrl: z.string().url().nullable().optional(),
  linkedinUrl: z.string().url().nullable().optional(),
  portfolioTheme: z.enum(['modern', 'minimal', 'executive', 'academic']).default('modern'),
  isPublic: z.boolean().default(false),
  openToWork: z.boolean().default(true),
  targetRoles: z.array(z.string().trim().min(1)).default([]),
  preferredLocations: z.array(z.string().trim().min(1)).default([]),
  expectedSalaryMin: z.coerce.number().min(0).nullable().optional(),
  expectedSalaryCurrency: CurrencyCodeSchema.default('USD'),
});
export type UpsertProfileInput = z.infer<typeof UpsertProfileInputSchema>;

export const EducationInputSchema = z.object({
  institution: z.string().trim().min(2).max(160),
  degree: z.string().trim().min(2).max(120),
  fieldOfStudy: z.string().trim().min(2).max(120),
  startDate: z.string().min(4).max(32),
  endDate: z.string().max(32).nullable().optional(),
  gpa: z.string().max(24).nullable().optional(),
  highlights: z.array(z.string().trim().min(1)).default([]),
  sortOrder: z.coerce.number().int().default(0),
});

export const ExperienceInputSchema = z.object({
  company: z.string().trim().min(1).max(160),
  title: z.string().trim().min(2).max(160),
  location: z.string().max(160).nullable().optional(),
  employmentType: z.string().max(40).default('full_time'),
  startDate: z.string().min(4).max(32),
  endDate: z.string().max(32).nullable().optional(),
  isCurrent: z.boolean().default(false),
  summary: z.string().max(4000).default(''),
  achievements: z.array(z.string().trim().min(1)).default([]),
  skills: z.array(z.string().trim().min(1)).default([]),
  sortOrder: z.coerce.number().int().default(0),
});

export const ProjectInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  role: z.string().max(120).nullable().optional(),
  tagline: z.string().max(240).default(''),
  description: z.string().max(5000).default(''),
  repoUrl: z.string().url().nullable().optional(),
  liveUrl: z.string().url().nullable().optional(),
  techStack: z.array(z.string().trim().min(1)).default([]),
  highlights: z.array(z.string().trim().min(1)).default([]),
  featured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0),
});

export const CertificationInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  issuer: z.string().trim().min(2).max(160),
  issuedAt: z.string().min(4).max(32),
  expiresAt: z.string().max(32).nullable().optional(),
  credentialId: z.string().max(120).nullable().optional(),
  credentialUrl: z.string().url().nullable().optional(),
});

export interface CandidateProfileRecord {
  id: string;
  userId: string;
  slug: string;
  headline: string;
  summary: string;
  location: string | null;
  phone: string | null;
  websiteUrl: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioTheme: string;
  isPublic: boolean;
  openToWork: boolean;
  targetRoles: string[];
  preferredLocations: string[];
  expectedSalaryMin: number | null;
  expectedSalaryCurrency: CurrencyCode;
  completenessScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface EducationRecord {
  id: string;
  profileId: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string | null;
  gpa: string | null;
  highlights: string[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceRecord {
  id: string;
  profileId: string;
  company: string;
  title: string;
  location: string | null;
  employmentType: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  summary: string;
  achievements: string[];
  skills: string[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  profileId: string;
  name: string;
  role: string | null;
  tagline: string;
  description: string;
  repoUrl: string | null;
  liveUrl: string | null;
  techStack: string[];
  highlights: string[];
  featured: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CertificationRecord {
  id: string;
  profileId: string;
  name: string;
  issuer: string;
  issuedAt: string;
  expiresAt: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  createdAt: string;
}
