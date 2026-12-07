import { z } from 'zod';
import {
  BillingIntervalSchema,
  SubscriptionTierSchema,
  type BillingInterval,
  type CurrencyCode,
  type SubscriptionTier,
} from '@jobtrack/shared';

export const SubscribeInputSchema = z.object({
  planTier: SubscriptionTierSchema,
  billingInterval: BillingIntervalSchema.default('monthly'),
  seats: z.coerce.number().int().min(1).max(5000).default(1),
  couponCode: z.string().trim().max(40).optional(),
});

export const CreateCouponSchema = z.object({
  code: z.string().trim().min(3).max(40).transform((v) => v.toUpperCase()),
  discountType: z.enum(['percent', 'fixed_cents']),
  discountValue: z.coerce.number().int().min(1),
  maxRedemptions: z.coerce.number().int().min(1).optional(),
  expiresAt: z.string().optional(),
});

export interface PlanQuotas {
  maxResumes: number;
  maxApplications: number;
  maxSavedSearches: number;
  aiMatchesPerMonth: number;
  webhooksEnabled: boolean;
}

export interface SubscriptionPlanRecord {
  id: string;
  tier: SubscriptionTier;
  name: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  currency: CurrencyCode;
  quotas: PlanQuotas;
  features: string[];
  isActive: boolean;
  createdAt: string;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  organizationId: string | null;
  planTier: SubscriptionTier;
  billingInterval: BillingInterval;
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired';
  seats: number;
  couponCode: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceRecord {
  id: string;
  subscriptionId: string;
  userId: string;
  invoiceNumber: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  currency: CurrencyCode;
  status: 'draft' | 'open' | 'paid' | 'void' | 'uncollectible';
  lineItems: Array<{ description: string; amountCents: number }>;
  issuedAt: string;
  paidAt: string | null;
}

export interface CouponRecord {
  code: string;
  discountType: 'percent' | 'fixed_cents';
  discountValue: number;
  maxRedemptions: number | null;
  redemptionCount: number;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}
