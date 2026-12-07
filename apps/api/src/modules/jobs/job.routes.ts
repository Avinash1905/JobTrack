import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { JobSearchService } from './job-search.service.js';
import {
  CreateJobInputSchema,
  JobSearchQuerySchema,
  SavedSearchInputSchema,
  UpdateJobInputSchema,
} from './job.types.js';
import { CompareOffersInputSchema, compareJobOffers } from './salary-comparison.service.js';

export function createJobsRouter(
  deps: {
    jobService: JobSearchService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/jobs',
      summary: 'Search and filter job listings with boolean query DSL and facets',
      tags: ['Jobs'],
      responses: { '200': { description: 'Paginated job search results with facets' } },
    },
    {
      method: 'post',
      path: '/api/v1/jobs',
      summary: 'Publish or draft a new job listing',
      tags: ['Jobs'],
      requiresAuth: true,
      responses: { '201': { description: 'Job created' } },
    },
    {
      method: 'post',
      path: '/api/v1/jobs/compare-offers',
      summary: 'Compare multiple compensation offers normalized by currency and COLA',
      tags: ['Jobs'],
      requiresAuth: true,
      responses: { '200': { description: 'Offer comparison ranking' } },
    },
    {
      method: 'get',
      path: '/api/v1/jobs/saved-searches',
      summary: 'List user saved job searches',
      tags: ['Jobs'],
      requiresAuth: true,
      responses: { '200': { description: 'Saved searches' } },
    },
  ]);

  router.get('/', validateRequest({ query: JobSearchQuerySchema }), (req, res) => {
    const { query } = getValidated<unknown, z.infer<typeof JobSearchQuerySchema>>(req);
    const result = deps.jobService.searchJobs(query);
    res.json({
      ...paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)),
      facets: result.facets,
    });
  });

  router.get('/trending', (req, res) => {
    const limit = Number(req.query.limit ?? 10);
    res.json(okEnvelope(deps.jobService.getTrendingJobs(limit), undefined, getRequestId(req, res)));
  });

  router.get('/bookmarks', deps.authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(deps.jobService.listBookmarkedJobs(principal.userId), undefined, getRequestId(req, res))
    );
  });

  router.get('/saved-searches', deps.authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(deps.jobService.listSavedSearches(principal.userId), undefined, getRequestId(req, res))
    );
  });

  router.post(
    '/saved-searches',
    deps.authenticate,
    validateRequest({ body: SavedSearchInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof SavedSearchInputSchema>>(req);
      const created = deps.jobService.createSavedSearch(principal.userId, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.post('/saved-searches/:id/run', deps.authenticate, (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const outcome = deps.jobService.runSavedSearch(principal.userId, String(req.params.id));
      res.json(okEnvelope(outcome, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/saved-searches/:id', deps.authenticate, (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      deps.jobService.deleteSavedSearch(principal.userId, String(req.params.id));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/compare-offers',
    deps.authenticate,
    validateRequest({ body: CompareOffersInputSchema }),
    (req, res) => {
      const { body } = getValidated<z.infer<typeof CompareOffersInputSchema>>(req);
      const comparison = compareJobOffers(body.offers, body.targetCurrency);
      res.json(okEnvelope(comparison, undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/',
    deps.authenticate,
    requirePermission(deps.rbacService, 'job:write'),
    validateRequest({ body: CreateJobInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateJobInputSchema>>(req);
        const created = deps.jobService.createJob(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id', (req, res, next) => {
    try {
      const job = deps.jobService.getJob(String(req.params.id), true);
      res.json(okEnvelope(job, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id',
    deps.authenticate,
    requirePermission(deps.rbacService, 'job:write'),
    validateRequest({ body: UpdateJobInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateJobInputSchema>>(req);
        const updated = deps.jobService.updateJob(principal, String(req.params.id), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:id',
    deps.authenticate,
    requirePermission(deps.rbacService, 'job:write'),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        deps.jobService.deleteJob(principal, String(req.params.id));
        res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/:id/bookmark',
    deps.authenticate,
    validateRequest({
      body: z.object({
        folder: z.string().max(60).default('default'),
        notes: z.string().max(1000).nullable().default(null),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ folder: string; notes: string | null }>(req);
        deps.jobService.bookmarkJob(principal.userId, String(req.params.id), body.folder, body.notes);
        res.json(okEnvelope({ bookmarked: true }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/:id/bookmark', deps.authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    const removed = deps.jobService.removeBookmark(principal.userId, String(req.params.id));
    res.json(okEnvelope({ removed }, undefined, getRequestId(req, res)));
  });

  return router;
}
