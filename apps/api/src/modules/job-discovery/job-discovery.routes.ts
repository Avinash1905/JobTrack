import { Router, type NextFunction, type Request, type Response } from 'express';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { JobDiscoveryService } from './job-discovery.service.js';
import {
  CreateFeedBodySchema,
  CreateQueryBodySchema,
  DiscoverySearchBodySchema,
  IdParamSchema,
  ListPaginationQuerySchema,
  TriageUpsertBodySchema,
  UpdateFeedBodySchema,
  UpdateQueryBodySchema,
  type CreateFeedBody,
  type CreateQueryBody,
  type DiscoverySearchBody,
  type TriageUpsertBody,
  type UpdateFeedBody,
  type UpdateQueryBody,
} from './job-discovery.types.js';

export interface JobDiscoveryRouterDeps {
  db: DatabaseConnection;
  authenticate: (req: Request, res: Response, next: NextFunction) => void;
}

export function createJobDiscoveryRouter(
  deps: JobDiscoveryRouterDeps,
  registry: OpenApiRegistry
): Router {
  const router = Router();
  const service = new JobDiscoveryService(deps.db);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/job-discovery/search',
      summary: 'Execute boolean AST and COLA-normalized multi-factor job discovery search',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      requestBodyDescription: 'Boolean query, candidate skill set, COLA/work-mode preferences',
      responses: { '200': { description: 'Ranked and scored job matches with pagination' } },
    },
    {
      method: 'get',
      path: '/api/v1/job-discovery/queries',
      summary: 'List saved boolean discovery queries',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Saved queries list' } },
    },
    {
      method: 'post',
      path: '/api/v1/job-discovery/queries',
      summary: 'Create saved boolean discovery query',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '201': { description: 'Saved query created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/job-discovery/queries/:id',
      summary: 'Update saved discovery query',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Saved query updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/job-discovery/queries/:id',
      summary: 'Delete saved discovery query',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Saved query deleted' } },
    },
    {
      method: 'get',
      path: '/api/v1/job-discovery/feeds',
      summary: 'List configured ATS/RSS discovery feeds',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Discovery feeds list' } },
    },
    {
      method: 'post',
      path: '/api/v1/job-discovery/feeds',
      summary: 'Register a new discovery feed source',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '201': { description: 'Discovery feed created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/job-discovery/feeds/:id',
      summary: 'Update discovery feed status or cadence',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Discovery feed updated' } },
    },
    {
      method: 'put',
      path: '/api/v1/job-discovery/triage',
      summary: 'Upsert job triage decision (shortlist, snooze, dismiss)',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Triage decision recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/job-discovery/triage',
      summary: 'List triaged jobs queue',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated triage queue' } },
    },
    {
      method: 'get',
      path: '/api/v1/job-discovery/analytics',
      summary: 'Retrieve discovery funnel, tier distribution, and missing skill analytics',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Discovery analytics summary' } },
    },
    {
      method: 'get',
      path: '/api/v1/job-discovery/export',
      summary: 'Export evaluated job matches as CSV or JSON',
      tags: ['JobDiscovery'],
      requiresAuth: true,
      responses: { '200': { description: 'Exported matches payload' } },
    },
  ]);

  router.use(deps.authenticate);

  router.post(
    '/search',
    validateRequest({ body: DiscoverySearchBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<DiscoverySearchBody>(req);
      const result = service.runDiscoverySearch(principal, body);
      res.json(
        okEnvelope(
          {
            items: result.items,
            pagination: result.pagination,
            astPreview: result.astPreview,
          },
          undefined,
          getRequestId(req, res)
        )
      );
    }
  );

  router.get('/queries', (req, res) => {
    const principal = requirePrincipal(req);
    const queries = service.listQueries(principal);
    res.json(okEnvelope(queries, undefined, getRequestId(req, res)));
  });

  router.post(
    '/queries',
    validateRequest({ body: CreateQueryBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateQueryBody>(req);
      const created = service.createQuery(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/queries/:id',
    validateRequest({ params: IdParamSchema, body: UpdateQueryBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<UpdateQueryBody, unknown, { id: string }>(req);
      const updated = service.updateQuery(principal, params.id, body);
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/queries/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      const result = service.deleteQuery(principal, params.id);
      res.json(okEnvelope(result, undefined, getRequestId(req, res)));
    }
  );

  router.get('/feeds', (req, res) => {
    const principal = requirePrincipal(req);
    const feeds = service.listFeeds(principal);
    res.json(okEnvelope(feeds, undefined, getRequestId(req, res)));
  });

  router.post(
    '/feeds',
    validateRequest({ body: CreateFeedBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateFeedBody>(req);
      const created = service.createFeed(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/feeds/:id',
    validateRequest({ params: IdParamSchema, body: UpdateFeedBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<UpdateFeedBody, unknown, { id: string }>(req);
      const updated = service.updateFeed(principal, params.id, body);
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  router.put(
    '/triage',
    validateRequest({ body: TriageUpsertBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<TriageUpsertBody>(req);
      const saved = service.upsertTriageDecision(principal, body);
      res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/triage',
    validateRequest({ query: ListPaginationQuerySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<
        unknown,
        { page: number; pageSize: number; decision?: TriageUpsertBody['decision'] }
      >(req);
      const result = service.listTriageQueue(principal, query.decision, query.page, query.pageSize);
      res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
    }
  );

  router.get('/analytics', (req, res) => {
    const principal = requirePrincipal(req);
    const analytics = service.getAnalyticsSummary(principal);
    res.json(okEnvelope(analytics, undefined, getRequestId(req, res)));
  });

  router.get(
    '/export',
    validateRequest({ query: ListPaginationQuerySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<
        unknown,
        { tier?: 'top_pick' | 'strong_fit' | 'stretch' | 'monitor' | 'skip'; format?: 'json' | 'csv' }
      >(req);

      if (query.format === 'csv') {
        const csv = service.exportRankedMatchesCsv(principal, query.tier);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="job-discovery-matches.csv"');
        res.send(csv);
        return;
      }

      const summary = service.getAnalyticsSummary(principal);
      res.json(okEnvelope(summary, undefined, getRequestId(req, res)));
    }
  );

  return router;
}
