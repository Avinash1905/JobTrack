import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { CareerRoadmapService } from './career-roadmap.service.js';
import {
  AddRoadmapNodeInputSchema,
  CreateArtifactInputSchema,
  CreateTrackInputSchema,
  LogWeeklyCheckinInputSchema,
  SimulateTrackQuerySchema,
  UpdateRoadmapNodeInputSchema,
  UpdateTrackInputSchema,
} from './career-roadmap.types.js';

export function createCareerRoadmapRouter(
  deps: {
    roadmapService: CareerRoadmapService;
    authenticate: RequestHandler;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/career-roadmap/tracks',
      summary: 'List career roadmap tracks for the authenticated user',
      tags: ['Career Roadmap'],
      requiresAuth: true,
      responses: { '200': { description: 'Career roadmap tracks' } },
    },
    {
      method: 'post',
      path: '/api/v1/career-roadmap/tracks',
      summary: 'Create a career roadmap track from a role-transition blueprint',
      tags: ['Career Roadmap'],
      requiresAuth: true,
      responses: { '201': { description: 'Career roadmap track created' } },
    },
    {
      method: 'get',
      path: '/api/v1/career-roadmap/tracks/:trackId/workspace',
      summary: 'Get full roadmap DAG, critical path, velocity check-ins, and proof artifacts',
      tags: ['Career Roadmap'],
      requiresAuth: true,
      responses: { '200': { description: 'Roadmap track workspace' } },
    },
    {
      method: 'get',
      path: '/api/v1/career-roadmap/tracks/:trackId/simulate',
      summary: 'Simulate completion timeline across weekly study hour commitments',
      tags: ['Career Roadmap'],
      requiresAuth: true,
      responses: { '200': { description: 'What-if timeline simulation' } },
    },
  ]);

  router.get('/tracks', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const tracks = deps.roadmapService.listTracks(principal);
      res.json(okEnvelope(tracks, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/tracks',
    validateRequest({ body: CreateTrackInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateTrackInputSchema>>(req);
        const workspace = deps.roadmapService.createTrack(principal, body);
        res.status(201).json(okEnvelope(workspace, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/tracks/:trackId',
    validateRequest({ body: UpdateTrackInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateTrackInputSchema>>(req);
        const updated = deps.roadmapService.updateTrack(
          principal,
          String(req.params.trackId),
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/tracks/:trackId/workspace', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const workspace = deps.roadmapService.getTrackWorkspace(
        principal,
        String(req.params.trackId)
      );
      res.json(okEnvelope(workspace, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/tracks/:trackId/nodes',
    validateRequest({ body: AddRoadmapNodeInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddRoadmapNodeInputSchema>>(req);
        const node = deps.roadmapService.addNode(principal, String(req.params.trackId), body);
        res.status(201).json(okEnvelope(node, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/nodes/:nodeId',
    validateRequest({ body: UpdateRoadmapNodeInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateRoadmapNodeInputSchema>>(req);
        const result = deps.roadmapService.updateNode(principal, String(req.params.nodeId), body);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/tracks/:trackId/checkins',
    validateRequest({ body: LogWeeklyCheckinInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof LogWeeklyCheckinInputSchema>>(req);
        const result = deps.roadmapService.logWeeklyCheckin(
          principal,
          String(req.params.trackId),
          body
        );
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/tracks/:trackId/artifacts',
    validateRequest({ body: CreateArtifactInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateArtifactInputSchema>>(req);
        const result = deps.roadmapService.addArtifact(
          principal,
          String(req.params.trackId),
          body
        );
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/tracks/:trackId/simulate',
    validateRequest({ query: SimulateTrackQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof SimulateTrackQuerySchema>>(req);
        const result = deps.roadmapService.simulateTrackPacing(
          principal,
          String(req.params.trackId),
          query.weeklyHours
        );
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/tracks/:trackId/export.md', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const md = deps.roadmapService.exportTrackMarkdown(
        principal,
        String(req.params.trackId)
      );
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.send(md);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
