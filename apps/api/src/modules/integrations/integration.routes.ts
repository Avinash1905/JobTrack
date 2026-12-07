import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { IntegrationService } from './integration.service.js';
import { CreateWebhookSchema } from './integration.types.js';

export function createIntegrationsRouter(
  deps: {
    integrationService: IntegrationService;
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
      path: '/api/v1/integrations/import/applications',
      summary: 'Bulk import applications from CSV or JSON',
      tags: ['Integrations'],
      requiresAuth: true,
      responses: { '201': { description: 'Import job summary' } },
    },
    {
      method: 'get',
      path: '/api/v1/integrations/export/applications',
      summary: 'Export tracked applications as CSV or JSON',
      tags: ['Integrations'],
      requiresAuth: true,
      responses: { '200': { description: 'Exported file payload' } },
    },
    {
      method: 'post',
      path: '/api/v1/integrations/webhooks',
      summary: 'Register outbound HMAC-signed webhook endpoint',
      tags: ['Integrations'],
      requiresAuth: true,
      responses: { '201': { description: 'Webhook registered' } },
    },
  ]);

  router.post(
    '/import/applications',
    requirePermission(deps.rbacService, 'integrations:manage'),
    validateRequest({
      body: z.object({
        format: z.enum(['csv', 'json']),
        content: z.string().min(2).max(1000000),
      }),
    }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<{ format: 'csv' | 'json'; content: string }>(req);
      const job = deps.integrationService.importApplications(principal, body.format, body.content);
      res.status(201).json(okEnvelope(job, undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/export/applications',
    requirePermission(deps.rbacService, 'integrations:manage'),
    validateRequest({
      query: z.object({ format: z.enum(['csv', 'json']).default('csv') }),
    }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<unknown, { format: 'csv' | 'json' }>(req);
      const exported = deps.integrationService.exportApplications(principal, query.format);
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.send(exported.payload);
    }
  );

  router.get('/webhooks', requirePermission(deps.rbacService, 'integrations:manage'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.integrationService.listWebhooks(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/webhooks',
    requirePermission(deps.rbacService, 'integrations:manage'),
    validateRequest({ body: CreateWebhookSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateWebhookSchema>>(req);
      const created = deps.integrationService.registerWebhook(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/webhooks/:id/deliveries',
    requirePermission(deps.rbacService, 'integrations:manage'),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        res.json(
          okEnvelope(
            deps.integrationService.listDeliveries(principal, String(req.params.id)),
            undefined,
            getRequestId(req, res)
          )
        );
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
