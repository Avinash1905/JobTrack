import {
  addDays,
  ConflictError,
  generateSortableId,
  isExpired,
  NotFoundError,
  nowIso,
  QuotaExceededError,
  type BillingInterval,
  type SubscriptionTier,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  CouponRepository,
  InvoiceRepository,
  SubscriptionPlanRepository,
  SubscriptionRepository,
} from './billing.repository.js';
import type {
  CouponRecord,
  InvoiceRecord,
  PlanQuotas,
  SubscriptionPlanRecord,
  SubscriptionRecord,
} from './billing.types.js';

const DEFAULT_PLANS: Array<Omit<SubscriptionPlanRecord, 'createdAt'>> = [
  {
    id: 'pln_free',
    tier: 'free',
    name: 'Starter Free',
    monthlyPriceCents: 0,
    annualPriceCents: 0,
    currency: 'USD',
    quotas: { maxResumes: 2, maxApplications: 50, maxSavedSearches: 3, aiMatchesPerMonth: 15, webhooksEnabled: false },
    features: ['Application Kanban', 'Basic Resume Builder', 'Job Search'],
    isActive: true,
  },
  {
    id: 'pln_pro',
    tier: 'pro',
    name: 'JobTrack Pro',
    monthlyPriceCents: 1900,
    annualPriceCents: 18000,
    currency: 'USD',
    quotas: { maxResumes: 25, maxApplications: 1000, maxSavedSearches: 30, aiMatchesPerMonth: 300, webhooksEnabled: true },
    features: ['Unlimited ATS Scans', 'Version Diffing', 'PDF & JSON Exports', 'Webhooks'],
    isActive: true,
  },
  {
    id: 'pln_career_plus',
    tier: 'career_plus',
    name: 'Career Plus',
    monthlyPriceCents: 3900,
    annualPriceCents: 36000,
    currency: 'USD',
    quotas: { maxResumes: 100, maxApplications: 5000, maxSavedSearches: 100, aiMatchesPerMonth: 1500, webhooksEnabled: true },
    features: ['Mock Interview Rubrics', 'Offer COLA Modeler', 'Priority Alerts'],
    isActive: true,
  },
  {
    id: 'pln_recruiter_team',
    tier: 'recruiter_team',
    name: 'Recruiter Team',
    monthlyPriceCents: 9900,
    annualPriceCents: 99000,
    currency: 'USD',
    quotas: { maxResumes: 500, maxApplications: 20000, maxSavedSearches: 200, aiMatchesPerMonth: 5000, webhooksEnabled: true },
    features: ['Multi-seat Hiring Pipeline', 'Candidate Shortlisting', 'API Keys & Webhooks'],
    isActive: true,
  },
  {
    id: 'pln_placement_campus',
    tier: 'placement_campus',
    name: 'Placement Cell Campus',
    monthlyPriceCents: 29900,
    annualPriceCents: 299000,
    currency: 'USD',
    quotas: { maxResumes: 10000, maxApplications: 100000, maxSavedSearches: 1000, aiMatchesPerMonth: 25000, webhooksEnabled: true },
    features: ['Campus Cohorts & Drives', 'CGPA Eligibility Engine', 'Cohort Analytics'],
    isActive: true,
  },
];

