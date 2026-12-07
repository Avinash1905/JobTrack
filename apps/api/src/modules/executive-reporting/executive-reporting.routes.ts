import { Router } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { ExecutiveReportingService } from './executive-reporting.service.js';
import {
  createReportDefSchema,
  createScheduleSchema,
  createShareLinkSchema,
  ingestSnapshotSchema,
  reportIdParamSchema,
  runIdParamSchema,
  runReportSchema,
  updateReportDefSchema,
  type CreateReportDefBody,
  type CreateScheduleBody,
  type CreateShareLinkBody,
  type IngestSnapshotBody,
  type RunReportBody,
  type UpdateReportDefBody,
} from './executive-reporting.types.js';

export function createExecutiveReportingRouter(
  deps: {
    executiveReportingService: ExecutiveReportingService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/executive-reporting/pulse',
      summary: 'Get executive KPI rollup and report execution health metrics',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Executive KPI pulse' } },
    },
    {
      method: 'get',
      path: '/api/v1/executive-reporting/definitions',
      summary: 'List saved report definitions',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Report definitions' } },
    },
    {
      method: 'post',
      path: '/api/v1/executive-reporting/definitions',
      summary: 'Create a custom executive report definition',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '201': { description: 'Definition created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/executive-reporting/definitions/:reportId',
      summary: 'Update a saved report definition',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Definition updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/executive-reporting/definitions/:reportId',
      summary: 'Delete a saved report definition',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Definition deleted' } },
    },
    {
      method: 'post',
      path: '/api/v1/executive-reporting/snapshots',
      summary: 'Ingest a period metric snapshot for reporting datasets',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '201': { description: 'Snapshot ingested' } },
    },
    {
      method: 'post',
      path: '/api/v1/executive-reporting/definitions/:reportId/run',
      summary: 'Execute a report with Z-score anomaly detection, trend forecast, and formatted export',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Report compiled' } },
    },
    {
      method: 'get',
      path: '/api/v1/executive-reporting/definitions/:reportId/runs',
      summary: 'List historical execution runs for a report definition',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Execution run history' } },
    },
    {
      method: 'get',
      path: '/api/v1/executive-reporting/runs/:runId/artifact',
      summary: 'Download rendered CSV, Markdown, HTML, or JSON artifact for a report run',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Rendered artifact' } },
    },
    {
      method: 'get',
      path: '/api/v1/executive-reporting/schedules',
      summary: 'List recurring report delivery schedules',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '200': { description: 'Schedules list' } },
    },
    {
      method: 'post',
      path: '/api/v1/executive-reporting/definitions/:reportId/schedules',
      summary: 'Create a recurring delivery schedule for a report definition',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '201': { description: 'Schedule created' } },
    },
    {
      method: 'post',
      path: '/api/v1/executive-reporting/definitions/:reportId/share',
      summary: 'Generate an expiring share token for a report',
      tags: ['Advanced Reporting'],
      requiresAuth: true,
      responses: { '201': { description: 'Share link created' } },
    },
  ]);

  router.get('/pulse', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.executiveReportingService.getExecutivePulse(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.get('/definitions', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.executiveReportingService.listDefinitions(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/definitions',
    validateRequest({ body: createReportDefSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateReportDefBody>(req);
        const data = deps.executiveReportingService.createDefinition(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/definitions/:reportId',
    validateRequest({ params: reportIdParamSchema, body: updateReportDefSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<UpdateReportDefBody, unknown, { reportId: string }>(req);
        const data = deps.executiveReportingService.updateDefinition(principal, params.reportId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/definitions/:reportId',
    validateRequest({ params: reportIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { reportId: string }>(req);
        const data = deps.executiveReportingService.deleteDefinition(principal, params.reportId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/snapshots',
    validateRequest({ body: ingestSnapshotSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<IngestSnapshotBody>(req);
        const data = deps.executiveReportingService.ingestMetricSnapshot(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/definitions/:reportId/run',
    validateRequest({ params: reportIdParamSchema, body: runReportSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<RunReportBody, unknown, { reportId: string }>(req);
        const data = deps.executiveReportingService.runReport(principal, params.reportId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/definitions/:reportId/runs',
    validateRequest({ params: reportIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { reportId: string }>(req);
        const data = deps.executiveReportingService.listRuns(principal, params.reportId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/runs/:runId/artifact',
    validateRequest({ params: runIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { runId: string }>(req);
        const artifact = deps.executiveReportingService.exportRunArtifact(principal, params.runId);
        res.json(okEnvelope(artifact, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/schedules', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.executiveReportingService.listSchedules(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post('/schedules/execute-due', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.executiveReportingService.executeDueSchedules(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/definitions/:reportId/schedules',
    validateRequest({ params: reportIdParamSchema, body: createScheduleSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<CreateScheduleBody, unknown, { reportId: string }>(req);
        const data = deps.executiveReportingService.createSchedule(principal, params.reportId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/definitions/:reportId/share',
    validateRequest({ params: reportIdParamSchema, body: createShareLinkSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<CreateShareLinkBody, unknown, { reportId: string }>(req);
        const data = deps.executiveReportingService.createShareLink(principal, params.reportId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
