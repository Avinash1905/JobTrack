import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { NotificationPrefsService } from './notification-prefs.service.js';

const channelEnum = z.enum(['in_app', 'email', 'sms', 'slack', 'discord', 'webhook', 'mobile_push']);
const priorityEnum = z.enum(['low', 'normal', 'high', 'urgent']);
const deliveryModeEnum = z.enum(['realtime', 'digest_hourly', 'digest_daily', 'digest_weekly', 'muted']);
const groupEnum = z.enum(['applications', 'interviews', 'alerts', 'placement', 'outreach', 'security', 'billing']);

const createEndpointBody = z.object({
  channelType: channelEnum,
  label: z.string().trim().min(2).max(80),
  destination: z.string().trim().min(3).max(240),
  isPrimary: z.boolean().default(false),
  maxPerHour: z.number().int().min(1).max(500).default(20),
});

const toggleEndpointBody = z.object({
  enabled: z.boolean(),
  verified: z.boolean().optional(),
});

const upsertCategoryBody = z.object({
  categoryKey: z.string().trim().min(2).max(80),
  categoryGroup: groupEnum,
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  smsEnabled: z.boolean(),
  slackEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  webhookEnabled: z.boolean(),
  deliveryMode: deliveryModeEnum,
  minPriority: priorityEnum,
  bypassQuietHours: z.boolean().default(false),
});

