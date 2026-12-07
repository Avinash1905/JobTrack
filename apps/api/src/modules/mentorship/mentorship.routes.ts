import { Router } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { MentorshipService } from './mentorship.service.js';
import {
  FeedbackResolutionSchema,
  FeedbackThreadInputSchema,
  MentorCheckinReviewSchema,
  MentorshipLinkInputSchema,
  MentorshipStatusUpdateSchema,
  WeeklyCheckinInputSchema,
} from './mentorship.types.js';

export function createMentorshipRouter(
  deps: {
    mentorshipService: MentorshipService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry,
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/mentorship/links',
      summary: 'List mentor and mentee collaboration pairings',
      tags: ['Mentorship'],
      requiresAuth: true,
      responses: { '200': { description: 'Mentorship pairings list' } },
    },
    {
      method: 'post',
      path: '/api/v1/mentorship/feedback',
      summary: 'Leave structured feedback on a resume, application, or STAR story',
      tags: ['Mentorship'],
      requiresAuth: true,
      responses: { '201': { description: 'Feedback thread created' } },
    },
  ]);

  router.get('/links', (req, res) => {
    const principal = requirePrincipal(req);
    const items = deps.mentorshipService.listMyMentorships(principal);
    res.json(okEnvelope(items, undefined, getRequestId(req, res)));
  });

  router.post('/links', validateRequest({ body: MentorshipLinkInputSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof MentorshipLinkInputSchema._type>(req);
      const created = deps.mentorshipService.createPair(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/links/:id', validateRequest({ body: MentorshipStatusUpdateSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof MentorshipStatusUpdateSchema._type>(req);
      const updated = deps.mentorshipService.updatePairStatus(principal, String(req.params.id), body);
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/feedback', validateRequest({ body: FeedbackThreadInputSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof FeedbackThreadInputSchema._type>(req);
      const created = deps.mentorshipService.addFeedbackThread(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/feedback/:targetType/:targetId', (req, res) => {
    const items = deps.mentorshipService.listTargetFeedback(
      String(req.params.targetType),
      String(req.params.targetId),
    );
    res.json(okEnvelope(items, undefined, getRequestId(req, res)));
  });

  router.patch('/feedback/:id', validateRequest({ body: FeedbackResolutionSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof FeedbackResolutionSchema._type>(req);
      const updated = deps.mentorshipService.resolveFeedbackThread(principal, String(req.params.id), body);
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/links/:id/checkins', validateRequest({ body: WeeklyCheckinInputSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof WeeklyCheckinInputSchema._type>(req);
      const created = deps.mentorshipService.submitWeeklyCheckin(principal, String(req.params.id), body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/links/:id/checkins', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const items = deps.mentorshipService.listCheckins(principal, String(req.params.id));
      res.json(okEnvelope(items, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/checkins/:id/review', validateRequest({ body: MentorCheckinReviewSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof MentorCheckinReviewSchema._type>(req);
      const updated = deps.mentorshipService.reviewWeeklyCheckin(
        principal,
        String(req.params.id),
        body.mentorFeedback,
      );
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
