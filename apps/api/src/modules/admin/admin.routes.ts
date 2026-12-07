import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal, requireRoles } from '../auth/auth.middleware.js';
import { UpdateUserAdminSchema } from '../auth/auth.types.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { AdminService } from './admin.service.js';

export function createAdminRouter(
  deps: {
    adminService: AdminService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate, requireRoles(deps.rbacService, ['admin']));

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/admin/telemetry',
      summary: 'Get platform entity counts and operational health telemetry',
      tags: ['Admin'],
      requiresAuth: true,
      responses: { '200': { description: 'System telemetry' } },
    },
    {
      method: 'put',
      path: '/api/v1/admin/feature-flags/:key',
      summary: 'Create or toggle platform feature flags',
      tags: ['Admin'],
      requiresAuth: true,
      responses: { '200': { description: 'Feature flag updated' } },
    },
  ]);

  router.get('/telemetry', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.adminService.getSystemTelemetry(principal), undefined, getRequestId(req, res)));
  });

  router.get('/users', (req, res) => {
    const principal = requirePrincipal(req);
    const result = deps.adminService.listUsers(
      principal,
      Number(req.query.page ?? 1),
      Number(req.query.pageSize ?? 25),
      typeof req.query.role === 'string' ? req.query.role : undefined
    );
    res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
  });

  router.patch(
    '/users/:userId',
    validateRequest({ body: UpdateUserAdminSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateUserAdminSchema>>(req);
        const updated = deps.adminService.moderateUser(principal, String(req.params.userId), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/feature-flags', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.adminService.listFeatureFlags(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/feature-flags/:key',
    validateRequest({
      body: z.object({
        enabled: z.boolean(),
        rolloutPercentage: z.coerce.number().int().min(0).max(100).default(100),
        description: z.string().max(400).optional(),
      }),
    }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<{
        enabled: boolean;
        rolloutPercentage: number;
        description?: string;
      }>(req);
      const flag = deps.adminService.upsertFeatureFlag(principal, String(req.params.key), body);
      res.json(okEnvelope(flag, undefined, getRequestId(req, res)));
    }
  );

  return router;
}
