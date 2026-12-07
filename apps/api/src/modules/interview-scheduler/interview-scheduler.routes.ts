import { Router, type NextFunction, type Request, type Response } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { InterviewSchedulerService } from './interview-scheduler.service.js';
import {
  CreateAvailabilityBodySchema,
  CreateBlackoutBodySchema,
  CreateLoopBodySchema,
  CreateSessionBodySchema,
  FindSlotsBodySchema,
  IdParamSchema,
  TogglePrepTaskBodySchema,
  UpdateSessionBodySchema,
  UpsertDebriefBodySchema,
  type CreateAvailabilityBody,
  type CreateBlackoutBody,
  type CreateLoopBody,
  type CreateSessionBody,
  type FindSlotsBody,
  type TogglePrepTaskBody,
  type UpdateSessionBody,
  type UpsertDebriefBody,
} from './interview-scheduler.types.js';

export interface InterviewSchedulerRouterDeps {
  db: DatabaseConnection;
  authenticate: (req: Request, res: Response, next: NextFunction) => void;
}

export function createInterviewSchedulerRouter(
  deps: InterviewSchedulerRouterDeps,
  registry: OpenApiRegistry
): Router {
  const router = Router();
  const service = new InterviewSchedulerService(deps.db);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/interview-scheduler/availability',
      summary: 'List recurring candidate interview availability windows',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Availability windows' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-scheduler/availability',
      summary: 'Create recurring availability window with buffer and daily cap',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '201': { description: 'Availability window created' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-scheduler/blackouts',
      summary: 'List candidate blackout/unavailable intervals',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Blackout blocks' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-scheduler/blackouts',
      summary: 'Create blackout interval',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '201': { description: 'Blackout created' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-scheduler/loops',
      summary: 'List interview loops and scheduled sessions',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Interview loops with nested sessions' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-scheduler/loops',
      summary: 'Create an interview loop container',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '201': { description: 'Interview loop created' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-scheduler/sessions',
      summary: 'Schedule an interview session with conflict, buffer, and fatigue validation',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '201': { description: 'Session scheduled with auto prep tasks' } },
    },
    {
      method: 'patch',
      path: '/api/v1/interview-scheduler/sessions/:id',
      summary: 'Reschedule or update interview session status',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Session updated' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-scheduler/slots/find',
      summary: 'Compute conflict-free optimal interview slots honoring buffers and daily caps',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Optimal slot suggestions' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-scheduler/prep-tasks',
      summary: 'List generated interview preparation tasks',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Prep tasks list' } },
    },
    {
      method: 'patch',
      path: '/api/v1/interview-scheduler/prep-tasks/:id',
      summary: 'Toggle prep task completion status',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Prep task updated' } },
    },
    {
      method: 'put',
      path: '/api/v1/interview-scheduler/sessions/:id/debrief',
      summary: 'Record post-interview debrief scorecard and perceived signal',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Debrief saved' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-scheduler/analytics',
      summary: 'Get daily interview load and outcome signal analytics',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'Scheduler analytics' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-scheduler/export.ics',
      summary: 'Export scheduled interviews as RFC 5545 iCalendar feed',
      tags: ['InterviewScheduler'],
      requiresAuth: true,
      responses: { '200': { description: 'iCalendar .ics file' } },
    },
  ]);

  router.use(deps.authenticate);

  router.get('/availability', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listAvailability(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/availability',
    validateRequest({ body: CreateAvailabilityBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateAvailabilityBody>(req);
      res.status(201).json(okEnvelope(service.createAvailability(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/blackouts', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listBlackouts(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/blackouts',
    validateRequest({ body: CreateBlackoutBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateBlackoutBody>(req);
      res.status(201).json(okEnvelope(service.createBlackout(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/loops', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listLoops(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/loops',
    validateRequest({ body: CreateLoopBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateLoopBody>(req);
      res.status(201).json(okEnvelope(service.createLoop(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/sessions',
    validateRequest({ body: CreateSessionBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateSessionBody>(req);
      res.status(201).json(okEnvelope(service.createSession(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/sessions/:id',
    validateRequest({ params: IdParamSchema, body: UpdateSessionBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<UpdateSessionBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.updateSession(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/slots/find',
    validateRequest({ body: FindSlotsBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<FindSlotsBody>(req);
      res.json(okEnvelope(service.findSlots(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/prep-tasks', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listPrepTasks(principal), undefined, getRequestId(req, res)));
  });

  router.patch(
    '/prep-tasks/:id',
    validateRequest({ params: IdParamSchema, body: TogglePrepTaskBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<TogglePrepTaskBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.togglePrepTask(principal, params.id, body.isCompleted), undefined, getRequestId(req, res)));
    }
  );

  router.put(
    '/sessions/:id/debrief',
    validateRequest({ params: IdParamSchema, body: UpsertDebriefBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<UpsertDebriefBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.upsertDebrief(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/analytics', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getAnalytics(principal), undefined, getRequestId(req, res)));
  });

  router.get('/export.ics', (req, res) => {
    const principal = requirePrincipal(req);
    const ics = service.exportIcsFeed(principal);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="jobtrack-interviews.ics"');
    res.send(ics);
  });

  router.get(
    '/loops/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.getLoopDetail(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/availability/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteAvailability(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/blackouts/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteBlackout(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get('/digest', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getUpcomingReadinessDigest(principal), undefined, getRequestId(req, res)));
  });

  router.post('/slots/cross-timezone', (req, res) => {
    requirePrincipal(req);
    const cand = typeof req.body?.candidateOffsetHours === 'number' ? req.body.candidateOffsetHours : -8;
    const interviewer = typeof req.body?.interviewerOffsetHours === 'number' ? req.body.interviewerOffsetHours : -5;
    res.json(
      okEnvelope(
        service.suggestCrossTimezoneOverlap({
          candidateOffsetHours: cand,
          interviewerOffsetHours: interviewer,
        }),
        undefined,
        getRequestId(req, res)
      )
    );
  });

  return router;
}
