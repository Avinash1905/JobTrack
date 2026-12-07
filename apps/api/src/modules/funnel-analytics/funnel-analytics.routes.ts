import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { FunnelAnalyticsService } from './funnel-analytics.service.js';

const overviewQuerySchema = z.object({
  windowStart: z.string().optional(),
  windowEnd: z.string().optional(),
  roleFamily: z.string().max(80).optional(),
  workMode: z.enum(['all', 'remote', 'hybrid', 'onsite']).optional(),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const createSnapshotBodySchema = z.object({
  snapshotName: z.string().trim().min(2).max(120),
  windowStart: z.string().min(8).max(40),
  windowEnd: z.string().min(8).max(40),
  roleFamily: z.string().trim().min(1).max(80).default('all'),
  workMode: z.enum(['all', 'remote', 'hybrid', 'onsite']).default('all'),
  notes: z.string().max(1000).default(''),
});

const upsertSlaBodySchema = z.object({
  stageKey: z.string().trim().min(2).max(60),
  stageLabel: z.string().trim().min(2).max(100),
  targetDays: z.number().positive().max(120),
  warningDays: z.number().positive().max(150),
  criticalDays: z.number().positive().max(180),
  expectedConversionPct: z.number().min(0).max(100),
  autoNudgeEnabled: z.boolean().default(true),
  escalationChannel: z.enum(['in_app', 'email', 'slack', 'none']).default('in_app'),
});

const createExperimentBodySchema = z.object({
  title: z.string().trim().min(3).max(140),
  hypothesis: z.string().trim().min(5).max(600),
  dimension: z.enum([
    'resume_variant',
    'cover_letter',
    'outreach_channel',
    'apply_timing',
    'referral_strategy',
    'portfolio_link',
  ]),
  controlLabel: z.string().trim().min(1).max(80),
  variantLabel: z.string().trim().min(1).max(80),
  controlTrials: z.number().int().min(0).max(100000).default(0),
  controlSuccesses: z.number().int().min(0).max(100000).default(0),
  variantTrials: z.number().int().min(0).max(100000).default(0),
  variantSuccesses: z.number().int().min(0).max(100000).default(0),
  confidenceLevel: z.number().min(0.8).max(0.999).default(0.95),
});

const updateExperimentBodySchema = z.object({
  controlTrials: z.number().int().min(0).max(100000).optional(),
  controlSuccesses: z.number().int().min(0).max(100000).optional(),
  variantTrials: z.number().int().min(0).max(100000).optional(),
  variantSuccesses: z.number().int().min(0).max(100000).optional(),
  status: z.enum(['draft', 'running', 'paused', 'concluded', 'archived']).optional(),
});

const createGoalBodySchema = z.object({
  metricKey: z.enum([
    'weekly_applications',
    'response_rate_pct',
    'interview_conversion_pct',
    'referral_share_pct',
    'offer_count',
    'max_ghosted_pct',
    'median_prep_hours',
  ]),
  targetValue: z.number().min(0).max(10000),
  currentValue: z.number().min(0).max(10000).default(0),
  period: z.enum(['weekly', 'monthly', 'quarterly']).default('monthly'),
  dueAt: z.string().min(8).max(40),
  notes: z.string().max(600).default(''),
});

const updateGoalBodySchema = z.object({
  targetValue: z.number().min(0).max(10000).optional(),
  currentValue: z.number().min(0).max(10000).optional(),
  status: z.enum(['on_track', 'at_risk', 'behind', 'achieved']).optional(),
  notes: z.string().max(600).optional(),
});

const attributionBodySchema = z.object({
  applicationId: z.string().min(3).max(80).optional(),
  touchpoints: z
    .array(
      z.object({
        channel: z.string().trim().min(1).max(60),
        stage: z.string().trim().min(1).max(60),
        occurredAt: z.string().min(8).max(40),
      })
    )
    .min(1)
    .max(25),
  outcomeReached: z.boolean().default(false),
});

const exportQuerySchema = overviewQuerySchema.extend({
  format: z.enum(['json', 'csv', 'markdown']).default('json'),
});

const idParamsSchema = z.object({ id: z.string().min(3).max(80) });

export function createFunnelAnalyticsRouter(db: DatabaseConnection, registry: OpenApiRegistry): Router {
  const service = new FunnelAnalyticsService(db);
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/funnel-analytics/overview',
      summary: 'Compute live application funnel conversion, velocity, attribution, and anomaly overview',
      tags: ['Application Analytics v2'],
      requiresAuth: true,
      responses: { '200': { description: 'Funnel overview payload' } },
    },
    {
      method: 'post',
      path: '/api/v1/funnel-analytics/snapshots',
      summary: 'Capture a persistent funnel analytics snapshot',
      tags: ['Application Analytics v2'],
      requiresAuth: true,
      requestBodyDescription: 'Snapshot window and filter configuration',
      responses: { '201': { description: 'Created snapshot' } },
    },
    {
      method: 'get',
      path: '/api/v1/funnel-analytics/experiments',
      summary: 'List A/B application strategy experiments and statistical winners',
      tags: ['Application Analytics v2'],
      requiresAuth: true,
      responses: { '200': { description: 'Experiment list' } },
    },
    {
      method: 'get',
      path: '/api/v1/funnel-analytics/export',
      summary: 'Export funnel analytics report in JSON, CSV, or Markdown',
      tags: ['Application Analytics v2'],
      requiresAuth: true,
      responses: { '200': { description: 'Exported report file' } },
    },
  ]);

  router.get('/overview', validateRequest({ query: overviewQuerySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof overviewQuerySchema>>(req);
    const overview = service.getLiveOverview(principal, query);
    res.json(okEnvelope(overview, undefined, getRequestId(req, res)));
  });

  router.get('/snapshots', validateRequest({ query: paginationQuerySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof paginationQuerySchema>>(req);
    const result = service.listSnapshots(principal, query.page, query.pageSize);
    res.json(paginatedEnvelope(result.rows, result.pagination, getRequestId(req, res)));
  });

  router.post('/snapshots', validateRequest({ body: createSnapshotBodySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createSnapshotBodySchema>>(req);
    const snapshot = service.createSnapshot(principal, body);
    res.status(201).json(okEnvelope(snapshot, undefined, getRequestId(req, res)));
  });

  router.delete('/snapshots/:id', validateRequest({ params: idParamsSchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParamsSchema>>(req);
    service.deleteSnapshot(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.get('/slas', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listStageSlas(principal), undefined, getRequestId(req, res)));
  });

  router.put('/slas', validateRequest({ body: upsertSlaBodySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof upsertSlaBodySchema>>(req);
    res.json(okEnvelope(service.upsertStageSla(principal, body), undefined, getRequestId(req, res)));
  });

  router.get('/experiments', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listExperiments(principal), undefined, getRequestId(req, res)));
  });

  router.post('/experiments', validateRequest({ body: createExperimentBodySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createExperimentBodySchema>>(req);
    res.status(201).json(okEnvelope(service.createExperiment(principal, body), undefined, getRequestId(req, res)));
  });

  router.patch(
    '/experiments/:id',
    validateRequest({ params: idParamsSchema, body: updateExperimentBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<
        z.infer<typeof updateExperimentBodySchema>,
        unknown,
        z.infer<typeof idParamsSchema>
      >(req);
      res.json(okEnvelope(service.updateExperiment(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/goals', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listGoals(principal), undefined, getRequestId(req, res)));
  });

  router.post('/goals', validateRequest({ body: createGoalBodySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createGoalBodySchema>>(req);
    res.status(201).json(okEnvelope(service.createGoal(principal, body), undefined, getRequestId(req, res)));
  });

  router.patch(
    '/goals/:id',
    validateRequest({ params: idParamsSchema, body: updateGoalBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<
        z.infer<typeof updateGoalBodySchema>,
        unknown,
        z.infer<typeof idParamsSchema>
      >(req);
      res.json(okEnvelope(service.updateGoal(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.post('/attribution', validateRequest({ body: attributionBodySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof attributionBodySchema>>(req);
    const inserted = service.recordAttributionTouchpoints(principal, body);
    res.status(201).json(okEnvelope({ recordedTouchpoints: inserted }, undefined, getRequestId(req, res)));
  });

  router.post('/anomalies/:id/acknowledge', validateRequest({ params: idParamsSchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParamsSchema>>(req);
    res.json(okEnvelope(service.acknowledgeAnomaly(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.get('/export', validateRequest({ query: exportQuerySchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof exportQuerySchema>>(req);
    const artifact = service.exportOverview(principal, query.format, query);
    res.setHeader('Content-Type', artifact.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
    res.send(artifact.body);
  });

  return router;
}
