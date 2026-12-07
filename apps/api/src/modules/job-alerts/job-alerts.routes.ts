import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { JobAlertsService } from './job-alerts.service.js';

const createRuleBody = z.object({
  name: z.string().trim().min(2).max(120),
  booleanQuery: z.string().trim().min(1).max(400),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  excludedKeywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  workModes: z.array(z.enum(['remote', 'hybrid', 'onsite'])).min(1).default(['remote', 'hybrid', 'onsite']),
  experienceLevels: z
    .array(z.enum(['intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive']))
    .min(1)
    .default(['mid', 'senior']),
  minSalaryAnnual: z.number().min(0).default(0),
  salaryCurrency: z.string().trim().min(3).max(8).default('USD'),
  locations: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  minMatchScore: z.number().int().min(0).max(100).default(65),
  frequency: z.enum(['instant', 'hourly', 'daily', 'weekly', 'paused']).default('daily'),
  channels: z.array(z.enum(['in_app', 'email', 'slack', 'webhook'])).min(1).default(['in_app', 'email']),
  maxResultsPerBatch: z.number().int().min(1).max(100).default(15),
  dedupeWindowHours: z.number().int().min(1).max(720).default(72),
});

const updateFrequencyBody = z.object({
  frequency: z.enum(['instant', 'hourly', 'daily', 'weekly', 'paused']),
});

const upsertWatchlistBody = z.object({
  listType: z.enum(['company_boost', 'company_block', 'keyword_boost', 'keyword_block']),
  targetValue: z.string().trim().min(1).max(100),
  scoreDelta: z.number().int().min(-100).max(100).default(15),
  reason: z.string().max(240).default(''),
});

const evaluateBody = z.object({
  persistMatches: z.boolean().default(false),
});

const feedbackBody = z.object({
  signal: z.enum([
    'thumbs_up',
    'thumbs_down',
    'applied',
    'wrong_level',
    'wrong_stack',
    'salary_too_low',
    'duplicate',
  ]),
  notes: z.string().max(400).default(''),
});

const listMatchesQuery = z.object({
  ruleId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const exportQuery = z.object({ format: z.enum(['json', 'rss']).default('json') });
const refineRuleBody = z.object({
  excludeKeywords: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  minMatchScore: z.number().int().min(0).max(100).optional(),
});
const idParams = z.object({ id: z.string().min(3).max(80) });

export function createJobAlertsRouter(db: DatabaseConnection, registry: OpenApiRegistry): Router {
  const service = new JobAlertsService(db);
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/job-alerts/rules',
      summary: 'List Boolean AST job alert rules and calibrated precision telemetry',
      tags: ['Job Alerts Engine'],
      requiresAuth: true,
      responses: { '200': { description: 'Alert rules' } },
    },
    {
      method: 'post',
      path: '/api/v1/job-alerts/rules/:id/evaluate',
      summary: 'Run dry-run or persisted scoring evaluation of open jobs against an alert rule',
      tags: ['Job Alerts Engine'],
      requiresAuth: true,
      responses: { '200': { description: 'Scored alert match report' } },
    },
  ]);

  router.get('/rules', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listRules(principal), undefined, getRequestId(req, res)));
  });

  router.post('/rules', validateRequest({ body: createRuleBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createRuleBody>>(req);
    res.status(201).json(okEnvelope(service.createRule(principal, body), undefined, getRequestId(req, res)));
  });

  router.patch(
    '/rules/:id/frequency',
    validateRequest({ params: idParams, body: updateFrequencyBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof updateFrequencyBody>, unknown, z.infer<typeof idParams>>(
        req
      );
      res.json(
        okEnvelope(service.updateRuleFrequency(principal, params.id, body.frequency), undefined, getRequestId(req, res))
      );
    }
  );

  router.delete('/rules/:id', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    service.deleteRule(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.post(
    '/rules/:id/evaluate',
    validateRequest({ params: idParams, body: evaluateBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof evaluateBody>, unknown, z.infer<typeof idParams>>(req);
      res.json(
        okEnvelope(service.evaluateRule(principal, params.id, body.persistMatches), undefined, getRequestId(req, res))
      );
    }
  );

  router.get(
    '/rules/:id/export',
    validateRequest({ params: idParams, query: exportQuery }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, query } = getValidated<unknown, z.infer<typeof exportQuery>, z.infer<typeof idParams>>(req);
      const file = service.exportRuleMatches(principal, params.id, query.format);
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
      res.send(file.body);
    }
  );

  router.get('/watchlists', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listWatchlists(principal), undefined, getRequestId(req, res)));
  });

  router.post('/watchlists', validateRequest({ body: upsertWatchlistBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof upsertWatchlistBody>>(req);
    res.status(201).json(okEnvelope(service.upsertWatchlist(principal, body), undefined, getRequestId(req, res)));
  });

  router.delete('/watchlists/:id', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    service.deleteWatchlist(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.get('/matches', validateRequest({ query: listMatchesQuery }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof listMatchesQuery>>(req);
    const result = service.listMatches(principal, query.ruleId, query.page, query.pageSize);
    res.json(paginatedEnvelope(result.rows, result.pagination, getRequestId(req, res)));
  });

  router.post(
    '/matches/:id/feedback',
    validateRequest({ params: idParams, body: feedbackBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof feedbackBody>, unknown, z.infer<typeof idParams>>(req);
      res.json(
        okEnvelope(service.recordFeedback(principal, params.id, body.signal, body.notes), undefined, getRequestId(req, res))
      );
    }
  );

  router.get('/batches', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listBatches(principal), undefined, getRequestId(req, res)));
  });

  router.get('/rules/:id/telemetry', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    res.json(okEnvelope(service.getRuleTelemetry(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.get('/rules/:id/digest-preview', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    res.json(okEnvelope(service.previewRuleDigest(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.post(
    '/rules/:id/refine',
    validateRequest({ params: idParams, body: refineRuleBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof refineRuleBody>, unknown, z.infer<typeof idParams>>(req);
      res.json(
        okEnvelope(
          service.applyExcludedKeywordsRefinement(principal, params.id, body.excludeKeywords, body.minMatchScore),
          undefined,
          getRequestId(req, res)
        )
      );
    }
  );

  return router;
}
