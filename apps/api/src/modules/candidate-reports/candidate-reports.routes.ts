import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { CandidateReportsService } from './candidate-reports.service.js';
import {
  CreateScheduleBodySchema,
  CreateTemplateBodySchema,
  GenerateReportBodySchema,
  ListReportsQuerySchema,
  ReportIdParamSchema,
  ScheduleIdParamSchema,
} from './candidate-reports.types.js';

export function createCandidateReportsRouter(
  deps: {
    candidateReportsService: CandidateReportsService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/candidate-reports/generate',
      summary: 'Generate a candidate funnel, interview, compensation, or readiness report snapshot',
      tags: ['Candidate Reports'],
      requiresAuth: true,
      responses: { '201': { description: 'Generated report snapshot' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-reports/snapshots',
      summary: 'List generated candidate report snapshots',
      tags: ['Candidate Reports'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated report snapshots' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-reports/snapshots/:reportId/export',
      summary: 'Export a report snapshot in JSON, CSV, Markdown, or HTML format',
      tags: ['Candidate Reports'],
      requiresAuth: true,
      responses: { '200': { description: 'Exported report bundle' } },
    },
    {
      method: 'post',
      path: '/api/v1/candidate-reports/schedules',
      summary: 'Schedule automated recurring candidate report delivery',
      tags: ['Candidate Reports'],
      requiresAuth: true,
      responses: { '201': { description: 'Report schedule created' } },
    },
  ]);

  router.post(
    '/generate',
    validateRequest({ body: GenerateReportBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof GenerateReportBodySchema>>(req);
        const snapshot = deps.candidateReportsService.generateReport(principal, body);
        res.status(201).json(okEnvelope(snapshot, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/snapshots',
    validateRequest({ query: ListReportsQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListReportsQuerySchema>>(req);
        const result = deps.candidateReportsService.listReports(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/snapshots/:reportId',
    validateRequest({ params: ReportIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof ReportIdParamSchema>>(req);
        const report = deps.candidateReportsService.getReport(principal, params.reportId);
        res.json(okEnvelope(report, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/snapshots/:reportId',
    validateRequest({ params: ReportIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof ReportIdParamSchema>>(req);
        const deleted = deps.candidateReportsService.deleteReport(principal, params.reportId);
        res.json(okEnvelope(deleted, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/snapshots/:reportId/export',
    validateRequest({
      params: ReportIdParamSchema,
      query: z.object({ format: z.enum(['json', 'csv', 'markdown', 'html']).default('markdown') }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, query } = getValidated<
          unknown,
          { format: 'json' | 'csv' | 'markdown' | 'html' },
          z.infer<typeof ReportIdParamSchema>
        >(req);
        const bundle = deps.candidateReportsService.exportReport(principal, params.reportId, query.format);
        res.json(okEnvelope(bundle, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/templates', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const templates = deps.candidateReportsService.listTemplates(principal);
      res.json(okEnvelope(templates, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/templates',
    validateRequest({ body: CreateTemplateBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateTemplateBodySchema>>(req);
        const created = deps.candidateReportsService.createTemplate(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/schedules', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const schedules = deps.candidateReportsService.listSchedules(principal);
      res.json(okEnvelope(schedules, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/schedules',
    validateRequest({ body: CreateScheduleBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateScheduleBodySchema>>(req);
        const schedule = deps.candidateReportsService.createSchedule(principal, body);
        res.status(201).json(okEnvelope(schedule, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/schedules/:scheduleId',
    validateRequest({
      params: ScheduleIdParamSchema,
      body: z.object({ isEnabled: z.boolean() }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          { isEnabled: boolean },
          unknown,
          z.infer<typeof ScheduleIdParamSchema>
        >(req);
        const updated = deps.candidateReportsService.toggleSchedule(
          principal,
          params.scheduleId,
          body.isEnabled
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/compare',
    validateRequest({
      body: z.object({
        baselineReportId: z.string().min(4).max(64),
        comparisonReportId: z.string().min(4).max(64),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ baselineReportId: string; comparisonReportId: string }>(req);
        const diff = deps.candidateReportsService.compareReports(
          principal,
          body.baselineReportId,
          body.comparisonReportId
        );
        res.json(okEnvelope(diff, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/snapshots/:reportId/benchmarks',
    validateRequest({ params: ReportIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof ReportIdParamSchema>>(req);
        const data = deps.candidateReportsService.getBenchmarkAlignment(principal, params.reportId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/cohorts',
    validateRequest({ query: z.object({ periodDays: z.coerce.number().int().min(7).max(365).default(90) }) }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { periodDays: number }>(req);
        const data = deps.candidateReportsService.getCohortDiagnostics(principal, query.periodDays);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/snapshots/:reportId/revoke-share',
    validateRequest({ params: ReportIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof ReportIdParamSchema>>(req);
        const updated = deps.candidateReportsService.revokeShareLink(principal, params.reportId);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
