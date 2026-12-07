import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { SavedJobsService } from './saved-jobs.service.js';
import {
  BulkTriageBodySchema,
  CollectionIdParamSchema,
  CreateCollectionBodySchema,
  CreateComparisonBodySchema,
  CreateSavedJobBodySchema,
  ListSavedJobsQuerySchema,
  SavedJobIdParamSchema,
  UpdateCollectionBodySchema,
  UpdateSavedJobBodySchema,
} from './saved-jobs.types.js';

export function createSavedJobsRouter(
  deps: {
    savedJobsService: SavedJobsService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/saved-jobs/collections',
      summary: 'List saved job folders/collections with triage counts',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '200': { description: 'Saved job collections' } },
    },
    {
      method: 'post',
      path: '/api/v1/saved-jobs/collections',
      summary: 'Create a custom saved job collection folder',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '201': { description: 'Collection created' } },
    },
    {
      method: 'get',
      path: '/api/v1/saved-jobs/entries',
      summary: 'List saved jobs with urgency scoring and checklist completion',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated saved jobs' } },
    },
    {
      method: 'post',
      path: '/api/v1/saved-jobs/entries',
      summary: 'Bookmark/save a job into a collection with prep checklist',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '201': { description: 'Saved job created' } },
    },
    {
      method: 'post',
      path: '/api/v1/saved-jobs/entries/:savedJobId/convert',
      summary: 'Convert a prepared saved job into an active application',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '200': { description: 'Application created from saved job' } },
    },
    {
      method: 'post',
      path: '/api/v1/saved-jobs/compare',
      summary: 'Score and rank multiple saved jobs using weighted decision criteria',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '201': { description: 'Comparison scorecard generated' } },
    },
    {
      method: 'get',
      path: '/api/v1/saved-jobs/analytics',
      summary: 'Get saved jobs portfolio health, deadline risk, and folder distribution',
      tags: ['Saved Jobs'],
      requiresAuth: true,
      responses: { '200': { description: 'Portfolio analytics' } },
    },
  ]);

  router.get('/collections', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const list = deps.savedJobsService.listCollections(principal);
      res.json(okEnvelope(list, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/collections',
    validateRequest({ body: CreateCollectionBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateCollectionBodySchema>>(req);
        const created = deps.savedJobsService.createCollection(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/collections/:collectionId',
    validateRequest({ params: CollectionIdParamSchema, body: UpdateCollectionBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof UpdateCollectionBodySchema>,
          unknown,
          z.infer<typeof CollectionIdParamSchema>
        >(req);
        const updated = deps.savedJobsService.updateCollection(principal, params.collectionId, body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/collections/:collectionId',
    validateRequest({ params: CollectionIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof CollectionIdParamSchema>>(req);
        const resDel = deps.savedJobsService.deleteCollection(principal, params.collectionId);
        res.json(okEnvelope(resDel, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/entries',
    validateRequest({ query: ListSavedJobsQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListSavedJobsQuerySchema>>(req);
        const result = deps.savedJobsService.listSavedJobs(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/entries',
    validateRequest({ body: CreateSavedJobBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateSavedJobBodySchema>>(req);
        const created = deps.savedJobsService.saveJob(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/entries/:savedJobId',
    validateRequest({ params: SavedJobIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof SavedJobIdParamSchema>>(req);
        const item = deps.savedJobsService.getSavedJob(principal, params.savedJobId);
        res.json(okEnvelope(item, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/entries/:savedJobId',
    validateRequest({ params: SavedJobIdParamSchema, body: UpdateSavedJobBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof UpdateSavedJobBodySchema>,
          unknown,
          z.infer<typeof SavedJobIdParamSchema>
        >(req);
        const updated = deps.savedJobsService.updateSavedJob(principal, params.savedJobId, body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/entries/:savedJobId',
    validateRequest({ params: SavedJobIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof SavedJobIdParamSchema>>(req);
        const deleted = deps.savedJobsService.deleteSavedJob(principal, params.savedJobId);
        res.json(okEnvelope(deleted, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/entries/:savedJobId/convert',
    validateRequest({ params: SavedJobIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof SavedJobIdParamSchema>>(req);
        const result = deps.savedJobsService.convertToApplication(principal, params.savedJobId);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/bulk-triage',
    validateRequest({ body: BulkTriageBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof BulkTriageBodySchema>>(req);
        const result = deps.savedJobsService.bulkTriage(principal, body);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/compare',
    validateRequest({ body: CreateComparisonBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateComparisonBodySchema>>(req);
        const result = deps.savedJobsService.compareSavedJobs(principal, body);
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/analytics', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const analytics = deps.savedJobsService.getPortfolioAnalytics(principal);
      res.json(okEnvelope(analytics, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/export',
    validateRequest({ query: z.object({ format: z.enum(['json', 'csv', 'markdown']).default('json') }) }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { format: 'json' | 'csv' | 'markdown' }>(req);
        const bundle = deps.savedJobsService.exportSavedJobs(principal, query.format);
        res.json(okEnvelope(bundle, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
