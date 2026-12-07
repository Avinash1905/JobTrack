import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { CompanyCrmService } from './company-crm.service.js';
import {
  CompanyReviewInputSchema,
  CreateCompanyInputSchema,
  OutreachLogInputSchema,
  RecruiterCandidateReviewInputSchema,
  RecruiterContactInputSchema,
} from './company.types.js';

export function createCompaniesRouter(
  deps: {
    crmService: CompanyCrmService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/companies',
      summary: 'List tracked companies',
      tags: ['Companies'],
      requiresAuth: true,
      responses: { '200': { description: 'Company directory' } },
    },
    {
      method: 'get',
      path: '/api/v1/companies/recruiters',
      summary: 'List recruiter CRM contacts',
      tags: ['Recruiters'],
      requiresAuth: true,
      responses: { '200': { description: 'Recruiter contacts' } },
    },
    {
      method: 'post',
      path: '/api/v1/companies/recruiter-reviews',
      summary: 'Shortlist or review candidate in recruiter pipeline',
      tags: ['Recruiters'],
      requiresAuth: true,
      responses: { '200': { description: 'Candidate review saved' } },
    },
  ]);

  router.get('/recruiters', requirePermission(deps.rbacService, 'company:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(deps.crmService.listRecruiterContacts(principal), undefined, getRequestId(req, res))
    );
  });

  router.post(
    '/recruiters',
    requirePermission(deps.rbacService, 'company:write'),
    validateRequest({ body: RecruiterContactInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof RecruiterContactInputSchema>>(req);
      const created = deps.crmService.addRecruiterContact(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/recruiters/:id/outreach',
    requirePermission(deps.rbacService, 'company:write'),
    validateRequest({ body: OutreachLogInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof OutreachLogInputSchema>>(req);
        const logged = deps.crmService.logOutreach(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(logged, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/outreach/:id/replied', requirePermission(deps.rbacService, 'company:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const updated = deps.crmService.markOutreachReplied(principal, String(req.params.id));
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/recruiter-reviews',
    requirePermission(deps.rbacService, 'application:review'),
    validateRequest({ body: RecruiterCandidateReviewInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof RecruiterCandidateReviewInputSchema>>(req);
        const saved = deps.crmService.reviewCandidateForJob(principal, body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/recruiter-reviews/:jobId',
    requirePermission(deps.rbacService, 'application:review'),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const list = deps.crmService.listJobCandidates(principal, String(req.params.jobId));
        res.json(okEnvelope(list, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/', requirePermission(deps.rbacService, 'company:read'), (req, res) => {
    const result = deps.crmService.listCompanies({
      industry: typeof req.query.industry === 'string' ? req.query.industry : undefined,
      watchlisted:
        req.query.watchlisted === 'true'
          ? true
          : req.query.watchlisted === 'false'
            ? false
            : undefined,
      page: Number(req.query.page ?? 1),
      pageSize: Number(req.query.pageSize ?? 25),
    });
    res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
  });

  router.post(
    '/',
    requirePermission(deps.rbacService, 'company:write'),
    validateRequest({ body: CreateCompanyInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateCompanyInputSchema>>(req);
      const created = deps.crmService.createCompany(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.get('/:id', requirePermission(deps.rbacService, 'company:read'), (req, res, next) => {
    try {
      res.json(okEnvelope(deps.crmService.getCompanySummary(String(req.params.id)), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/reviews',
    requirePermission(deps.rbacService, 'company:write'),
    validateRequest({ body: CompanyReviewInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CompanyReviewInputSchema>>(req);
        const summary = deps.crmService.addCompanyReview(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(summary, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
