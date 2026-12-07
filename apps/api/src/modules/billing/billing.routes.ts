import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal, requireRoles } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { BillingService } from './billing.service.js';
import { CreateCouponSchema, SubscribeInputSchema } from './billing.types.js';

export function createBillingRouter(
  deps: {
    billingService: BillingService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/billing/plans',
      summary: 'List subscription plans and quotas',
      tags: ['Billing'],
      responses: { '200': { description: 'Available plans' } },
    },
    {
      method: 'post',
      path: '/api/v1/billing/subscribe',
      summary: 'Subscribe or upgrade plan with optional promo coupon',
      tags: ['Billing'],
      requiresAuth: true,
      responses: { '201': { description: 'Subscription & invoice created' } },
    },
  ]);

  router.get('/plans', (req, res) => {
    res.json(okEnvelope(deps.billingService.listPlans(), undefined, getRequestId(req, res)));
  });

  router.use(deps.authenticate);

  router.get('/current', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(
        deps.billingService.getActivePlanAndQuotas(principal.userId),
        undefined,
        getRequestId(req, res)
      )
    );
  });

  router.post('/subscribe', validateRequest({ body: SubscribeInputSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof SubscribeInputSchema>>(req);
      const result = deps.billingService.subscribe(principal, body);
      res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/invoices', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.billingService.listInvoices(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/coupons',
    requireRoles(deps.rbacService, ['admin']),
    validateRequest({ body: CreateCouponSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateCouponSchema>>(req);
      const coupon = deps.billingService.createCoupon(principal, body);
      res.status(201).json(okEnvelope(coupon, undefined, getRequestId(req, res)));
    }
  );

  return router;
}
