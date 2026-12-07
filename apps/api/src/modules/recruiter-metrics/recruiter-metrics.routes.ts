import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { RecruiterMetricsService } from './recruiter-metrics.service.js';
import {
  AttributionModelSchema,
  CreateRequisitionInputSchema,
  ListRequisitionsQuerySchema,
  RecordPipelineSnapshotInputSchema,
  RecordSourceAttributionInputSchema,
  RoleFamilySchema,
  SenioritySchema,
  UpdateRequisitionInputSchema,
  UpsertCapacityPlanInputSchema,
} from './recruiter-metrics.types.js';

const FunnelQuerySchema = z.object({
  roleFamily: RoleFamilySchema.optional(),
  seniority: SenioritySchema.optional(),
  department: z.string().optional(),
});

const SourceRoiQuerySchema = z.object({
  attributionModel: AttributionModelSchema.default('linear'),
});

const SlaListQuerySchema = z.object({
  status: z.enum(['open', 'acknowledged', 'resolved']).optional(),
});

export function createRecruiterMetricsRouter(
  deps: {
    db: DatabaseConnection;
    service?: RecruiterMetricsService;
    authenticate?: RequestHandler;
  },
  registry?: OpenApiRegistry
): Router {
  const router = Router();
  const service = deps.service ?? new RecruiterMetricsService(deps.db);
  if (deps.authenticate) {
    router.use(deps.authenticate);
  }

  registry?.registerMany([
    {
      method: 'get',
      path: '/api/v1/recruiter-metrics/requisitions',
      summary: 'List recruiter requisitions with department, role family, and priority filters',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated requisitions' } },
    },
    {
      method: 'post',
      path: '/api/v1/recruiter-metrics/requisitions',
      summary: 'Create a recruiting requisition with SLA target and complexity weight',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '201': { description: 'Requisition created' } },
    },
    {
      method: 'post',
      path: '/api/v1/recruiter-metrics/requisitions/:id/snapshots',
      summary: 'Record daily pipeline snapshot and evaluate stage SLA breaches',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '201': { description: 'Snapshot recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/recruiter-metrics/funnel',
      summary: 'Compute conversion funnel, z-score drop-off anomalies, and TTF forecasts',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'Funnel analytics and forecasts' } },
    },
    {
      method: 'get',
      path: '/api/v1/recruiter-metrics/source-roi',
      summary: 'Compute multi-touch source attribution ROI and Cost-per-Hire matrix',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'Source ROI matrix' } },
    },
    {
      method: 'get',
      path: '/api/v1/recruiter-metrics/capacity',
      summary: 'Evaluate recruiter load utilization and generate rebalance recommendations',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'Capacity forecast and rebalance actions' } },
    },
    {
      method: 'get',
      path: '/api/v1/recruiter-metrics/export.csv',
      summary: 'Export requisition health and time-to-fill forecast report as CSV',
      tags: ['Recruiter Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'CSV report' } },
    },
  ]);

  router.get(
    '/requisitions',
    validateRequest({ query: ListRequisitionsQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListRequisitionsQuerySchema>>(req);
        const result = service.listRequisitions(principal, query);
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
        const created = service.createRequisition(principal, body);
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
        const updated = service.updateRequisition(principal, String(req.params.id ?? ''), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/requisitions/:id', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      service.deleteRequisition(principal, String(req.params.id ?? ''));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/requisitions/:id/snapshots', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const items = service.listSnapshots(principal, String(req.params.id ?? ''));
      res.json(okEnvelope(items, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/requisitions/:id/snapshots',
    validateRequest({ body: RecordPipelineSnapshotInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof RecordPipelineSnapshotInputSchema>>(req);
        const result = service.recordPipelineSnapshot(principal, String(req.params.id ?? ''), body);
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/funnel',
    validateRequest({ query: FunnelQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof FunnelQuerySchema>>(req);
        const analytics = service.getFunnelAnalytics(principal, query);
        res.json(okEnvelope(analytics, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/source-attribution',
    validateRequest({ body: RecordSourceAttributionInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof RecordSourceAttributionInputSchema>>(req);
        const saved = service.recordSourceAttribution(principal, body);
        res.status(201).json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/source-roi',
    validateRequest({ query: SourceRoiQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof SourceRoiQuerySchema>>(req);
        const report = service.getSourceRoiReport(principal, query.attributionModel);
        res.json(okEnvelope(report, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/capacity', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const report = service.getCapacityForecast(principal);
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/capacity',
    validateRequest({ body: UpsertCapacityPlanInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertCapacityPlanInputSchema>>(req);
        const report = service.upsertCapacityPlan(principal, body);
        res.json(okEnvelope(report, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/sla-breaches',
    validateRequest({ query: SlaListQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof SlaListQuerySchema>>(req);
        const breaches = service.listSlaBreaches(principal, query.status);
        res.json(okEnvelope(breaches, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/sla-breaches/:breachId/resolve', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const resolved = service.resolveSlaBreach(principal, String(req.params.breachId ?? ''));
      res.json(okEnvelope(resolved, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const csv = service.exportRequisitionsCsv(principal);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="recruiter-analytics-report.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
