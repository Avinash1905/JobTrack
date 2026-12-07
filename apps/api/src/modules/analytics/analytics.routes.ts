import { Router } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { AnalyticsService } from './analytics.service.js';

export function createAnalyticsRouter(
  deps: {
    analyticsService: AnalyticsService;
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
      path: '/api/v1/analytics/funnel',
      summary: 'Get application stage funnel counts and conversion percentages',
      tags: ['Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'Funnel metrics' } },
    },
    {
      method: 'get',
      path: '/api/v1/analytics/career-report',
      summary: 'Generate comprehensive career progress report',
      tags: ['Analytics'],
      requiresAuth: true,
      responses: { '200': { description: 'Career progress report' } },
    },
  ]);

  router.get('/funnel', requirePermission(deps.rbacService, 'analytics:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.analyticsService.getFunnelMetrics(principal), undefined, getRequestId(req, res)));
  });

  router.get('/sources', requirePermission(deps.rbacService, 'analytics:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(deps.analyticsService.getSourceEffectiveness(principal), undefined, getRequestId(req, res))
    );
  });

  router.get('/velocity', requirePermission(deps.rbacService, 'analytics:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.analyticsService.getWeeklyVelocity(principal), undefined, getRequestId(req, res)));
  });

  router.get('/career-report', requirePermission(deps.rbacService, 'analytics:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(deps.analyticsService.buildCareerProgressReport(principal), undefined, getRequestId(req, res))
    );
  });

  return router;
}
