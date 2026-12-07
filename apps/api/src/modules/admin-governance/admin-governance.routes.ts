import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { AdminGovernanceService } from './admin-governance.service.js';
import {
  CreateIncidentBodySchema,
  FlagKeyParamSchema,
  IncidentIdParamSchema,
  ListAuditQuerySchema,
  OrgIdParamSchema,
  UpdateIncidentBodySchema,
  UpdateTenantQuotaBodySchema,
  UpsertPolicyBodySchema,
  UpsertRolloutRuleBodySchema,
} from './admin-governance.types.js';

export function createAdminGovernanceRouter(
  deps: {
    adminGovernanceService: AdminGovernanceService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/admin-governance/overview',
      summary: 'Get platform governance posture score, component health, and entity telemetry',
      tags: ['Admin Dashboard'],
      requiresAuth: true,
      responses: { '200': { description: 'Governance command overview' } },
    },
    {
      method: 'put',
      path: '/api/v1/admin-governance/policies',
      summary: 'Create or update a platform security/compliance governance policy',
      tags: ['Admin Dashboard'],
      requiresAuth: true,
      responses: { '200': { description: 'Policy saved and audited' } },
    },
    {
      method: 'put',
      path: '/api/v1/admin-governance/quotas/:organizationId',
      summary: 'Update organization plan tier and resource quotas',
      tags: ['Admin Dashboard'],
      requiresAuth: true,
      responses: { '200': { description: 'Tenant quota updated' } },
    },
    {
      method: 'post',
      path: '/api/v1/admin-governance/incidents',
      summary: 'Open an operational platform incident for component tracking',
      tags: ['Admin Dashboard'],
      requiresAuth: true,
      responses: { '201': { description: 'Incident opened' } },
    },
    {
      method: 'put',
      path: '/api/v1/admin-governance/rollouts',
      summary: 'Configure progressive percentage or role-targeted feature flag rollout',
      tags: ['Admin Dashboard'],
      requiresAuth: true,
      responses: { '200': { description: 'Rollout rule updated' } },
    },
  ]);

  router.get('/overview', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const overview = deps.adminGovernanceService.getOverview(principal);
      res.json(okEnvelope(overview, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/policies', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const policies = deps.adminGovernanceService.listPolicies(principal);
      res.json(okEnvelope(policies, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/policies',
    validateRequest({ body: UpsertPolicyBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertPolicyBodySchema>>(req);
        const saved = deps.adminGovernanceService.upsertPolicy(principal, body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/quotas', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const quotas = deps.adminGovernanceService.listTenantQuotas(principal);
      res.json(okEnvelope(quotas, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/quotas/:organizationId',
    validateRequest({ params: OrgIdParamSchema, body: UpdateTenantQuotaBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof UpdateTenantQuotaBodySchema>,
          unknown,
          z.infer<typeof OrgIdParamSchema>
        >(req);
        const updated = deps.adminGovernanceService.updateTenantQuota(
          principal,
          params.organizationId,
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/incidents', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const incidents = deps.adminGovernanceService.listIncidents(principal);
      res.json(okEnvelope(incidents, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/incidents',
    validateRequest({ body: CreateIncidentBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateIncidentBodySchema>>(req);
        const created = deps.adminGovernanceService.createIncident(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/incidents/:incidentId',
    validateRequest({ params: IncidentIdParamSchema, body: UpdateIncidentBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof UpdateIncidentBodySchema>,
          unknown,
          z.infer<typeof IncidentIdParamSchema>
        >(req);
        const updated = deps.adminGovernanceService.updateIncident(
          principal,
          params.incidentId,
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/rollouts', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const rules = deps.adminGovernanceService.listFlagRollouts(principal);
      res.json(okEnvelope(rules, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/rollouts',
    validateRequest({ body: UpsertRolloutRuleBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertRolloutRuleBodySchema>>(req);
        const saved = deps.adminGovernanceService.upsertFlagRollout(principal, body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/rollouts/:flagKey/evaluate',
    validateRequest({ params: FlagKeyParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof FlagKeyParamSchema>>(req);
        const result = deps.adminGovernanceService.evaluateFlag(principal, params.flagKey);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/audit',
    validateRequest({ query: ListAuditQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListAuditQuerySchema>>(req);
        const result = deps.adminGovernanceService.listAuditEvents(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/compliance', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const scorecard = deps.adminGovernanceService.getComplianceScorecard(principal);
      res.json(okEnvelope(scorecard, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/incidents/sla', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const sla = deps.adminGovernanceService.getIncidentSlaReport(principal);
      res.json(okEnvelope(sla, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/quotas/risks', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const risks = deps.adminGovernanceService.getTenantQuotaRiskReport(principal);
      res.json(okEnvelope(risks, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/export',
    validateRequest({ query: z.object({ format: z.enum(['json', 'csv']).default('json') }) }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { format: 'json' | 'csv' }>(req);
        const packet = deps.adminGovernanceService.exportGovernancePacket(principal, query.format);
        res.json(okEnvelope(packet, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
