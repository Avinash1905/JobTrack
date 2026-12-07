import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { MatchingEngineService } from './matching.engine.js';

export function createMatchingRouter(
  deps: {
    matchingService: MatchingEngineService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/matching/analyze-resume',
      summary: 'Analyze resume ATS compatibility, action verbs, and metrics',
      tags: ['AI Matching'],
      requiresAuth: true,
      responses: { '200': { description: 'ATS analysis report' } },
    },
    {
      method: 'post',
      path: '/api/v1/matching/match-job',
      summary: 'Score resume against job description and identify missing keywords',
      tags: ['AI Matching'],
      requiresAuth: true,
      responses: { '200': { description: 'Job match report' } },
    },
    {
      method: 'get',
      path: '/api/v1/matching/recommend-jobs/:resumeId',
      summary: 'Rank open jobs against a candidate resume',
      tags: ['AI Matching'],
      requiresAuth: true,
      responses: { '200': { description: 'Ranked job recommendations' } },
    },
  ]);

  router.post(
    '/analyze-resume',
    requirePermission(deps.rbacService, 'matching:run'),
    validateRequest({ body: z.object({ resumeText: z.string().min(10).max(50000) }) }),
    async (req, res, next) => {
      try {
        const { body } = getValidated<{ resumeText: string }>(req);
        const report = await deps.matchingService.analyzeResume(body.resumeText);
        res.json(okEnvelope(report, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/match-job',
    requirePermission(deps.rbacService, 'matching:run'),
    validateRequest({
      body: z.object({
        resumeText: z.string().min(10).max(50000),
        jobDescription: z.string().min(10).max(50000),
        requiredSkills: z.array(z.string()).optional(),
      }),
    }),
    (req, res) => {
      const { body } = getValidated<{
        resumeText: string;
        jobDescription: string;
        requiredSkills?: string[];
      }>(req);
      const report = deps.matchingService.matchResumeToJob(
        body.resumeText,
        body.jobDescription,
        body.requiredSkills
      );
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/recommend-jobs/:resumeId',
    requirePermission(deps.rbacService, 'matching:run'),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const limit = Number(req.query.limit ?? 10);
        const recs = deps.matchingService.recommendJobsForResume(
          principal,
          String(req.params.resumeId),
          limit
        );
        res.json(okEnvelope(recs, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
