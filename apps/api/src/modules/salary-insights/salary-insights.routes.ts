import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { SalaryInsightsService } from './salary-insights.service.js';
import {
  BenchmarkQuerySchema,
  CreateBenchmarkInputSchema,
  CreateOfferInputSchema,
  EquityScenarioInputSchema,
  GeneratePlaybookInputSchema,
  UpdateOfferInputSchema,
} from './salary-insights.types.js';

export function createSalaryInsightsRouter(
  deps: {
    db: DatabaseConnection;
    service?: SalaryInsightsService;
    authenticate?: RequestHandler;
  },
  registry?: OpenApiRegistry
): Router {
  const router = Router();
  const service = deps.service ?? new SalaryInsightsService(deps.db);
  if (deps.authenticate) {
    router.use(deps.authenticate);
  }

  registry?.registerMany([
    {
      method: 'get',
      path: '/api/v1/salary-insights/benchmarks',
      summary: 'Estimate P25/P50/P75/P90 base and total compensation by role, geo, tier, and skills',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '200': { description: 'Market benchmark bands' } },
    },
    {
      method: 'post',
      path: '/api/v1/salary-insights/benchmarks',
      summary: 'Submit verified market compensation data point',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '201': { description: 'Benchmark saved' } },
    },
    {
      method: 'get',
      path: '/api/v1/salary-insights/offers',
      summary: 'List tracked user offers with 4-year total comp and COLA-adjusted purchasing power',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '200': { description: 'Tracked offers' } },
    },
    {
      method: 'post',
      path: '/api/v1/salary-insights/offers',
      summary: 'Create tracked offer and compute vesting schedule & market percentile',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '201': { description: 'Offer created' } },
    },
    {
      method: 'post',
      path: '/api/v1/salary-insights/offers/:id/equity-scenarios',
      summary: 'Simulate dilution, strike spread, tax drag, and 4-year NPV for offer equity',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '201': { description: 'Equity scenario modeled' } },
    },
    {
      method: 'post',
      path: '/api/v1/salary-insights/offers/:id/negotiation-playbook',
      summary: 'Generate counter-offer targets, leverage score, and negotiation email draft',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '201': { description: 'Playbook created' } },
    },
    {
      method: 'get',
      path: '/api/v1/salary-insights/offers/compare',
      summary: 'Rank all active offers on COLA-adjusted real income, 4-year value, and NPV',
      tags: ['Salary Insights'],
      requiresAuth: true,
      responses: { '200': { description: 'Offer comparison ranking' } },
    },
  ]);

  router.get(
    '/benchmarks',
    validateRequest({ query: BenchmarkQuerySchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof BenchmarkQuerySchema>>(req);
        const result = service.queryMarketBenchmark(query);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/benchmarks',
    validateRequest({ body: CreateBenchmarkInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateBenchmarkInputSchema>>(req);
        const saved = service.submitBenchmarkDataPoint(principal, body);
        res.status(201).json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/offers', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.listOffers(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/offers/compare', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.compareUserOffers(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/offers',
    validateRequest({ body: CreateOfferInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateOfferInputSchema>>(req);
        const created = service.createOffer(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/offers/:id',
    validateRequest({ body: UpdateOfferInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateOfferInputSchema>>(req);
        const updated = service.updateOffer(principal, String(req.params.id ?? ''), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/offers/:id', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      service.deleteOffer(principal, String(req.params.id ?? ''));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/offers/:id/equity-scenarios',
    validateRequest({ body: EquityScenarioInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof EquityScenarioInputSchema>>(req);
        const modeled = service.runEquityScenario(principal, String(req.params.id ?? ''), body);
        res.status(201).json(okEnvelope(modeled, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/offers/:id/negotiation-playbook',
    validateRequest({ body: GeneratePlaybookInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof GeneratePlaybookInputSchema>>(req);
        const playbook = service.generateNegotiationPlaybook(
          principal,
          String(req.params.id ?? ''),
          body
        );
        res.status(201).json(okEnvelope(playbook, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const csv = service.exportOffersCsv(principal);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="salary-offers-comparison.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
