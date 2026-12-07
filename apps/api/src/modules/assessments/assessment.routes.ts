import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { AssessmentScorecardService } from './assessment.service.js';
import {
  AssignAssessmentSchema,
  CreateAssessmentTemplateSchema,
  GradeAssessmentSchema,
  HiringScorecardInputSchema,
} from './assessment.types.js';

const SubmitWorkSchema = z.object({
  submissionUrl: z.string().url(),
  submissionNotes: z.string().max(3000).optional(),
});

export function createAssessmentsRouter(
  deps: {
    assessmentService: AssessmentScorecardService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry,
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/assessments/templates',
      summary: 'Create a weighted coding or take-home assessment template',
      tags: ['Assessments'],
      requiresAuth: true,
      responses: { '201': { description: 'Template created' } },
    },
    {
      method: 'post',
      path: '/api/v1/assessments/scorecards',
      summary: 'Submit hiring committee scorecard for an application',
      tags: ['Assessments'],
      requiresAuth: true,
      responses: { '201': { description: 'Scorecard recorded' } },
    },
  ]);

  router.post('/templates', validateRequest({ body: CreateAssessmentTemplateSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof CreateAssessmentTemplateSchema._type>(req);
      const created = deps.assessmentService.createTemplate(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/assign', validateRequest({ body: AssignAssessmentSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof AssignAssessmentSchema._type>(req);
      const created = deps.assessmentService.assignToCandidate(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/submit', validateRequest({ body: SubmitWorkSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof SubmitWorkSchema._type>(req);
      const updated = deps.assessmentService.submitWork(
        principal,
        String(req.params.id),
        body.submissionUrl,
        body.submissionNotes,
      );
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/grade', validateRequest({ body: GradeAssessmentSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof GradeAssessmentSchema._type>(req);
      const updated = deps.assessmentService.gradeSubmission(
        principal,
        String(req.params.id),
        body.criterionScores,
      );
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/scorecards', validateRequest({ body: HiringScorecardInputSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof HiringScorecardInputSchema._type>(req);
      const created = deps.assessmentService.submitHiringScorecard(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/scorecards/:applicationId/consensus', (req, res) => {
    const summary = deps.assessmentService.computeCommitteeConsensus(String(req.params.applicationId));
    res.json(okEnvelope(summary, undefined, getRequestId(req, res)));
  });

  return router;
}
