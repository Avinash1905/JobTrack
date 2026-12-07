import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { ENTITY_FIELD_RULES } from './bulk-csv-import.engine.js';
import { BulkCsvImportService } from './bulk-csv-import.service.js';
import {
  CreateImportProfileInputSchema,
  ImportEntitySchema,
  ListBatchesQuerySchema,
  ResolveRowActionInputSchema,
  StageCsvBatchInputSchema,
  UpdateBatchMappingInputSchema,
} from './bulk-csv-import.types.js';

export function createBulkCsvImportRouter(
  deps: {
    db: DatabaseConnection;
    service?: BulkCsvImportService;
    authenticate?: RequestHandler;
  },
  registry?: OpenApiRegistry
): Router {
  const router = Router();
  const service = deps.service ?? new BulkCsvImportService(deps.db);
  if (deps.authenticate) {
    router.use(deps.authenticate);
  }

  registry?.registerMany([
    {
      method: 'get',
      path: '/api/v1/csv-import/schemas/:entity',
      summary: 'Get target schema fields and alias dictionary for CSV mapping',
      tags: ['CSV Import'],
      requiresAuth: true,
      responses: { '200': { description: 'Target entity schema' } },
    },
    {
      method: 'post',
      path: '/api/v1/csv-import/batches/stage',
      summary: 'Parse raw CSV, auto-map columns, validate rows, and detect fuzzy duplicates',
      tags: ['CSV Import'],
      requiresAuth: true,
      responses: { '201': { description: 'Batch staged with dry-run report' } },
    },
    {
      method: 'put',
      path: '/api/v1/csv-import/batches/:id/mapping',
      summary: 'Re-map columns or transform rules and re-validate staged batch',
      tags: ['CSV Import'],
      requiresAuth: true,
      responses: { '200': { description: 'Batch re-validated' } },
    },
    {
      method: 'post',
      path: '/api/v1/csv-import/batches/:id/commit',
      summary: 'Commit validated staged rows into JobTrack entities',
      tags: ['CSV Import'],
      requiresAuth: true,
      responses: { '200': { description: 'Batch committed' } },
    },
    {
      method: 'post',
      path: '/api/v1/csv-import/batches/:id/rollback',
      summary: 'Rollback a committed CSV import batch',
      tags: ['CSV Import'],
      requiresAuth: true,
      responses: { '200': { description: 'Batch rolled back' } },
    },
    {
      method: 'get',
      path: '/api/v1/csv-import/batches/:id/errors.csv',
      summary: 'Download failed and duplicate rows from an import batch as CSV',
      tags: ['CSV Import'],
      requiresAuth: true,
      responses: { '200': { description: 'Error CSV download' } },
    },
  ]);

  router.get('/schemas/:entity', (req, res, next) => {
    try {
      requirePrincipal(req);
      const parsedEntity = ImportEntitySchema.parse(String(req.params.entity ?? 'applications'));
      res.json(
        okEnvelope(
          {
            entity: parsedEntity,
            fields: ENTITY_FIELD_RULES[parsedEntity],
          },
          undefined,
          getRequestId(req, res)
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.get('/profiles', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.listImportProfiles(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/profiles',
    validateRequest({ body: CreateImportProfileInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateImportProfileInputSchema>>(req);
        const profiles = service.saveImportProfile(principal, body);
        res.status(201).json(okEnvelope(profiles, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/batches',
    validateRequest({ query: ListBatchesQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListBatchesQuerySchema>>(req);
        const result = service.listBatches(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/batches/stage',
    validateRequest({ body: StageCsvBatchInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof StageCsvBatchInputSchema>>(req);
        const staged = service.stageCsvBatch(principal, body);
        res.status(201).json(okEnvelope(staged, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/batches/:id', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const detail = service.getBatchDetail(principal, String(req.params.id ?? ''));
      res.json(okEnvelope(detail, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/batches/:id/mapping',
    validateRequest({ body: UpdateBatchMappingInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateBatchMappingInputSchema>>(req);
        const updated = service.updateBatchMapping(principal, String(req.params.id ?? ''), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/batches/:id/resolve',
    validateRequest({ body: ResolveRowActionInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof ResolveRowActionInputSchema>>(req);
        const updated = service.resolveRowActions(principal, String(req.params.id ?? ''), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/batches/:id/commit', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const committed = service.commitBatch(principal, String(req.params.id ?? ''));
      res.json(okEnvelope(committed, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/batches/:id/rollback', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const rolledBack = service.rollbackBatch(principal, String(req.params.id ?? ''));
      res.json(okEnvelope(rolledBack, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/batches/:id/errors.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const csv = service.exportBatchErrorsCsv(principal, String(req.params.id ?? ''));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="csv-import-errors.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
