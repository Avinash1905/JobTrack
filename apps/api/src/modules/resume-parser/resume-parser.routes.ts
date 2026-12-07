import { Router, type NextFunction, type Request, type Response } from 'express';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { ResumeParserService } from './resume-parser.service.js';
import {
  CompareJdBodySchema,
  IdParamSchema,
  ListParseJobsQuerySchema,
  ParseResumeBodySchema,
  VerifyEntityBodySchema,
  type CompareJdBody,
  type ParseResumeBody,
  type VerifyEntityBody,
} from './resume-parser.types.js';

export interface ResumeParserRouterDeps {
  db: DatabaseConnection;
  authenticate: (req: Request, res: Response, next: NextFunction) => void;
}

export function createResumeParserRouter(
  deps: ResumeParserRouterDeps,
  registry: OpenApiRegistry
): Router {
  const router = Router();
  const service = new ResumeParserService(deps.db);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/resume-parser/parse',
      summary: 'Parse raw resume text/markdown into sections, entities, bullet scores, and ATS diagnostics',
      tags: ['ResumeParser'],
      requiresAuth: true,
      requestBodyDescription: 'Raw resume text, source filename, and format',
      responses: { '201': { description: 'Structured parse job result' } },
    },
    {
      method: 'get',
      path: '/api/v1/resume-parser/jobs',
      summary: 'List resume parse jobs for current user',
      tags: ['ResumeParser'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated parse jobs' } },
    },
    {
      method: 'get',
      path: '/api/v1/resume-parser/jobs/:id',
      summary: 'Get full parsed sections, entities, bullets, and ATS diagnostics',
      tags: ['ResumeParser'],
      requiresAuth: true,
      responses: { '200': { description: 'Parse job detail' } },
    },
    {
      method: 'post',
      path: '/api/v1/resume-parser/jobs/:id/compare-jd',
      summary: 'Compare parsed resume against target job description keywords',
      tags: ['ResumeParser'],
      requiresAuth: true,
      responses: { '200': { description: 'JD keyword coverage diff' } },
    },
    {
      method: 'patch',
      path: '/api/v1/resume-parser/jobs/:id/verify-entity',
      summary: 'Verify or normalize an extracted entity',
      tags: ['ResumeParser'],
      requiresAuth: true,
      responses: { '200': { description: 'Entity verification updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/resume-parser/jobs/:id',
      summary: 'Delete a resume parse job',
      tags: ['ResumeParser'],
      requiresAuth: true,
      responses: { '200': { description: 'Parse job deleted' } },
    },
  ]);

  router.use(deps.authenticate);

  router.post(
    '/parse',
    validateRequest({ body: ParseResumeBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<ParseResumeBody>(req);
      const result = service.parseAndPersist(principal, body);
      res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/jobs',
    validateRequest({ query: ListParseJobsQuerySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<unknown, { page: number; pageSize: number }>(req);
      const result = service.listParseJobs(principal, query.page, query.pageSize);
      res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
    }
  );

  router.get(
    '/jobs/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.getParseJobDetail(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/jobs/:id/compare-jd',
    validateRequest({ params: IdParamSchema, body: CompareJdBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<CompareJdBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.compareAgainstJd(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/jobs/:id/verify-entity',
    validateRequest({ params: IdParamSchema, body: VerifyEntityBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<VerifyEntityBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.verifyEntity(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/jobs/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteParseJob(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/jobs/:id/timeline-audit',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.analyzeTimelineAndRisks(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/jobs/:id/export-bullets.csv',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      const csv = service.exportBulletsCsv(principal, params.id);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="resume-bullets-${params.id}.csv"`);
      res.send(csv);
    }
  );

  return router;
}
