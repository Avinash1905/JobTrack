import { Router } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { FeedConnectorService } from './connector.service.js';
import {
  CreateFeedConnectorSchema,
  IngestFeedPayloadSchema,
} from './connector.types.js';

export function createConnectorsRouter(
  deps: {
    connectorService: FeedConnectorService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry,
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/connectors',
      summary: 'List configured ATS job feed connectors',
      tags: ['Connectors'],
      requiresAuth: true,
      responses: { '200': { description: 'Feed connectors list' } },
    },
    {
      method: 'post',
      path: '/api/v1/connectors/{id}/ingest',
      summary: 'Ingest and normalize ATS job feed payload',
      tags: ['Connectors'],
      requiresAuth: true,
      responses: { '200': { description: 'Sync run summary' } },
    },
  ]);

  router.get('/', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const items = deps.connectorService.listConnectors(principal);
      res.json(okEnvelope(items, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validateRequest({ body: CreateFeedConnectorSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof CreateFeedConnectorSchema._type>(req);
      const created = deps.connectorService.createConnector(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/ingest', validateRequest({ body: IngestFeedPayloadSchema }), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const { body } = getValidated<typeof IngestFeedPayloadSchema._type>(req);
      const run = deps.connectorService.ingestPayload(
        principal,
        String(req.params.id),
        body.payload,
        body.expireMissing ?? false,
      );
      res.json(okEnvelope(run, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/runs', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const runs = deps.connectorService.listRuns(principal, String(req.params.id));
      res.json(okEnvelope(runs, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
