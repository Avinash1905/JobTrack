import { Router } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { DashboardWidgetsService } from './dashboard-widgets.service.js';
import {
  actionIdParamSchema,
  addWidgetSchema,
  batchLayoutSchema,
  createActionSchema,
  createPinSchema,
  createWorkspaceSchema,
  pinIdParamSchema,
  telemetryEventSchema,
  updateActionStatusSchema,
  updateWidgetSchema,
  widgetParamSchema,
  workspaceIdParamSchema,
  type AddWidgetBody,
  type BatchLayoutBody,
  type CreateActionBody,
  type CreatePinBody,
  type CreateWorkspaceBody,
  type TelemetryEventBody,
  type UpdateActionStatusBody,
  type UpdateWidgetBody,
} from './dashboard-widgets.types.js';

export function createDashboardWidgetsRouter(
  deps: {
    dashboardWidgetsService: DashboardWidgetsService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/dashboard-widgets/cockpit',
      summary: 'Get default hydrated dashboard workspace with widgets, pins, action feed, and live metrics',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Hydrated cockpit' } },
    },
    {
      method: 'get',
      path: '/api/v1/dashboard-widgets/workspaces',
      summary: 'List all saved dashboard workspaces',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Workspaces list' } },
    },
    {
      method: 'post',
      path: '/api/v1/dashboard-widgets/workspaces',
      summary: 'Create a dashboard workspace from a starter template or blank layout',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '201': { description: 'Workspace created' } },
    },
    {
      method: 'post',
      path: '/api/v1/dashboard-widgets/workspaces/:workspaceId/activate',
      summary: 'Set a workspace as the active default cockpit',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Workspace activated' } },
    },
    {
      method: 'get',
      path: '/api/v1/dashboard-widgets/workspaces/:workspaceId',
      summary: 'Get hydrated state for a specific dashboard workspace',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Hydrated workspace' } },
    },
    {
      method: 'post',
      path: '/api/v1/dashboard-widgets/workspaces/:workspaceId/widgets',
      summary: 'Add a widget with automatic grid collision resolution',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '201': { description: 'Widget added' } },
    },
    {
      method: 'patch',
      path: '/api/v1/dashboard-widgets/workspaces/:workspaceId/widgets/:widgetId',
      summary: 'Update widget position, size, visibility, or config',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Widget updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/dashboard-widgets/workspaces/:workspaceId/widgets/:widgetId',
      summary: 'Remove a widget from a workspace',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Widget deleted' } },
    },
    {
      method: 'put',
      path: '/api/v1/dashboard-widgets/workspaces/:workspaceId/layout',
      summary: 'Batch-update widget positions with optional bin-packing auto-compaction',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Layout repacked' } },
    },
    {
      method: 'post',
      path: '/api/v1/dashboard-widgets/pins',
      summary: 'Pin a job, application, company, report, or track to the dashboard rail',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '201': { description: 'Pinned item saved' } },
    },
    {
      method: 'delete',
      path: '/api/v1/dashboard-widgets/pins/:pinId',
      summary: 'Unpin a shortcut from the dashboard rail',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Pin removed' } },
    },
    {
      method: 'post',
      path: '/api/v1/dashboard-widgets/actions',
      summary: 'Create a prioritized Next Best Action item',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '201': { description: 'Action created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/dashboard-widgets/actions/:actionId',
      summary: 'Complete, snooze, or dismiss an action feed item',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Action updated' } },
    },
    {
      method: 'post',
      path: '/api/v1/dashboard-widgets/telemetry',
      summary: 'Record widget interaction and render latency telemetry',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '201': { description: 'Telemetry recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/dashboard-widgets/telemetry/engagement',
      summary: 'Get widget engagement and render latency summary',
      tags: ['Dashboard Experience'],
      requiresAuth: true,
      responses: { '200': { description: 'Engagement metrics' } },
    },
  ]);

  router.get('/cockpit', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.dashboardWidgetsService.getHydratedWorkspace(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.get('/workspaces', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.dashboardWidgetsService.listWorkspaces(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/workspaces',
    validateRequest({ body: createWorkspaceSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateWorkspaceBody>(req);
        const data = deps.dashboardWidgetsService.createWorkspace(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/workspaces/:workspaceId/activate',
    validateRequest({ params: workspaceIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { workspaceId: string }>(req);
        const data = deps.dashboardWidgetsService.activateWorkspace(principal, params.workspaceId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/workspaces/:workspaceId',
    validateRequest({ params: workspaceIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { workspaceId: string }>(req);
        const data = deps.dashboardWidgetsService.getHydratedWorkspace(principal, params.workspaceId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/workspaces/:workspaceId/widgets',
    validateRequest({ params: workspaceIdParamSchema, body: addWidgetSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<AddWidgetBody, unknown, { workspaceId: string }>(req);
        const data = deps.dashboardWidgetsService.addWidget(principal, params.workspaceId, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/workspaces/:workspaceId/widgets/:widgetId',
    validateRequest({ params: widgetParamSchema, body: updateWidgetSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          UpdateWidgetBody,
          unknown,
          { workspaceId: string; widgetId: string }
        >(req);
        const data = deps.dashboardWidgetsService.updateWidget(
          principal,
          params.workspaceId,
          params.widgetId,
          body
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/workspaces/:workspaceId/widgets/:widgetId',
    validateRequest({ params: widgetParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { workspaceId: string; widgetId: string }>(req);
        const data = deps.dashboardWidgetsService.deleteWidget(
          principal,
          params.workspaceId,
          params.widgetId
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/workspaces/:workspaceId/layout',
    validateRequest({ params: workspaceIdParamSchema, body: batchLayoutSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<BatchLayoutBody, unknown, { workspaceId: string }>(req);
        const data = deps.dashboardWidgetsService.batchRepackLayout(
          principal,
          params.workspaceId,
          body
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/pins',
    validateRequest({ body: createPinSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreatePinBody>(req);
        const data = deps.dashboardWidgetsService.pinItem(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/pins/:pinId',
    validateRequest({ params: pinIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { pinId: string }>(req);
        const data = deps.dashboardWidgetsService.unpinItem(principal, params.pinId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/actions',
    validateRequest({ body: createActionSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateActionBody>(req);
        const data = deps.dashboardWidgetsService.createActionItem(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/actions/:actionId',
    validateRequest({ params: actionIdParamSchema, body: updateActionStatusSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<UpdateActionStatusBody, unknown, { actionId: string }>(req);
        const data = deps.dashboardWidgetsService.updateActionStatus(
          principal,
          params.actionId,
          body
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/telemetry',
    validateRequest({ body: telemetryEventSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<TelemetryEventBody>(req);
        const data = deps.dashboardWidgetsService.recordTelemetry(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/telemetry/engagement', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.dashboardWidgetsService.getEngagementStats(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.get(
    '/workspaces/:workspaceId/recommendations',
    validateRequest({ params: workspaceIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { workspaceId: string }>(req);
        const data = deps.dashboardWidgetsService.getSmartRecommendations(
          principal,
          params.workspaceId
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/workspaces/:workspaceId/responsive',
    validateRequest({ params: workspaceIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { workspaceId: string }>(req);
        const bpRaw = typeof req.query.breakpoint === 'string' ? req.query.breakpoint : 'desktop_12';
        const bp =
          bpRaw === 'tablet_6' || bpRaw === 'mobile_4' ? bpRaw : ('desktop_12' as const);
        const data = deps.dashboardWidgetsService.getResponsiveBreakpointLayout(
          principal,
          params.workspaceId,
          bp
        );
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
