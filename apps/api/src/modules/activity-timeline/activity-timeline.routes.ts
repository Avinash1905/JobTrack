import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { ActivityTimelineService } from './activity-timeline.service.js';
import {
  ActivityEventIdParamSchema,
  AnnotateEventBodySchema,
  CreateActivityEventBodySchema,
  ListActivityTimelineQuerySchema,
  UpdateActivityEventBodySchema,
  UpdateCadenceTargetsBodySchema,
} from './activity-timeline.types.js';

export function createActivityTimelineRouter(
  deps: {
    activityTimelineService: ActivityTimelineService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/activity-timeline/events',
      summary: 'List chronological career activity timeline events with annotations',
      tags: ['Activity History'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated timeline events' } },
    },
    {
      method: 'post',
      path: '/api/v1/activity-timeline/events',
      summary: 'Record a new career activity event and update daily rollups',
      tags: ['Activity History'],
      requiresAuth: true,
      responses: { '201': { description: 'Activity event recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/activity-timeline/velocity',
      summary: 'Get 60-day activity heatmap, streaks, XP velocity, and behavioral insights',
      tags: ['Activity History'],
      requiresAuth: true,
      responses: { '200': { description: 'Velocity and streak summary' } },
    },
    {
      method: 'put',
      path: '/api/v1/activity-timeline/targets',
      summary: 'Update daily/weekly career activity cadence targets',
      tags: ['Activity History'],
      requiresAuth: true,
      responses: { '200': { description: 'Cadence targets saved' } },
    },
  ]);

  router.get(
    '/events',
    validateRequest({ query: ListActivityTimelineQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListActivityTimelineQuerySchema>>(req);
        const result = deps.activityTimelineService.listEvents(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/events',
    validateRequest({ body: CreateActivityEventBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateActivityEventBodySchema>>(req);
        const created = deps.activityTimelineService.recordEvent(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/events/:eventId',
    validateRequest({ params: ActivityEventIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof ActivityEventIdParamSchema>>(req);
        const item = deps.activityTimelineService.getEvent(principal, params.eventId);
        res.json(okEnvelope(item, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/events/:eventId',
    validateRequest({ params: ActivityEventIdParamSchema, body: UpdateActivityEventBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof UpdateActivityEventBodySchema>,
          unknown,
          z.infer<typeof ActivityEventIdParamSchema>
        >(req);
        const updated = deps.activityTimelineService.updateEvent(principal, params.eventId, body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/events/:eventId',
    validateRequest({ params: ActivityEventIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof ActivityEventIdParamSchema>>(req);
        const resDel = deps.activityTimelineService.deleteEvent(principal, params.eventId);
        res.json(okEnvelope(resDel, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/events/:eventId/annotations',
    validateRequest({ params: ActivityEventIdParamSchema, body: AnnotateEventBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof AnnotateEventBodySchema>,
          unknown,
          z.infer<typeof ActivityEventIdParamSchema>
        >(req);
        const note = deps.activityTimelineService.addAnnotation(principal, params.eventId, body);
        res.status(201).json(okEnvelope(note, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/targets', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const targets = deps.activityTimelineService.getCadenceTargets(principal);
      res.json(okEnvelope(targets, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/targets',
    validateRequest({ body: UpdateCadenceTargetsBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateCadenceTargetsBodySchema>>(req);
        const saved = deps.activityTimelineService.updateCadenceTargets(principal, body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/velocity', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const summary = deps.activityTimelineService.getVelocitySummary(principal);
      res.json(okEnvelope(summary, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/chains', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const chains = deps.activityTimelineService.getCorrelationChains(principal);
      res.json(okEnvelope(chains, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/weekly-digest', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const digest = deps.activityTimelineService.getWeeklyDigest(principal);
      res.json(okEnvelope(digest, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/events/bulk-pin',
    validateRequest({
      body: z.object({
        eventIds: z.array(z.string().min(4).max(64)).min(1).max(50),
        isPinned: z.boolean(),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ eventIds: string[]; isPinned: boolean }>(req);
        const result = deps.activityTimelineService.bulkPinEvents(principal, body.eventIds, body.isPinned);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/entities/:entityType/:entityId',
    validateRequest({
      params: z.object({
        entityType: z.string().min(2).max(40),
        entityId: z.string().min(2).max(64),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { entityType: string; entityId: string }>(req);
        const data = deps.activityTimelineService.getEntityTimeline(
          principal,
          params.entityType,
          params.entityId
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/export',
    validateRequest({ query: z.object({ format: z.enum(['json', 'csv', 'markdown']).default('json') }) }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { format: 'json' | 'csv' | 'markdown' }>(req);
        const bundle = deps.activityTimelineService.exportTimeline(principal, query.format);
        res.json(okEnvelope(bundle, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
