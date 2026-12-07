import { Router } from 'express';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { CompanyReviewsService } from './company-reviews.service.js';
import {
  companyIdParamSchema,
  compareCompaniesSchema,
  createCompanyProfileSchema,
  createInterviewReviewSchema,
  createReviewSchema,
  employerResponseSchema,
  flagReviewSchema,
  listReviewsQuerySchema,
  moderateReviewSchema,
  reviewIdParamSchema,
  updateReviewSchema,
  voteReviewSchema,
  type CompareCompaniesBody,
  type CreateCompanyProfileBody,
  type CreateInterviewReviewBody,
  type CreateReviewBody,
  type EmployerResponseBody,
  type FlagReviewBody,
  type ListReviewsQuery,
  type ModerateReviewBody,
  type UpdateReviewBody,
  type VoteReviewBody,
} from './company-reviews.types.js';

export function createCompanyReviewsRouter(
  deps: {
    companyReviewsService: CompanyReviewsService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/company-reviews/companies',
      summary: 'List reviewed companies with rolled-up dimensional ratings',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Company list' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/companies',
      summary: 'Create a new company profile for review tracking',
      tags: ['Company Reviews'],
      requiresAuth: true,
      requestBodyDescription: 'Company metadata',
      responses: { '201': { description: 'Company created' } },
    },
    {
      method: 'get',
      path: '/api/v1/company-reviews/reviews',
      summary: 'Search, filter, and paginate published company reviews',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated reviews' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/reviews',
      summary: 'Submit a multi-dimensional company review with automated sentiment & brigading scoring',
      tags: ['Company Reviews'],
      requiresAuth: true,
      requestBodyDescription: 'Company review payload',
      responses: { '201': { description: 'Review created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/company-reviews/reviews/:reviewId',
      summary: 'Update an authored company review',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Review updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/company-reviews/reviews/:reviewId',
      summary: 'Delete an authored company review',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Review deleted' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/reviews/:reviewId/vote',
      summary: 'Vote a review helpful or not helpful',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Vote recorded' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/reviews/:reviewId/flag',
      summary: 'Report a review for moderation review',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '201': { description: 'Flag recorded' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/reviews/:reviewId/employer-response',
      summary: 'Publish an official employer response to a review',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Employer response saved' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/reviews/:reviewId/moderate',
      summary: 'Update moderation status for a flagged or pending review',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Moderation applied' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/interviews',
      summary: 'Submit an interview loop and difficulty review',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '201': { description: 'Interview review created' } },
    },
    {
      method: 'get',
      path: '/api/v1/company-reviews/companies/:companyId/scorecard',
      summary: 'Get Bayesian, recency-weighted scorecard, sentiment topics, and compensation percentiles',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Company scorecard' } },
    },
    {
      method: 'post',
      path: '/api/v1/company-reviews/compare',
      summary: 'Compare multiple companies side-by-side with weighted culture-fit scoring',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'Company comparison matrix' } },
    },
    {
      method: 'get',
      path: '/api/v1/company-reviews/companies/:companyId/export.csv',
      summary: 'Export published company reviews as CSV',
      tags: ['Company Reviews'],
      requiresAuth: true,
      responses: { '200': { description: 'CSV payload' } },
    },
  ]);

  router.get('/companies', (req, res) => {
    requirePrincipal(req);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const data = deps.companyReviewsService.listCompanies(search);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/companies',
    validateRequest({ body: createCompanyProfileSchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { body } = getValidated<CreateCompanyProfileBody>(req);
        const data = deps.companyReviewsService.createCompanyProfile(body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/reviews',
    validateRequest({ query: listReviewsQuerySchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { query } = getValidated<unknown, ListReviewsQuery>(req);
        const result = deps.companyReviewsService.listReviews(query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reviews',
    validateRequest({ body: createReviewSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateReviewBody>(req);
        const data = deps.companyReviewsService.createReview(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/reviews/:reviewId',
    validateRequest({ params: reviewIdParamSchema, body: updateReviewSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<UpdateReviewBody, unknown, { reviewId: string }>(req);
        const data = deps.companyReviewsService.updateReview(principal, params.reviewId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/reviews/:reviewId',
    validateRequest({ params: reviewIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { reviewId: string }>(req);
        const data = deps.companyReviewsService.deleteReview(principal, params.reviewId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reviews/:reviewId/vote',
    validateRequest({ params: reviewIdParamSchema, body: voteReviewSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<VoteReviewBody, unknown, { reviewId: string }>(req);
        const data = deps.companyReviewsService.voteReview(principal, params.reviewId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reviews/:reviewId/flag',
    validateRequest({ params: reviewIdParamSchema, body: flagReviewSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<FlagReviewBody, unknown, { reviewId: string }>(req);
        const data = deps.companyReviewsService.flagReview(principal, params.reviewId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reviews/:reviewId/employer-response',
    validateRequest({ params: reviewIdParamSchema, body: employerResponseSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<EmployerResponseBody, unknown, { reviewId: string }>(req);
        const data = deps.companyReviewsService.addEmployerResponse(principal, params.reviewId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reviews/:reviewId/moderate',
    validateRequest({ params: reviewIdParamSchema, body: moderateReviewSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<ModerateReviewBody, unknown, { reviewId: string }>(req);
        const data = deps.companyReviewsService.moderateReview(principal, params.reviewId, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/interviews',
    validateRequest({ body: createInterviewReviewSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateInterviewReviewBody>(req);
        const data = deps.companyReviewsService.createInterviewReview(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/companies/:companyId/scorecard',
    validateRequest({ params: companyIdParamSchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { companyId: string }>(req);
        const data = deps.companyReviewsService.getCompanyScorecard(params.companyId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/compare',
    validateRequest({ body: compareCompaniesSchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { body } = getValidated<CompareCompaniesBody>(req);
        const data = deps.companyReviewsService.compareCompanies(body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/companies/:companyId/export.csv',
    validateRequest({ params: companyIdParamSchema }),
    (req, res, next) => {
      try {
        requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { companyId: string }>(req);
        const csv = deps.companyReviewsService.exportCompanyReviewsCsv(params.companyId);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.send(csv);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
