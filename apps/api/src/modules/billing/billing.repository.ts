import type { BillingInterval, CurrencyCode, SubscriptionTier } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  CouponRecord,
  InvoiceRecord,
  PlanQuotas,
  SubscriptionPlanRecord,
  SubscriptionRecord,
} from './billing.types.js';

interface PlanRow extends Record<string, SqlParam> {
  id: string;
  tier: string;
  name: string;
  monthly_price_cents: number;
  annual_price_cents: number;
  currency: string;
  quotas_json: string;
  features_json: string;
  is_active: number;
  created_at: string;
}

export class SubscriptionPlanRepository extends BaseRepository<SubscriptionPlanRecord, PlanRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'subscription_plans',
      entityName: 'SubscriptionPlan',
      defaultSortColumn: 'monthly_price_cents',
      columns: [
        'id',
        'tier',
        'name',
        'monthly_price_cents',
        'annual_price_cents',
        'currency',
        'quotas_json',
        'features_json',
        'is_active',
        'created_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        tier: r.tier as SubscriptionTier,
        name: r.name,
        monthlyPriceCents: r.monthly_price_cents,
        annualPriceCents: r.annual_price_cents,
        currency: r.currency as CurrencyCode,
        quotas: JSON.parse(r.quotas_json) as PlanQuotas,
        features: JSON.parse(r.features_json) as string[],
        isActive: Boolean(r.is_active),
        createdAt: r.created_at,
      }),
    });
  }

  upsert(plan: SubscriptionPlanRecord): void {
    this.db.run(
      `INSERT INTO subscription_plans (id, tier, name, monthly_price_cents, annual_price_cents, currency, quotas_json, features_json, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(tier) DO UPDATE SET
         name = excluded.name,
         monthly_price_cents = excluded.monthly_price_cents,
         annual_price_cents = excluded.annual_price_cents,
         quotas_json = excluded.quotas_json,
         features_json = excluded.features_json;`,
      [
        plan.id,
        plan.tier,
        plan.name,
        plan.monthlyPriceCents,
        plan.annualPriceCents,
        plan.currency,
        JSON.stringify(plan.quotas),
        JSON.stringify(plan.features),
        plan.isActive ? 1 : 0,
        plan.createdAt,
      ]
    );
  }

  findByTier(tier: SubscriptionTier): SubscriptionPlanRecord | null {
    const row = this.db.get<PlanRow>(
      `SELECT ${this.selectColumnsSql} FROM subscription_plans WHERE tier = ? LIMIT 1;`,
      [tier]
    );
    return row ? this.mapRow(row) : null;
  }
}

interface SubscriptionRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  organization_id: string | null;
  plan_tier: string;
  billing_interval: string;
  status: string;
  seats: number;
  coupon_code: string | null;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: number;
  created_at: string;
  updated_at: string;
}

export class SubscriptionRepository extends BaseRepository<SubscriptionRecord, SubscriptionRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'subscriptions',
      entityName: 'Subscription',
      columns: [
        'id',
        'user_id',
        'organization_id',
        'plan_tier',
        'billing_interval',
        'status',
        'seats',
        'coupon_code',
        'current_period_start',
        'current_period_end',
        'cancel_at_period_end',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        organizationId: r.organization_id,
        planTier: r.plan_tier as SubscriptionTier,
        billingInterval: r.billing_interval as BillingInterval,
        status: r.status as SubscriptionRecord['status'],
        seats: r.seats,
        couponCode: r.coupon_code,
        currentPeriodStart: r.current_period_start,
        currentPeriodEnd: r.current_period_end,
        cancelAtPeriodEnd: Boolean(r.cancel_at_period_end),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: SubscriptionRecord): SubscriptionRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      organization_id: rec.organizationId,
      plan_tier: rec.planTier,
      billing_interval: rec.billingInterval,
      status: rec.status,
      seats: rec.seats,
      coupon_code: rec.couponCode,
      current_period_start: rec.currentPeriodStart,
      current_period_end: rec.currentPeriodEnd,
      cancel_at_period_end: rec.cancelAtPeriodEnd ? 1 : 0,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  findActiveByUser(userId: string): SubscriptionRecord | null {
    const row = this.db.get<SubscriptionRow>(
      `SELECT ${this.selectColumnsSql} FROM subscriptions WHERE user_id = ? AND status IN ('active', 'trialing') ORDER BY created_at DESC LIMIT 1;`,
      [userId]
    );
    return row ? this.mapRow(row) : null;
  }
}

