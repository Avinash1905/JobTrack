import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { PlacementCellService } from './placement.service.js';
import {
  CreateCohortSchema,
  CreatePlacementDriveSchema,
  EnrollStudentSchema,
  RecordMockTestSchema,
} from './placement.types.js';

export function createPlacementRouter(
  deps: {
    placementService: PlacementCellService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/placement/cohorts',
      summary: 'Create a campus placement cohort',
      tags: ['Placement'],
      requiresAuth: true,
      responses: { '201': { description: 'Cohort created' } },
    },
    {
      method: 'post',
      path: '/api/v1/placement/drives',
      summary: 'Publish a campus placement drive with eligibility rules',
      tags: ['Placement'],
      requiresAuth: true,
      responses: { '201': { description: 'Drive created' } },
    },
    {
      method: 'post',
      path: '/api/v1/placement/drives/:driveId/register',
      summary: 'Register student for placement drive with automated eligibility check',
      tags: ['Placement'],
      requiresAuth: true,
      responses: { '201': { description: 'Registered with slot' }, '409': { description: 'Ineligible' } },
    },
  ]);

  router.get('/cohorts', requirePermission(deps.rbacService, 'placement:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.placementService.listCohorts(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/cohorts',
    requirePermission(deps.rbacService, 'placement:manage'),
    validateRequest({ body: CreateCohortSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateCohortSchema>>(req);
      const created = deps.placementService.createCohort(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/cohorts/:cohortId/students',
    requirePermission(deps.rbacService, 'placement:manage'),
    validateRequest({ body: EnrollStudentSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof EnrollStudentSchema>>(req);
        const enrolled = deps.placementService.enrollStudent(
          principal,
          String(req.params.cohortId),
          body
        );
        res.status(201).json(okEnvelope(enrolled, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/cohorts/:cohortId/analytics',
    requirePermission(deps.rbacService, 'placement:read'),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const analytics = deps.placementService.getCohortAnalytics(
          principal,
          String(req.params.cohortId)
        );
        res.json(okEnvelope(analytics, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/drives', requirePermission(deps.rbacService, 'placement:read'), (req, res) => {
    const principal = requirePrincipal(req);
    const cohortId = typeof req.query.cohortId === 'string' ? req.query.cohortId : undefined;
    res.json(okEnvelope(deps.placementService.listDrives(principal, cohortId), undefined, getRequestId(req, res)));
  });

  router.post(
    '/drives',
    requirePermission(deps.rbacService, 'placement:manage'),
    validateRequest({ body: CreatePlacementDriveSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreatePlacementDriveSchema>>(req);
        const created = deps.placementService.createDrive(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/drives/:driveId/register',
    requirePermission(deps.rbacService, 'placement:read'),
    validateRequest({ body: z.object({ resumeId: z.string().optional() }).default({}) }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ resumeId?: string }>(req);
        const reg = deps.placementService.registerForDrive(
          principal,
          String(req.params.driveId),
          body.resumeId
        );
        res.status(201).json(okEnvelope(reg, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/drives/:driveId/registrations/:regId',
    requirePermission(deps.rbacService, 'placement:manage'),
    validateRequest({
      body: z.object({
        stage: z.enum([
          'registered',
          'aptitude_cleared',
          'gd_cleared',
          'interview_shortlisted',
          'selected',
          'rejected',
        ]),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{
          stage:
            | 'registered'
            | 'aptitude_cleared'
            | 'gd_cleared'
            | 'interview_shortlisted'
            | 'selected'
            | 'rejected';
        }>(req);
        const updated = deps.placementService.updateDriveRegistrationStage(
          principal,
          String(req.params.driveId),
          String(req.params.regId),
          body.stage
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/mock-tests',
    requirePermission(deps.rbacService, 'placement:manage'),
    validateRequest({ body: RecordMockTestSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof RecordMockTestSchema>>(req);
        const result = deps.placementService.recordMockTest(principal, body);
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
