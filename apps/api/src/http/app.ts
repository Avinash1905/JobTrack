import express, { Router, type Express } from 'express';
import {
  createLogger,
  JOBTRACK_VERSION,
  okEnvelope,
  parseCorsOrigins,
  SYSTEM_MODULES,
  type EnvConfig,
  type Logger,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../db/connection.js';
import { getRequestId } from './context.js';
import {
  corsMiddleware,
  errorHandlerMiddleware,
  notFoundMiddleware,
  requestTracingMiddleware,
  securityHeadersMiddleware,
} from './middleware.js';
import { OpenApiRegistry } from './openapi.js';
import { createRateLimitMiddleware } from './rate-limiter.js';

export interface CreateApiAppOptions {
  config: EnvConfig;
  db: DatabaseConnection;
  logger?: Logger;
  openApiRegistry?: OpenApiRegistry;
  mountModules?: (apiRouter: Router, registry: OpenApiRegistry) => void;
}

export function createApiApp(options: CreateApiAppOptions): {
  app: Express;
  registry: OpenApiRegistry;
  logger: Logger;
} {
  const logger = options.logger ?? createLogger('jobtrack-api', options.config.LOG_LEVEL);
  const registry = options.openApiRegistry ?? new OpenApiRegistry();
  const app = express();

  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware());
  app.use(corsMiddleware(parseCorsOrigins(options.config.CORS_ORIGINS)));
  app.use(express.json({ limit: '2mb' }));
  app.use(requestTracingMiddleware(logger));
  app.use(
    createRateLimitMiddleware({
      windowMs: options.config.RATE_LIMIT_WINDOW_MS,
      maxRequests: options.config.RATE_LIMIT_MAX_REQUESTS,
      skip: (req) => req.path === '/health' || req.path === '/ready',
    })
  );

  registry.registerMany([
    {
      method: 'get',
      path: '/health',
      summary: 'Liveness check',
      tags: ['System'],
      responses: { '200': { description: 'Service is live' } },
    },
    {
      method: 'get',
      path: '/ready',
      summary: 'Readiness check including database connectivity',
      tags: ['System'],
      responses: {
        '200': { description: 'Service and database are ready' },
        '503': { description: 'Database unavailable' },
      },
    },
    {
      method: 'get',
      path: '/openapi.json',
      summary: 'OpenAPI 3.1 specification document',
      tags: ['System'],
      responses: { '200': { description: 'OpenAPI JSON document' } },
    },
  ]);

  app.get('/health', (req, res) => {
    res.json(
      okEnvelope(
        {
          status: 'ok',
          version: JOBTRACK_VERSION,
          environment: options.config.NODE_ENV,
          modules: SYSTEM_MODULES.length,
          timestamp: new Date().toISOString(),
        },
        undefined,
        getRequestId(req, res)
      )
    );
  });

  app.get('/ready', (req, res) => {
    if (options.db.isClosed()) {
      res.status(503).json({ status: 'unavailable', reason: 'database_closed' });
      return;
    }
    const row = options.db.get<{ ok: number }>('SELECT 1 AS ok;');
    res.json(
      okEnvelope(
        {
          status: row?.ok === 1 ? 'ready' : 'degraded',
          database: 'connected',
          timestamp: new Date().toISOString(),
        },
        undefined,
        getRequestId(req, res)
      )
    );
  });

  app.get('/openapi.json', (_req, res) => {
    res.json(registry.buildDocument('JobTrack API', JOBTRACK_VERSION));
  });

  const apiV1 = Router();
  options.mountModules?.(apiV1, registry);
  app.use('/api/v1', apiV1);

  app.use(notFoundMiddleware());
  app.use(errorHandlerMiddleware(logger));

  return { app, registry, logger };
}
