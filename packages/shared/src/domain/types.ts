import { z } from 'zod';

export const UserRoleSchema = z.enum([
  'job_seeker',
  'student',
  'recruiter',
  'placement_officer',
  'mentor',
  'admin',
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const AccountStatusSchema = z.enum([
  'pending_verification',
  'active',
  'suspended',
  'deactivated',
]);
export type AccountStatus = z.infer<typeof AccountStatusSchema>;

export const EmploymentTypeSchema = z.enum([
  'full_time',
  'part_time',
  'internship',
  'contract',
  'freelance',
  'apprenticeship',
]);
export type EmploymentType = z.infer<typeof EmploymentTypeSchema>;

export const WorkModeSchema = z.enum(['remote', 'hybrid', 'onsite']);
export type WorkMode = z.infer<typeof WorkModeSchema>;

export const ExperienceLevelSchema = z.enum([
  'intern',
  'entry',
  'associate',
  'mid',
  'senior',
  'staff',
  'principal',
  'executive',
]);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const ApplicationStatusSchema = z.enum([
  'saved',
  'preparing',
  'applied',
  'screening',
  'assessment',
  'interviewing',
  'final_round',
  'offer_received',
  'offer_accepted',
  'offer_declined',
  'rejected',
  'withdrawn',
  'archived',
]);
export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;

export const ApplicationPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type ApplicationPriority = z.infer<typeof ApplicationPrioritySchema>;

export const InterviewTypeSchema = z.enum([
  'recruiter_screen',
  'technical_phone',
  'coding_challenge',
  'system_design',
  'behavioral',
  'hiring_manager',
  'panel',
  'hr_final',
]);
export type InterviewType = z.infer<typeof InterviewTypeSchema>;

export const InterviewStatusSchema = z.enum([
  'scheduled',
  'confirmed',
  'rescheduled',
  'completed',
  'cancelled',
  'no_show',
]);
export type InterviewStatus = z.infer<typeof InterviewStatusSchema>;

export const InterviewOutcomeSchema = z.enum([
  'pending',
  'strong_yes',
  'yes',
  'mixed',
  'no',
  'strong_no',
]);
export type InterviewOutcome = z.infer<typeof InterviewOutcomeSchema>;

export const SkillProficiencySchema = z.enum([
  'beginner',
  'intermediate',
  'advanced',
  'expert',
]);
export type SkillProficiency = z.infer<typeof SkillProficiencySchema>;

export const SubscriptionTierSchema = z.enum([
  'free',
  'pro',
  'career_plus',
  'recruiter_team',
  'placement_campus',
]);
export type SubscriptionTier = z.infer<typeof SubscriptionTierSchema>;

export const BillingIntervalSchema = z.enum(['monthly', 'annual']);
export type BillingInterval = z.infer<typeof BillingIntervalSchema>;

export const NotificationChannelSchema = z.enum(['in_app', 'email', 'webhook']);
export type NotificationChannel = z.infer<typeof NotificationChannelSchema>;

export const CurrencyCodeSchema = z.enum(['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD']);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const AuditActionSchema = z.enum([
  'create',
  'update',
  'delete',
  'login',
  'logout',
  'login_failed',
  'mfa_enabled',
  'mfa_disabled',
  'password_changed',
  'role_assigned',
  'stage_changed',
  'export_generated',
  'import_executed',
  'webhook_dispatched',
  'subscription_changed',
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface MoneyAmount {
  amount: number;
  currency: CurrencyCode;
}

export interface SalaryRange {
  min: number;
  max: number;
  currency: CurrencyCode;
  period: 'annual' | 'monthly' | 'hourly';
}