export class BillingService {
  private readonly db: DatabaseConnection;
  private readonly plans: SubscriptionPlanRepository;
  private readonly subscriptions: SubscriptionRepository;
  private readonly invoices: InvoiceRepository;
  private readonly coupons: CouponRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: { db: DatabaseConnection; rbac: RbacService; audit: AuditLogService }) {
    this.db = deps.db;
    this.plans = new SubscriptionPlanRepository(deps.db);
    this.subscriptions = new SubscriptionRepository(deps.db);
    this.invoices = new InvoiceRepository(deps.db);
    this.coupons = new CouponRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  seedPlans(): void {
    const now = nowIso();
    for (const p of DEFAULT_PLANS) {
      this.plans.upsert({ ...p, createdAt: now });
    }
  }

  listPlans(): SubscriptionPlanRecord[] {
    this.seedPlans();
    return this.plans.list({ page: 1, pageSize: 20 }).items;
  }

  createCoupon(
    principal: AuthPrincipal,
    input: {
      code: string;
      discountType: 'percent' | 'fixed_cents';
      discountValue: number;
      maxRedemptions?: number;
      expiresAt?: string;
    }
  ): CouponRecord {
    this.rbac.assertAnyRole(principal, ['admin']);
    return this.coupons.create({
      code: input.code.toUpperCase(),
      discountType: input.discountType,
      discountValue: input.discountValue,
      maxRedemptions: input.maxRedemptions ?? null,
      redemptionCount: 0,
      expiresAt: input.expiresAt ?? null,
      isActive: true,
      createdAt: nowIso(),
    });
  }

  subscribe(
    principal: AuthPrincipal,
    input: {
      planTier: SubscriptionTier;
      billingInterval: BillingInterval;
      seats: number;
      couponCode?: string;
    }
  ): { subscription: SubscriptionRecord; invoice: InvoiceRecord } {
    this.rbac.assertPermission(principal, 'billing:manage');
    this.seedPlans();

    const plan = this.plans.findByTier(input.planTier);
    if (!plan) throw new NotFoundError('SubscriptionPlan', input.planTier);

    const unitPriceCents =
      input.billingInterval === 'annual' ? plan.annualPriceCents : plan.monthlyPriceCents;
    const subtotalCents = unitPriceCents * input.seats;
    let discountCents = 0;

    if (input.couponCode) {
      const coupon = this.coupons.findByCode(input.couponCode);
      if (!coupon || !coupon.isActive) {
        throw new NotFoundError('Coupon', input.couponCode);
      }
      if (coupon.expiresAt && isExpired(coupon.expiresAt)) {
        throw new ConflictError('Coupon code has expired');
      }
      if (coupon.maxRedemptions !== null && coupon.redemptionCount >= coupon.maxRedemptions) {
        throw new ConflictError('Coupon redemption limit reached');
      }
      discountCents =
        coupon.discountType === 'percent'
          ? Math.round((subtotalCents * Math.min(100, coupon.discountValue)) / 100)
          : Math.min(subtotalCents, coupon.discountValue);
      this.coupons.incrementRedemption(coupon.code);
    }

    const totalCents = Math.max(0, subtotalCents - discountCents);
    const now = nowIso();
    const periodEnd = addDays(now, input.billingInterval === 'annual' ? 365 : 30);

    const subscription: SubscriptionRecord = {
      id: generateSortableId('sub'),
      userId: principal.userId,
      organizationId: principal.organizationId ?? null,
      planTier: input.planTier,
      billingInterval: input.billingInterval,
      status: 'active',
      seats: input.seats,
      couponCode: input.couponCode ? input.couponCode.toUpperCase() : null,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
      createdAt: now,
      updatedAt: now,
    };

    const invId = generateSortableId('inv');
    const invoice: InvoiceRecord = {
      id: invId,
      subscriptionId: subscription.id,
      userId: principal.userId,
      invoiceNumber: `INV-${now.slice(0, 7).replace('-', '')}-${invId.slice(-6)}`,
      subtotalCents,
      discountCents,
      taxCents: 0,
      totalCents,
      currency: plan.currency,
      status: 'paid',
      lineItems: [
        {
          description: `${plan.name} (${input.billingInterval} x ${input.seats} seat${input.seats > 1 ? 's' : ''})`,
          amountCents: subtotalCents,
        },
      ],
      issuedAt: now,
      paidAt: now,
    };

    this.db.withTransaction((tx) => {
      tx.run(
        `UPDATE subscriptions SET status = 'canceled', updated_at = ? WHERE user_id = ? AND status IN ('active', 'trialing');`,
        [now, principal.userId]
      );
      this.subscriptions.create(subscription);
      this.invoices.create(invoice);
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'subscription_changed',
      entityType: 'subscription',
      entityId: subscription.id,
      after: { planTier: input.planTier, totalCents },
    });

    return { subscription, invoice };
  }

  getActivePlanAndQuotas(userId: string): {
    subscription: SubscriptionRecord | null;
    plan: SubscriptionPlanRecord;
  } {
    this.seedPlans();
    const sub = this.subscriptions.findActiveByUser(userId);
    const tier: SubscriptionTier = sub?.planTier ?? 'free';
    const plan = this.plans.findByTier(tier) ?? this.plans.findByTier('free')!;
    return { subscription: sub, plan };
  }

  consumeMeteredQuota(userId: string, metricKey: keyof PlanQuotas, amount = 1): { used: number; limit: number } {
    const { plan } = this.getActivePlanAndQuotas(userId);
    const rawLimit = plan.quotas[metricKey];
    const limit = typeof rawLimit === 'number' ? rawLimit : rawLimit ? 1 : 0;
    const periodKey = nowIso().slice(0, 7);

    const existing = this.db.get<{ id: string; used_count: number }>(
      'SELECT id, used_count FROM usage_meters WHERE user_id = ? AND metric_key = ? AND period_key = ? LIMIT 1;',
      [userId, metricKey, periodKey]
    );

    const currentUsed = existing ? existing.used_count : 0;
    if (currentUsed + amount > limit) {
      throw new QuotaExceededError(metricKey, limit);
    }

    const nextUsed = currentUsed + amount;
    const now = nowIso();
    if (existing) {
      this.db.run('UPDATE usage_meters SET used_count = ?, updated_at = ? WHERE id = ?;', [
        nextUsed,
        now,
        existing.id,
      ]);
    } else {
      this.db.run(
        'INSERT INTO usage_meters (id, user_id, metric_key, period_key, used_count, updated_at) VALUES (?, ?, ?, ?, ?, ?);',
        [generateSortableId('evt'), userId, metricKey, periodKey, nextUsed, now]
      );
    }

    return { used: nextUsed, limit };
  }

  listInvoices(principal: AuthPrincipal): InvoiceRecord[] {
    return this.invoices.listByUser(principal.userId);
  }
}
