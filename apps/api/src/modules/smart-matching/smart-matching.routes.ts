import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { SmartMatchingService } from './smart-matching.service.js';
import {
  CompareProfilesForJobInputSchema,
  CreateMatchAlertRuleInputSchema,
  CreateMatchProfileInputSchema,
  RecordMatchFeedbackInputSchema,
  SaveWeightPresetInputSchema,
  ScoreBatchJobsInputSchema,
} from './smart-matching.types.js';

export function createSmartMatchingRouter(
  deps: {
    matchingService: SmartMatchingService;
    authenticate: RequestHandler;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/smart-matching/profiles',
      summary: 'List candidate smart-matching profiles and custom weight vectors',
      tags: ['Smart Matching'],
      requiresAuth: true,
      responses: { '200': { description: 'Candidate matching profiles' } },
    },
    {
      method: 'post',
      path: '/api/v1/smart-matching/profiles',
      summary: 'Create a candidate matching profile with skills, comp floor, and weights',
      tags: ['Smart Matching'],
      requiresAuth: true,
      responses: { '201': { description: 'Matching profile created' } },
    },
    {
      method: 'post',
      path: '/api/v1/smart-matching/score-batch',
      summary: 'Score a batch of job descriptions using hybrid multi-factor matching',
      tags: ['Smart Matching'],
      requiresAuth: true,
      responses: { '200': { description: 'Ranked job evaluations' } },
    },
    {
      method: 'get',
      path: '/api/v1/smart-matching/profiles/:profileId/recommend',
      summary: 'Rank open jobs in the database against a candidate matching profile',
      tags: ['Smart Matching'],
      requiresAuth: true,
      responses: { '200': { description: 'Ranked open job recommendations' } },
    },
  ]);

  router.get('/profiles', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const profiles = deps.matchingService.listProfiles(principal);
      res.json(okEnvelope(profiles, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/profiles',
    validateRequest({ body: CreateMatchProfileInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateMatchProfileInputSchema>>(req);
        const created = deps.matchingService.createProfile(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/score-batch',
    validateRequest({ body: ScoreBatchJobsInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof ScoreBatchJobsInputSchema>>(req);
        const results = deps.matchingService.scoreJobBatch(principal, body);
        res.json(okEnvelope(results, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/profiles/:profileId/recommend', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const limit = Number(req.query.limit ?? 25);
      const ranked = deps.matchingService.rankOpenJobsFromCatalog(
        principal,
        String(req.params.profileId),
        Number.isFinite(limit) ? limit : 25
      );
      res.json(okEnvelope(ranked, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/feedback',
    validateRequest({ body: RecordMatchFeedbackInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof RecordMatchFeedbackInputSchema>>(req);
        const saved = deps.matchingService.recordFeedback(principal, body);
        res.status(201).json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/profiles/:profileId/calibration', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const report = deps.matchingService.getCalibrationInsights(
        principal,
        String(req.params.profileId)
      );
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/evaluations', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const profileId =
        typeof req.query.profileId === 'string' ? req.query.profileId : undefined;
      const evals = deps.matchingService.listRecentEvaluations(principal, profileId);
      res.json(okEnvelope(evals, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const profileId =
        typeof req.query.profileId === 'string' ? req.query.profileId : undefined;
      const csv = deps.matchingService.exportEvaluationsCsv(principal, profileId);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/compare-profiles',
    validateRequest({ body: CompareProfilesForJobInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CompareProfilesForJobInputSchema>>(req);
        const comparison = deps.matchingService.compareProfiles(principal, body);
        res.json(okEnvelope(comparison, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/alert-rules', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const rules = deps.matchingService.listAlertRules(principal);
      res.json(okEnvelope(rules, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/alert-rules',
    validateRequest({ body: CreateMatchAlertRuleInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateMatchAlertRuleInputSchema>>(req);
        const created = deps.matchingService.createAlertRule(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/presets',
    validateRequest({ body: SaveWeightPresetInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof SaveWeightPresetInputSchema>>(req);
        const saved = deps.matchingService.saveWeightPreset(principal, body);
        res.status(201).json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/analytics/quality', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const quality = deps.matchingService.getQualityTelemetry(principal);
      res.json(okEnvelope(quality, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