const createQuietScheduleBody = z.object({
  name: z.string().trim().min(2).max(80),
  timezone: z.string().trim().min(2).max(60).default('UTC'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  startHhmm: z.string().regex(/^\d{2}:\d{2}$/),
  endHhmm: z.string().regex(/^\d{2}:\d{2}$/),
  allowUrgentBypass: z.boolean().default(true),
  holdStrategy: z.enum(['queue_until_end', 'roll_into_digest', 'drop_low_priority']).default('queue_until_end'),
  enabled: z.boolean().default(true),
});

const createRoutingRuleBody = z.object({
  ruleName: z.string().trim().min(2).max(100),
  priorityOrder: z.number().int().min(1).max(1000).default(100),
  matchCategoryPattern: z.string().trim().min(1).max(100).default('*'),
  matchKeyword: z.string().max(100).default(''),
  matchMinPriority: priorityEnum.default('low'),
  targetChannelTypes: z.array(channelEnum).min(1).max(7),
  overrideMode: z.enum(['inherit', 'force_realtime', 'force_digest', 'suppress']).default('inherit'),
  tagLabel: z.string().max(40).optional(),
  enabled: z.boolean().default(true),
});

const createEscalationBody = z.object({
  name: z.string().trim().min(2).max(100),
  triggerCategory: z.string().trim().min(2).max(80),
  minPriority: z.enum(['normal', 'high', 'urgent']).default('high'),
  ackTimeoutMinutes: z.number().int().min(1).max(1440).default(30),
  steps: z
    .array(
      z.object({
        delayMinutes: z.number().int().min(0).max(1440),
        channelType: channelEnum,
        messagePrefix: z.string().max(80).default('[ESCALATION]'),
      })
    )
    .min(1)
    .max(5),
  enabled: z.boolean().default(true),
});

const updateDigestBody = z.object({
  cadence: z.enum(['hourly', 'daily', 'weekly', 'off']),
  sendHourUtc: z.number().int().min(0).max(23),
  sendDayOfWeek: z.number().int().min(0).max(6),
  groupBy: z.enum(['category', 'priority', 'company']),
  maxItemsPerDigest: z.number().int().min(5).max(100),
  includeSummaryMetrics: z.boolean(),
});

const simulateBody = z.object({
  categoryKey: z.string().trim().min(2).max(80),
  priority: priorityEnum,
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(1000),
  simulatedIsoTimestamp: z.string().min(8).max(40),
  recentHourlyCount: z.number().int().min(0).max(1000).optional(),
  persistAudit: z.boolean().default(true),
});

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const exportQuery = z.object({ format: z.enum(['json', 'csv']).default('json') });
const idParams = z.object({ id: z.string().min(3).max(80) });

export function createNotificationPrefsRouter(db: DatabaseConnection, registry: OpenApiRegistry): Router {
  const service = new NotificationPrefsService(db);
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/notification-prefs/bundle',
      summary: 'Fetch full notification channel endpoints, category matrix, quiet hours, routing rules, and telemetry',
      tags: ['Notification Preferences v2'],
      requiresAuth: true,
      responses: { '200': { description: 'Notification preference bundle' } },
    },
    {
      method: 'post',
      path: '/api/v1/notification-prefs/simulate',
      summary: 'Simulate real-time dispatch decision across quiet hours, routing rules, and channel caps',
      tags: ['Notification Preferences v2'],
      requiresAuth: true,
      requestBodyDescription: 'Simulated notification event payload',
      responses: { '200': { description: 'Dispatch simulation result' } },
    },
  ]);

  router.get('/bundle', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getBundle(principal), undefined, getRequestId(req, res)));
  });

  router.get('/endpoints', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listEndpoints(principal), undefined, getRequestId(req, res)));
  });

  router.post('/endpoints', validateRequest({ body: createEndpointBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createEndpointBody>>(req);
    res.status(201).json(okEnvelope(service.createEndpoint(principal, body), undefined, getRequestId(req, res)));
  });

  router.patch(
    '/endpoints/:id',
    validateRequest({ params: idParams, body: toggleEndpointBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof toggleEndpointBody>, unknown, z.infer<typeof idParams>>(req);
      res.json(
        okEnvelope(service.toggleEndpoint(principal, params.id, body.enabled, body.verified), undefined, getRequestId(req, res))
      );
    }
  );

  router.delete('/endpoints/:id', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    service.deleteEndpoint(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.get('/matrix', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listCategoryMatrix(principal), undefined, getRequestId(req, res)));
  });

  router.put('/matrix', validateRequest({ body: upsertCategoryBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof upsertCategoryBody>>(req);
    res.json(okEnvelope(service.upsertCategoryPreference(principal, body), undefined, getRequestId(req, res)));
  });

  router.get('/quiet-schedules', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listQuietSchedules(principal), undefined, getRequestId(req, res)));
  });

  router.post('/quiet-schedules', validateRequest({ body: createQuietScheduleBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createQuietScheduleBody>>(req);
    res.status(201).json(okEnvelope(service.createQuietSchedule(principal, body), undefined, getRequestId(req, res)));
  });

  router.delete('/quiet-schedules/:id', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    service.deleteQuietSchedule(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.get('/routing-rules', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listRoutingRules(principal), undefined, getRequestId(req, res)));
  });

  router.post('/routing-rules', validateRequest({ body: createRoutingRuleBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createRoutingRuleBody>>(req);
    res.status(201).json(okEnvelope(service.createRoutingRule(principal, body), undefined, getRequestId(req, res)));
  });

  router.delete('/routing-rules/:id', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    service.deleteRoutingRule(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.get('/escalations', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listEscalationPolicies(principal), undefined, getRequestId(req, res)));
  });

  router.post('/escalations', validateRequest({ body: createEscalationBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createEscalationBody>>(req);
    res.status(201).json(okEnvelope(service.createEscalationPolicy(principal, body), undefined, getRequestId(req, res)));
  });

  router.get('/digest', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getDigestConfig(principal), undefined, getRequestId(req, res)));
  });

  router.put('/digest', validateRequest({ body: updateDigestBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof updateDigestBody>>(req);
    res.json(okEnvelope(service.updateDigestConfig(principal, body), undefined, getRequestId(req, res)));
  });

  router.post('/simulate', validateRequest({ body: simulateBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof simulateBody>>(req);
    const result = service.simulateAndRecordDispatch(principal, body, body.persistAudit);
    res.json(okEnvelope(result, undefined, getRequestId(req, res)));
  });

  router.get('/audit', validateRequest({ query: paginationQuery }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof paginationQuery>>(req);
    const result = service.listDeliveryAudit(principal, query.page, query.pageSize);
    res.json(paginatedEnvelope(result.rows, result.pagination, getRequestId(req, res)));
  });

  router.get('/export', validateRequest({ query: exportQuery }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof exportQuery>>(req);
    const file = service.exportPreferences(principal, query.format);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.send(file.body);
  });

  return router;
}
