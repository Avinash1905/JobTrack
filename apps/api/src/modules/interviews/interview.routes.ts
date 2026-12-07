import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { InterviewService } from './interview.service.js';
import {
  CreateInterviewInputSchema,
  MockEvaluationInputSchema,
  PrepQuestionInputSchema,
  StarStoryInputSchema,
  UpdateInterviewInputSchema,
} from './interview.types.js';

export function createInterviewsRouter(
  deps: {
    interviewService: InterviewService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/interviews',
      summary: 'List scheduled interviews',
      tags: ['Interviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Interview list' } },
    },
    {
      method: 'post',
      path: '/api/v1/interviews',
      summary: 'Schedule an interview with conflict detection',
      tags: ['Interviews'],
      requiresAuth: true,
      responses: { '201': { description: 'Interview scheduled' }, '409': { description: 'Time conflict' } },
    },
    {
      method: 'get',
      path: '/api/v1/interviews/calendar.ics',
      summary: 'Export interview schedule as RFC-5545 ICS calendar',
      tags: ['Interviews'],
      requiresAuth: true,
      responses: { '200': { description: 'iCalendar feed' } },
    },
  ]);

  router.get('/calendar.ics', requirePermission(deps.rbacService, 'interview:read'), (req, res) => {
    const principal = requirePrincipal(req);
    const ics = deps.interviewService.exportIcs(principal);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="jobtrack-interviews.ics"');
    res.send(ics);
  });

  router.get('/questions', requirePermission(deps.rbacService, 'interview:read'), (req, res) => {
    const result = deps.interviewService.listPrepQuestions({
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      difficulty: typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined,
      page: Number(req.query.page ?? 1),
      pageSize: Number(req.query.pageSize ?? 25),
    });
    res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
  });

  router.post(
    '/questions',
    requirePermission(deps.rbacService, 'interview:write'),
    validateRequest({ body: PrepQuestionInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof PrepQuestionInputSchema>>(req);
      const created = deps.interviewService.addPrepQuestion(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.post('/questions/:id/practice', requirePermission(deps.rbacService, 'interview:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const updated = deps.interviewService.recordQuestionPractice(principal, String(req.params.id));
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/stories', requirePermission(deps.rbacService, 'interview:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.interviewService.listStarStories(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/stories',
    requirePermission(deps.rbacService, 'interview:write'),
    validateRequest({ body: StarStoryInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof StarStoryInputSchema>>(req);
      const created = deps.interviewService.createStarStory(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.get('/mock-rubrics', requirePermission(deps.rbacService, 'interview:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.interviewService.getMockSummary(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/mock-rubrics',
    requirePermission(deps.rbacService, 'interview:write'),
    validateRequest({ body: MockEvaluationInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof MockEvaluationInputSchema>>(req);
      const created = deps.interviewService.recordMockEvaluation(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.get('/', requirePermission(deps.rbacService, 'interview:read'), (req, res) => {
    const principal = requirePrincipal(req);
    const result = deps.interviewService.listInterviews(principal, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      page: Number(req.query.page ?? 1),
      pageSize: Number(req.query.pageSize ?? 25),
    });
    res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
  });

  router.post(
    '/',
    requirePermission(deps.rbacService, 'interview:write'),
    validateRequest({ body: CreateInterviewInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateInterviewInputSchema>>(req);
        const created = deps.interviewService.scheduleInterview(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id',
    requirePermission(deps.rbacService, 'interview:write'),
    validateRequest({ body: UpdateInterviewInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateInterviewInputSchema>>(req);
        const updated = deps.interviewService.updateInterview(principal, String(req.params.id), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id/ics', requirePermission(deps.rbacService, 'interview:read'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const ics = deps.interviewService.exportIcs(principal, String(req.params.id));
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.send(ics);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', requirePermission(deps.rbacService, 'interview:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      deps.interviewService.deleteInterview(principal, String(req.params.id));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
