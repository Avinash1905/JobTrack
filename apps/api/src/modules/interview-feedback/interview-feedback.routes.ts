import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { InterviewFeedbackService } from './interview-feedback.service.js';
import {
  CompetencyRatingInputSchema,
  CreateCalibrationSessionSchema,
  CreateRubricTemplateSchema,
  CreateScorecardPacketSchema,
  FinalizeConsensusDecisionSchema,
  ListPacketsQuerySchema,
  RecommendationSchema,
  UpdateScorecardPacketSchema,
} from './interview-feedback.types.js';

const ConsensusQuerySchema = z.object({
  candidateName: z.string().trim().min(1),
  roleTitle: z.string().optional(),
});

const LintDraftSchema = z.object({
  strengthsSummary: z.string().default(''),
  concernsSummary: z.string().default(''),
  evidenceQuotes: z.array(z.string()).default([]),
  recommendation: RecommendationSchema,
  ratings: z.array(CompetencyRatingInputSchema).min(1),
});

export function createInterviewFeedbackRouter(
  deps: {
    db: DatabaseConnection;
    service?: InterviewFeedbackService;
    authenticate?: RequestHandler;
  },
  registry?: OpenApiRegistry
): Router {
  const router = Router();
  const service = deps.service ?? new InterviewFeedbackService(deps.db);
  if (deps.authenticate) {
    router.use(deps.authenticate);
  }

  registry?.registerMany([
    {
      method: 'get',
      path: '/api/v1/interview-feedback/rubrics',
      summary: 'List structured interview rubric templates',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '200': { description: 'Rubric templates' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-feedback/rubrics',
      summary: 'Create a structured competency rubric template',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '201': { description: 'Rubric created' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-feedback/packets',
      summary: 'List scorecard packets with optional blind-review redaction',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated scorecard packets' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-feedback/packets',
      summary: 'Submit structured interview scorecard with bias & evidence linter',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '201': { description: 'Scorecard submitted' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-feedback/consensus',
      summary: 'Analyze panel consensus, agreement index, and debrief packet markdown',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '200': { description: 'Consensus packet' } },
    },
    {
      method: 'post',
      path: '/api/v1/interview-feedback/consensus/decide',
      summary: 'Record final hiring committee consensus decision',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '201': { description: 'Consensus recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/interview-feedback/calibration',
      summary: 'Compute interviewer harshness z-scores and calibration drift metrics',
      tags: ['Interview Feedback'],
      requiresAuth: true,
      responses: { '200': { description: 'Calibration analytics' } },
    },
  ]);

  router.get('/rubrics', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.listRubricTemplates(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/rubrics',
    validateRequest({ body: CreateRubricTemplateSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateRubricTemplateSchema>>(req);
        const created = service.createRubricTemplate(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/packets',
    validateRequest({ query: ListPacketsQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListPacketsQuerySchema>>(req);
        const result = service.listScorecardPackets(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/packets',
    validateRequest({ body: CreateScorecardPacketSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateScorecardPacketSchema>>(req);
        const created = service.submitScorecardPacket(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/packets/:id',
    validateRequest({ body: UpdateScorecardPacketSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateScorecardPacketSchema>>(req);
        const updated = service.updateScorecardPacket(principal, String(req.params.id ?? ''), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/packets/:id', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      service.deleteScorecardPacket(principal, String(req.params.id ?? ''));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/lint-draft',
    validateRequest({ body: LintDraftSchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof LintDraftSchema>>(req);
        const result = service.lintDraftFeedback(body);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/consensus',
    validateRequest({ query: ConsensusQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ConsensusQuerySchema>>(req);
        const bundle = service.getCandidateConsensus(principal, query.candidateName, query.roleTitle);
        res.json(okEnvelope(bundle, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/consensus/debrief.md',
    validateRequest({ query: ConsensusQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ConsensusQuerySchema>>(req);
        const bundle = service.getCandidateConsensus(principal, query.candidateName, query.roleTitle);
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="hiring-committee-debrief.md"');
        res.send(bundle.debriefMarkdown);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/consensus/decide',
    validateRequest({ body: FinalizeConsensusDecisionSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof FinalizeConsensusDecisionSchema>>(req);
        const decision = service.finalizeConsensusDecision(principal, body);
        res.status(201).json(okEnvelope(decision, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/calibration', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const data = service.getCalibrationAnalytics(principal);
      res.json(okEnvelope(data, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/calibration/sessions',
    validateRequest({ body: CreateCalibrationSessionSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateCalibrationSessionSchema>>(req);
        const created = service.createCalibrationSession(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const csv = service.exportScorecardsCsv(principal);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="interview-scorecards.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
