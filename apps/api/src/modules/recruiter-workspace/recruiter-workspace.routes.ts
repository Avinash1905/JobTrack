import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { RecruiterWorkspaceService } from './recruiter-workspace.service.js';
import {
  AddPipelineCandidateInputSchema,
  BatchMoveCandidatesInputSchema,
  CreateOfferApprovalInputSchema,
  CreateRequisitionInputSchema,
  DecideOfferInputSchema,
  FinalizeCalibrationInputSchema,
  ListRequisitionsQuerySchema,
  MoveCandidateStageInputSchema,
  PIPELINE_STAGES,
  SubmitPanelScorecardInputSchema,
  UpdateRequisitionInputSchema,
} from './recruiter-workspace.types.js';

export function createRecruiterWorkspaceRouter(
  deps: {
    recruiterService: RecruiterWorkspaceService;
    authenticate: RequestHandler;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/recruiter-workspace/requisitions',
      summary: 'List hiring requisitions with priority and department filters',
      tags: ['Recruiter Workspace'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated requisitions list' } },
    },
    {
      method: 'post',
      path: '/api/v1/recruiter-workspace/requisitions',
      summary: 'Create a new hiring requisition with comp band and SLA policy',
      tags: ['Recruiter Workspace'],
      requiresAuth: true,
      responses: { '201': { description: 'Requisition created' } },
    },
    {
      method: 'post',
      path: '/api/v1/recruiter-workspace/candidates',
      summary: 'Add candidate into requisition pipeline with SLA deadline',
      tags: ['Recruiter Workspace'],
      requiresAuth: true,
      responses: { '201': { description: 'Candidate added to pipeline' } },
    },
    {
      method: 'post',
      path: '/api/v1/recruiter-workspace/scorecards',
      summary: 'Submit hiring panel scorecard and auto-update committee calibration',
      tags: ['Recruiter Workspace'],
      requiresAuth: true,
      responses: { '201': { description: 'Scorecard submitted' } },
    },
    {
      method: 'get',
      path: '/api/v1/recruiter-workspace/requisitions/:id/analytics',
      summary: 'Compute shortlist ranking, funnel bottlenecks, source ROI, and TTF forecast',
      tags: ['Recruiter Workspace'],
      requiresAuth: true,
      responses: { '200': { description: 'Requisition analytics report' } },
    },
  ]);

  router.get(
    '/requisitions',
    validateRequest({ query: ListRequisitionsQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListRequisitionsQuerySchema>>(req);
        const result = deps.recruiterService.listRequisitions(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/requisitions',
    validateRequest({ body: CreateRequisitionInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateRequisitionInputSchema>>(req);
        const created = deps.recruiterService.createRequisition(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/requisitions/:id',
    validateRequest({ body: UpdateRequisitionInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateRequisitionInputSchema>>(req);
        const updated = deps.recruiterService.updateRequisition(
          principal,
          String(req.params.id),
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/requisitions/:id/candidates',
    validateRequest({
      query: z.object({ stage: z.enum(PIPELINE_STAGES).optional() }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { stage?: (typeof PIPELINE_STAGES)[number] }>(req);
        const items = deps.recruiterService.listPipelineCandidates(
          principal,
          String(req.params.id),
          query.stage
        );
        res.json(okEnvelope(items, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/candidates',
    validateRequest({ body: AddPipelineCandidateInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddPipelineCandidateInputSchema>>(req);
        const created = deps.recruiterService.addCandidateToPipeline(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/candidates/:id/move',
    validateRequest({ body: MoveCandidateStageInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof MoveCandidateStageInputSchema>>(req);
        const updated = deps.recruiterService.moveCandidateStage(
          principal,
          String(req.params.id),
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/candidates/batch-move',
    validateRequest({ body: BatchMoveCandidatesInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof BatchMoveCandidatesInputSchema>>(req);
        const result = deps.recruiterService.batchMoveCandidates(principal, body);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/scorecards',
    validateRequest({ body: SubmitPanelScorecardInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof SubmitPanelScorecardInputSchema>>(req);
        const result = deps.recruiterService.submitPanelScorecard(principal, body);
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/calibration/:requisitionId/:candidateId', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const report = deps.recruiterService.getCandidateCalibration(
        principal,
        String(req.params.requisitionId),
        String(req.params.candidateId)
      );
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/calibration/:requisitionId/:candidateId/finalize',
    validateRequest({ body: FinalizeCalibrationInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof FinalizeCalibrationInputSchema>>(req);
        const result = deps.recruiterService.finalizeCalibration(
          principal,
          String(req.params.requisitionId),
          String(req.params.candidateId),
          body
        );
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/sla-alerts/scan', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const requisitionId =
        typeof req.query.requisitionId === 'string' ? req.query.requisitionId : undefined;
      const result = deps.recruiterService.scanAndRecordSlaAlerts(principal, requisitionId);
      res.json(okEnvelope(result, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/offers',
    validateRequest({ body: CreateOfferApprovalInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateOfferApprovalInputSchema>>(req);
        const created = deps.recruiterService.createOfferApproval(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/offers/:offerId/decision',
    validateRequest({ body: DecideOfferInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof DecideOfferInputSchema>>(req);
        const updated = deps.recruiterService.decideOfferApproval(
          principal,
          String(req.params.offerId),
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/requisitions/:id/analytics', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const report = deps.recruiterService.getRequisitionAnalytics(
        principal,
        String(req.params.id)
      );
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/requisitions/:id/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const csv = deps.recruiterService.exportRequisitionCsv(principal, String(req.params.id));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
