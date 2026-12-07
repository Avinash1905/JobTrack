import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { CompanyDirectoryService } from './company-directory.service.js';
import {
  AddCultureReviewInputSchema,
  AddInterviewIntelInputSchema,
  CompareCompaniesInputSchema,
  CreateCompanyProfileInputSchema,
  ListCompaniesQuerySchema,
  UpdateCompanyProfileInputSchema,
  UpsertContactInputSchema,
  UpsertDossierInputSchema,
} from './company-directory.types.js';

export function createCompanyDirectoryRouter(
  deps: {
    companyService: CompanyDirectoryService;
    authenticate: RequestHandler;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/company-directory',
      summary: 'List tracked target companies with tier, stage, and remote filters',
      tags: ['Company Directory'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated company profiles' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-directory',
      summary: 'Create a tracked target company profile',
      tags: ['Company Directory'],
      requiresAuth: true,
      responses: { '201': { description: 'Company profile created' } },
    },
    {
      method: 'get',
      path: '/api/v1/company-directory/:id/workspace',
      summary: 'Load full company research dossier, culture rollup, interview playbook, and contacts',
      tags: ['Company Directory'],
      requiresAuth: true,
      responses: { '200': { description: 'Company intelligence workspace' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-directory/compare',
      summary: 'Compare multiple companies side by side against candidate skill stack',
      tags: ['Company Directory'],
      requiresAuth: true,
      responses: { '200': { description: 'Company comparison matrix' } },
    },
  ]);

  router.get(
    '/',
    validateRequest({ query: ListCompaniesQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListCompaniesQuerySchema>>(req);
        const result = deps.companyService.listCompanies(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/',
    validateRequest({ body: CreateCompanyProfileInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateCompanyProfileInputSchema>>(req);
        const created = deps.companyService.createCompany(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/follow-ups/queue', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const queue = deps.companyService.getFollowUpQueue(principal);
      res.json(okEnvelope(queue, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/compare',
    validateRequest({ body: CompareCompaniesInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CompareCompaniesInputSchema>>(req);
        const matrix = deps.companyService.compareTargets(principal, body);
        res.json(okEnvelope(matrix, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id',
    validateRequest({ body: UpdateCompanyProfileInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateCompanyProfileInputSchema>>(req);
        const updated = deps.companyService.updateCompany(principal, String(req.params.id), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id/workspace', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const workspace = deps.companyService.getCompanyWorkspace(principal, String(req.params.id));
      res.json(okEnvelope(workspace, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/:id/dossier',
    validateRequest({ body: UpsertDossierInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertDossierInputSchema>>(req);
        const saved = deps.companyService.upsertDossier(principal, String(req.params.id), body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/culture-reviews',
    validateRequest({ body: AddCultureReviewInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddCultureReviewInputSchema>>(req);
        const result = deps.companyService.addCultureReview(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/interview-intel',
    validateRequest({ body: AddInterviewIntelInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddInterviewIntelInputSchema>>(req);
        const playbook = deps.companyService.addInterviewIntel(
          principal,
          String(req.params.id),
          body
        );
        res.status(201).json(okEnvelope(playbook, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/contacts',
    validateRequest({ body: UpsertContactInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertContactInputSchema>>(req);
        const created = deps.companyService.addContact(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id/export.md', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const md = deps.companyService.exportCompanyDossierMarkdown(
        principal,
        String(req.params.id)
      );
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.send(md);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
