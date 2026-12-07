import { Router } from 'express';
import { z } from 'zod';
import { AuditActionSchema, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { AuditLogService } from './audit.service.js';

const AuditQuerySchema = z.object({
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  action: AuditActionSchema.optional(),
  actorUserId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export function createAuditRouter(
  deps: {
    auditService: AuditLogService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();

  registry.register({
    method: 'get',
    path: '/api/v1/audit-logs',
    summary: 'List activity history and security audit logs',
    tags: ['Audit'],
    requiresAuth: true,
    responses: { '200': { description: 'Paginated audit log entries' } },
  });

  router.get(
    '/',
    deps.authenticate,
    requirePermission(deps.rbacService, 'audit:read'),
    validateRequest({ query: AuditQuerySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<unknown, z.infer<typeof AuditQuerySchema>>(req);
      const scopedActor =
        principal.role === 'admin' ? query.actorUserId : principal.userId;

      const result = deps.auditService.query({
        actorUserId: scopedActor,
        entityType: query.entityType,
        entityId: query.entityId,
        action: query.action,
        page: query.page,
        pageSize: query.pageSize,
      });

      res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
    }
  );

  return router;
}