interface InvoiceRow extends Record<string, SqlParam> {
  id: string;
  subscription_id: string;
  user_id: string;
  invoice_number: string;
  subtotal_cents: number;
  discount_cents: number;
  tax_cents: number;
  total_cents: number;
  currency: string;
  status: string;
  line_items_json: string;
  issued_at: string;
  paid_at: string | null;
}

export class InvoiceRepository extends BaseRepository<InvoiceRecord, InvoiceRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'invoices',
      entityName: 'Invoice',
      defaultSortColumn: 'issued_at',
      columns: [
        'id',
        'subscription_id',
        'user_id',
        'invoice_number',
        'subtotal_cents',
        'discount_cents',
        'tax_cents',
        'total_cents',
        'currency',
        'status',
        'line_items_json',
        'issued_at',
        'paid_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        subscriptionId: r.subscription_id,
        userId: r.user_id,
        invoiceNumber: r.invoice_number,
        subtotalCents: r.subtotal_cents,
        discountCents: r.discount_cents,
        taxCents: r.tax_cents,
        totalCents: r.total_cents,
        currency: r.currency as CurrencyCode,
        status: r.status as InvoiceRecord['status'],
        lineItems: JSON.parse(r.line_items_json) as Array<{ description: string; amountCents: number }>,
        issuedAt: r.issued_at,
        paidAt: r.paid_at,
      }),
    });
  }

  create(rec: InvoiceRecord): InvoiceRecord {
    this.insertRow({
      id: rec.id,
      subscription_id: rec.subscriptionId,
      user_id: rec.userId,
      invoice_number: rec.invoiceNumber,
      subtotal_cents: rec.subtotalCents,
      discount_cents: rec.discountCents,
      tax_cents: rec.taxCents,
      total_cents: rec.totalCents,
      currency: rec.currency,
      status: rec.status,
      line_items_json: JSON.stringify(rec.lineItems),
      issued_at: rec.issuedAt,
      paid_at: rec.paidAt,
    });
    return rec;
  }

  listByUser(userId: string): InvoiceRecord[] {
    const rows = this.db.all<InvoiceRow>(
      `SELECT ${this.selectColumnsSql} FROM invoices WHERE user_id = ? ORDER BY issued_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

export class CouponRepository {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  create(c: CouponRecord): CouponRecord {
    this.db.run(
      `INSERT INTO billing_coupons (code, discount_type, discount_value, max_redemptions, redemption_count, expires_at, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        c.code.toUpperCase(),
        c.discountType,
        c.discountValue,
        c.maxRedemptions,
        c.redemptionCount,
        c.expiresAt,
        c.isActive ? 1 : 0,
        c.createdAt,
      ]
    );
    return c;
  }

  findByCode(code: string): CouponRecord | null {
    const r = this.db.get<{
      code: string;
      discount_type: string;
      discount_value: number;
      max_redemptions: number | null;
      redemption_count: number;
      expires_at: string | null;
      is_active: number;
      created_at: string;
    }>('SELECT * FROM billing_coupons WHERE code = ? LIMIT 1;', [code.toUpperCase()]);
    if (!r) return null;
    return {
      code: r.code,
      discountType: r.discount_type as CouponRecord['discountType'],
      discountValue: r.discount_value,
      maxRedemptions: r.max_redemptions,
      redemptionCount: r.redemption_count,
      expiresAt: r.expires_at,
      isActive: Boolean(r.is_active),
      createdAt: r.created_at,
    };
  }

  incrementRedemption(code: string): void {
    this.db.run(
      'UPDATE billing_coupons SET redemption_count = redemption_count + 1 WHERE code = ?;',
      [code.toUpperCase()]
    );
  }
}
