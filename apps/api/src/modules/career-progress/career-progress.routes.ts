import { Router } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { CareerProgressService } from './career-progress.service.js';
import {
  createCheckinSchema,
  createMilestoneSchema,
  createTrackSchema,
  logActivitySchema,
  milestoneIdParamSchema,
  trackIdParamSchema,
  updateMilestoneSchema,
  updateTrackSchema,
  upsertCompetencySchema,
  type CreateCheckinBody,
  type CreateMilestoneBody,
  type CreateTrackBody,
  type LogActivityBody,
  type UpdateMilestoneBody,
  type UpdateTrackBody,
  type UpsertCompetencyBody,
} from './career-progress.types.js';

export function createCareerProgressRouter(
  deps: {
    careerProgressService: CareerProgressService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/career-progress/tracks',
      summary: 'List all career progression tracks with milestone and XP summaries',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Career tracks list' } },
    },
    {
      method: 'post',
      path: '/api/v1/career-progress/tracks',
      summary: 'Create a new career progression track and seed level competency benchmarks',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '201': { description: 'Track created' } },
    },
    {
      method: 'get',
      path: '/api/v1/career-progress/tracks/:trackId',
      summary: 'Get full track dashboard including readiness score, gaps, milestones, and velocity',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Track dashboard' } },
    },
    {
      method: 'patch',
      path: '/api/v1/career-progress/tracks/:trackId',
      summary: 'Update career track targets, status, or weekly hour budget',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Track updated' } },
    },
    {
      method: 'put',
      path: '/api/v1/career-progress/tracks/:trackId/competencies',
      summary: 'Upsert a competency assessment score and recalculate readiness snapshot',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Competency saved' } },
    },
    {
      method: 'post',
      path: '/api/v1/career-progress/tracks/:trackId/milestones',
      summary: 'Add a weighted career milestone with optional prerequisite dependency',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '201': { description: 'Milestone created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/career-progress/tracks/:trackId/milestones/:milestoneId',
      summary: 'Update milestone progress, evidence URL, or status',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Milestone updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/career-progress/tracks/:trackId/milestones/:milestoneId',
      summary: 'Delete a milestone from a career track',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Milestone deleted' } },
    },
    {
      method: 'post',
      path: '/api/v1/career-progress/tracks/:trackId/activities',
      summary: 'Log a career preparation activity with streak-multiplied XP',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '201': { description: 'Activity logged' } },
    },
    {
      method: 'post',
      path: '/api/v1/career-progress/tracks/:trackId/checkins',
      summary: 'Record a mentor or self-reflection progress check-in',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '201': { description: 'Check-in recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/career-progress/tracks/:trackId/export.md',
      summary: 'Export career track readiness report in Markdown format',
      tags: ['Career Progress'],
      requiresAuth: true,
      responses: { '200': { description: 'Markdown report' } },
    },
  ]);

  router.get('/tracks', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.careerProgressService.listTracks(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/tracks',
    validateRequest({ body: createTrackSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateTrackBody>(req);
        const data = deps.careerProgressService.createTrack(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/tracks/:trackId',
    validateRequest({ params: trackIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { trackId: string }>(req);
        const data = deps.careerProgressService.getTrackDashboard(principal, params.trackId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/tracks/:trackId',
    validateRequest({ params: trackIdParamSchema, body: updateTrackSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<UpdateTrackBody, unknown, { trackId: string }>(req);
        const data = deps.careerProgressService.updateTrack(principal, params.trackId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/tracks/:trackId/competencies',
    validateRequest({ params: trackIdParamSchema, body: upsertCompetencySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<UpsertCompetencyBody, unknown, { trackId: string }>(req);
        const data = deps.careerProgressService.upsertCompetency(principal, params.trackId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/tracks/:trackId/milestones',
    validateRequest({ params: trackIdParamSchema, body: createMilestoneSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<CreateMilestoneBody, unknown, { trackId: string }>(req);
        const data = deps.careerProgressService.createMilestone(principal, params.trackId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/tracks/:trackId/milestones/:milestoneId',
    validateRequest({ params: milestoneIdParamSchema, body: updateMilestoneSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          UpdateMilestoneBody,
          unknown,
          { trackId: string; milestoneId: string }
        >(req);
        const data = deps.careerProgressService.updateMilestone(
          principal,
          params.trackId,
          params.milestoneId,
          body
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/tracks/:trackId/milestones/:milestoneId',
    validateRequest({ params: milestoneIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { trackId: string; milestoneId: string }>(req);
        const data = deps.careerProgressService.deleteMilestone(
          principal,
          params.trackId,
          params.milestoneId
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/tracks/:trackId/activities',
    validateRequest({ params: trackIdParamSchema, body: logActivitySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<LogActivityBody, unknown, { trackId: string }>(req);
        const data = deps.careerProgressService.logActivity(principal, params.trackId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/tracks/:trackId/checkins',
    validateRequest({ params: trackIdParamSchema, body: createCheckinSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<CreateCheckinBody, unknown, { trackId: string }>(req);
        const data = deps.careerProgressService.createCheckin(principal, params.trackId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/tracks/:trackId/export.md',
    validateRequest({ params: trackIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { trackId: string }>(req);
        const md = deps.careerProgressService.exportTrackMarkdown(principal, params.trackId);
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.send(md);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
