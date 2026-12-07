import { z } from 'zod';

export const CreateCompanyInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  industry: z.string().trim().min(2).max(100).default('Technology'),
  sizeBand: z.enum(['startup', 'small', 'mid', 'enterprise']).default('mid'),
  headquarters: z.string().max(160).optional(),
  websiteUrl: z.string().url().optional(),
  careersUrl: z.string().url().optional(),
  techStack: z.array(z.string().trim().min(1)).default([]),
  cultureNotes: z.string().max(5000).default(''),
  isWatchlisted: z.boolean().default(false),
  priorityTier: z.enum(['tier_1', 'tier_2', 'tier_3']).default('tier_2'),
});

export const CompanyReviewInputSchema = z.object({
  cultureRating: z.coerce.number().int().min(1).max(5),
  compensationRating: z.coerce.number().int().min(1).max(5),
  workLifeRating: z.coerce.number().int().min(1).max(5),
  growthRating: z.coerce.number().int().min(1).max(5),
  pros: z.string().max(2000).default(''),
  cons: z.string().max(2000).default(''),
  interviewDifficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export const RecruiterContactInputSchema = z.object({
  companyId: z.string().optional(),
  companyName: z.string().trim().min(1).max(160),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().email().optional(),
  phone: z.string().max(40).optional(),
  linkedinUrl: z.string().url().optional(),
  title: z.string().max(120).optional(),
  relationshipStrength: z.enum(['cold', 'warm', 'strong']).default('warm'),
  nextFollowUpAt: z.string().optional(),
  notes: z.string().max(4000).default(''),
});

export const OutreachLogInputSchema = z.object({
  channel: z.enum(['email', 'linkedin', 'phone', 'referral', 'campus_event']),
  subject: z.string().trim().min(2).max(200),
  messageBody: z.string().trim().min(5).max(8000),
});

export const RecruiterCandidateReviewInputSchema = z.object({
  jobId: z.string().min(4),
  candidateUserId: z.string().min(4),
  stage: z.enum([
    'new',
    'shortlisted',
    'technical_review',
    'interview_invited',
    'offer_extended',
    'rejected',
  ]),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  feedback: z.string().max(4000).default(''),
});

export interface CompanyRecord {
  id: string;
  userId: string | null;
  name: string;
  slug: string;
  industry: string;
  sizeBand: 'startup' | 'small' | 'mid' | 'enterprise';
  headquarters: string | null;
  websiteUrl: string | null;
  careersUrl: string | null;
  techStack: string[];
  cultureNotes: string;
  isWatchlisted: boolean;
  priorityTier: 'tier_1' | 'tier_2' | 'tier_3';
  createdAt: string;
  updatedAt: string;
}

export interface CompanyReviewRecord {
  id: string;
  companyId: string;
  userId: string;
  cultureRating: number;
  compensationRating: number;
  workLifeRating: number;
  growthRating: number;
  pros: string;
  cons: string;
  interviewDifficulty: 'easy' | 'medium' | 'hard';
  createdAt: string;
}

export interface RecruiterContactRecord {
  id: string;
  userId: string;
  companyId: string | null;
  companyName: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  title: string | null;
  relationshipStrength: 'cold' | 'warm' | 'strong';
  nextFollowUpAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OutreachLogRecord {
  id: string;
  userId: string;
  recruiterId: string;
  channel: 'email' | 'linkedin' | 'phone' | 'referral' | 'campus_event';
  subject: string;
  messageBody: string;
  responseReceived: boolean;
  sentAt: string;
  repliedAt: string | null;
}

export interface RecruiterCandidateReviewRecord {
  id: string;
  jobId: string;
  candidateUserId: string;
  reviewerUserId: string;
  stage: 'new' | 'shortlisted' | 'technical_review' | 'interview_invited' | 'offer_extended' | 'rejected';
  rating: number | null;
  feedback: string;
  createdAt: string;
  updatedAt: string;
}
