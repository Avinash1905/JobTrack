import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import {
  NotificationPreferenceRepository,
  NotificationRepository,
  ReminderRuleRepository,
} from './notification.repository.js';
import {
  CouponRepository,
  InvoiceRepository,
  SubscriptionPlanRepository,
  SubscriptionRepository,
} from '../billing/billing.repository.js';
import {
  ImportJobRepository,
  WebhookDeliveryRepository,
  WebhookRepository,
} from '../integrations/integration.repository.js';

function setupDb() {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['usr_1', 'avinash@jobtrack.dev', 'hash', 'Avinash', 'job_seeker', 'active', now, now]
  );
  return { db, now };
}

test('Notification, Billing, and Integration repositories persist Phase 8 entities', () => {
  const { db, now } = setupDb();

  const notifications = new NotificationRepository(db);
  const rules = new ReminderRuleRepository(db);
  const prefs = new NotificationPreferenceRepository(db);

  notifications.create({
    id: 'ntf_1',
    userId: 'usr_1',
    type: 'interview_upcoming',
    title: 'Interview in 24h',
    body: 'Stripe System Design starts tomorrow',
    channel: 'in_app',
    priority: 'high',
    entityType: 'interview',
    entityId: 'int_1',
    actionUrl: '/interviews',
    readAt: null,
    snoozedUntil: null,
    createdAt: now,
  });
  assert.equal(notifications.countUnread('usr_1'), 1);

  rules.create({
    id: 'rem_1',
    userId: 'usr_1',
    name: '24h Interview Alert',
    triggerType: 'interview_upcoming',
    leadHours: 24,
    channels: ['in_app', 'email'],
    enabled: true,
    lastEvaluatedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  assert.equal(rules.listByUser('usr_1').length, 1);

  prefs.upsert({
    userId: 'usr_1',
    emailEnabled: true,
    inAppEnabled: true,
    digestFrequency: 'weekly',
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    mutedTypes: [],
    updatedAt: now,
  });
  assert.equal(prefs.getOrDefault('usr_1').digestFrequency, 'weekly');

  const plans = new SubscriptionPlanRepository(db);
  const subs = new SubscriptionRepository(db);
  const invoices = new InvoiceRepository(db);
  const coupons = new CouponRepository(db);

  plans.upsert({
    id: 'pln_pro',
    tier: 'pro',
    name: 'JobTrack Pro',
    monthlyPriceCents: 1900,
    annualPriceCents: 18000,
    currency: 'USD',
    quotas: {
      maxResumes: 20,
      maxApplications: 500,
      maxSavedSearches: 25,
      aiMatchesPerMonth: 200,
      webhooksEnabled: true,
    },
    features: ['Unlimited ATS scans', 'PDF exports'],
    isActive: true,
    createdAt: now,
  });
  assert.ok(plans.findByTier('pro'));

  coupons.create({
    code: 'STUDENT50',
    discountType: 'percent',
    discountValue: 50,
    maxRedemptions: 100,
    redemptionCount: 0,
    expiresAt: null,
    isActive: true,
    createdAt: now,
  });
  coupons.incrementRedemption('STUDENT50');
  assert.equal(coupons.findByCode('STUDENT50')?.redemptionCount, 1);

  subs.create({
    id: 'sub_1',
    userId: 'usr_1',
    organizationId: null,
    planTier: 'pro',
    billingInterval: 'monthly',
    status: 'active',
    seats: 1,
    couponCode: 'STUDENT50',
    currentPeriodStart: now,
    currentPeriodEnd: '2027-01-07T00:00:00Z',
    cancelAtPeriodEnd: false,
    createdAt: now,
    updatedAt: now,
  });
  assert.ok(subs.findActiveByUser('usr_1'));

  invoices.create({
    id: 'inv_1',
    subscriptionId: 'sub_1',
    userId: 'usr_1',
    invoiceNumber: 'INV-2026-0001',
    subtotalCents: 1900,
    discountCents: 950,
    taxCents: 0,
    totalCents: 950,
    currency: 'USD',
    status: 'paid',
    lineItems: [{ description: 'JobTrack Pro Monthly', amountCents: 1900 }],
    issuedAt: now,
    paidAt: now,
  });
  assert.equal(invoices.listByUser('usr_1').length, 1);

  const webhooks = new WebhookRepository(db);
  const deliveries = new WebhookDeliveryRepository(db);
  const imports = new ImportJobRepository(db);

  webhooks.create({
    id: 'whk_1',
    userId: 'usr_1',
    url: 'https://hooks.example.com/jobtrack',
    secret: 'whsec_123',
    events: ['application.created'],
    isActive: true,
    failureCount: 0,
    lastDeliveredAt: null,
    createdAt: now,
    updatedAt: now,
  });
  deliveries.create({
    id: 'wdv_1',
    webhookId: 'whk_1',
    eventType: 'application.created',
    payload: { id: 'app_1' },
    signature: 'sig_abc',
    status: 'delivered',
    attemptCount: 1,
    responseStatus: 200,
    errorMessage: null,
    nextRetryAt: null,
    createdAt: now,
    deliveredAt: now,
  });
  imports.create({
    id: 'imp_1',
    userId: 'usr_1',
    entityType: 'applications',
    format: 'csv',
    totalRows: 10,
    importedRows: 10,
    failedRows: 0,
    errors: [],
    status: 'completed',
    createdAt: now,
    completedAt: now,
  });

  assert.equal(deliveries.listByWebhook('whk_1').length, 1);
  assert.equal(imports.count(), 1);
  db.close();
});
