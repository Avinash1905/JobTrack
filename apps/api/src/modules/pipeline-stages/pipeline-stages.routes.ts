import { Router, type NextFunction, type Request, type Response } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { PipelineStagesService } from './pipeline-stages.service.js';
import {
  CreateActionItemBodySchema,
  CreateAutomationRuleBodySchema,
  IdParamSchema,
  TransitionApplicationBodySchema,
  UpdateActionItemBodySchema,
  UpsertOfferScenarioBodySchema,
  UpsertStageConfigBodySchema,
  type CreateActionItemBody,
  type CreateAutomationRuleBody,
  type TransitionApplicationBody,
  type UpdateActionItemBody,
  type UpsertOfferScenarioBody,
  type UpsertStageConfigBody,
} from './pipeline-stages.types.js';

export interface PipelineStagesRouterDeps {
  db: DatabaseConnection;
  authenticate: (req: Request, res: Response, next: NextFunction) => void;
}

export function createPipelineStagesRouter(
  deps: PipelineStagesRouterDeps,
  registry: OpenApiRegistry
): Router {
  const router = Router();
  const service = new PipelineStagesService(deps.db);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/pipeline-stages/board',
      summary: 'Fetch full Kanban pipeline board with WIP limits, SLA breach flags, and velocity report',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Pipeline board snapshot' } },
    },
    {
      method: 'get',
      path: '/api/v1/pipeline-stages/configs',
      summary: 'List configurable stage definitions',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Stage configs' } },
    },
    {
      method: 'put',
      path: '/api/v1/pipeline-stages/configs',
      summary: 'Create or update pipeline stage WIP limit, SLA days, and exit criteria',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Stage config updated' } },
    },
    {
      method: 'post',
      path: '/api/v1/pipeline-stages/transition',
      summary: 'Move application card across pipeline stages with state-machine and WIP checks',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Stage transition recorded' } },
    },
    {
      method: 'get',
      path: '/api/v1/pipeline-stages/action-items',
      summary: 'List follow-up & preparation action items',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Action items list' } },
    },
    {
      method: 'post',
      path: '/api/v1/pipeline-stages/action-items',
      summary: 'Create pipeline action item',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '201': { description: 'Action item created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/pipeline-stages/action-items/:id',
      summary: 'Update action item status or priority',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Action item updated' } },
    },
    {
      method: 'get',
      path: '/api/v1/pipeline-stages/offers',
      summary: 'List COLA-adjusted offer negotiation scenarios',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Offer scenarios list' } },
    },
    {
      method: 'post',
      path: '/api/v1/pipeline-stages/offers',
      summary: 'Create offer scenario with probability-weighted equity & COLA normalization',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '201': { description: 'Offer scenario saved' } },
    },
    {
      method: 'get',
      path: '/api/v1/pipeline-stages/analytics',
      summary: 'Get pipeline conversion funnel, bottlenecks, and SLA breach analytics',
      tags: ['PipelineStages'],
      requiresAuth: true,
      responses: { '200': { description: 'Pipeline velocity analytics' } },
    },
  ]);

  router.use(deps.authenticate);

  router.get('/board', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getBoardSnapshot(principal), undefined, getRequestId(req, res)));
  });

  router.get('/configs', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listStageConfigs(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/configs',
    validateRequest({ body: UpsertStageConfigBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<UpsertStageConfigBody>(req);
      res.json(okEnvelope(service.upsertStageConfig(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/transition',
    validateRequest({ body: TransitionApplicationBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<TransitionApplicationBody>(req);
      res.json(okEnvelope(service.transitionApplicationStage(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/action-items', (req, res) => {
    const principal = requirePrincipal(req);
    const appId = typeof req.query.applicationId === 'string' ? req.query.applicationId : undefined;
    res.json(okEnvelope(service.listActionItems(principal, appId), undefined, getRequestId(req, res)));
  });

  router.post(
    '/action-items',
    validateRequest({ body: CreateActionItemBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateActionItemBody>(req);
      res.status(201).json(okEnvelope(service.createActionItem(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/action-items/:id',
    validateRequest({ params: IdParamSchema, body: UpdateActionItemBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<UpdateActionItemBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.updateActionItem(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/offers', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listOfferScenarios(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/offers',
    validateRequest({ body: UpsertOfferScenarioBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<UpsertOfferScenarioBody>(req);
      res.status(201).json(okEnvelope(service.upsertOfferScenario(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/analytics', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getVelocityAnalytics(principal), undefined, getRequestId(req, res)));
  });

  router.get('/forecast', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getYieldForecast(principal), undefined, getRequestId(req, res)));
  });

  router.get('/automation-rules', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listAutomationRules(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/automation-rules',
    validateRequest({ body: CreateAutomationRuleBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateAutomationRuleBody>(req);
      res.status(201).json(okEnvelope(service.createAutomationRule(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.post('/automation-sweep', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.runSlaAutomationSweep(principal), undefined, getRequestId(req, res)));
  });

  router.get('/transitions', (req, res) => {
    const principal = requirePrincipal(req);
    const appId = typeof req.query.applicationId === 'string' ? req.query.applicationId : undefined;
    res.json(okEnvelope(service.listTransitionHistory(principal, appId), undefined, getRequestId(req, res)));
  });

  router.delete(
    '/action-items/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteActionItem(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/offers/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteOfferScenario(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get('/export.csv', (req, res) => {
    const principal = requirePrincipal(req);
    const csv = service.exportBoardCsv(principal);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="pipeline-board.csv"');
    res.send(csv);
  });

  return router;
}
