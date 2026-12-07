import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { FacetedSearchService } from './faceted-search.service.js';
import {
  CreatePresetRequestSchema,
  CreateSynonymRuleSchema,
  ExecuteSearchRequestSchema,
  ListPresetsQuerySchema,
  PresetIdParamSchema,
  SharePresetBodySchema,
  UpdatePresetRequestSchema,
} from './faceted-search.types.js';

export function createFacetedSearchRouter(
  deps: {
    facetedSearchService: FacetedSearchService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/faceted-search/query',
      summary: 'Execute boolean and multi-facet job search with distribution histograms',
      tags: ['Search Filters'],
      requiresAuth: true,
      requestBodyDescription: 'Boolean query string, facet filters, sort configuration, and pagination',
      responses: { '200': { description: 'Ranked hits with facet counts and relaxation suggestions' } },
    },
    {
      method: 'get',
      path: '/api/v1/faceted-search/presets',
      summary: 'List saved search filter presets',
      tags: ['Search Filters'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated list of search presets' } },
    },
    {
      method: 'post',
      path: '/api/v1/faceted-search/presets',
      summary: 'Create a reusable search filter preset',
      tags: ['Search Filters'],
      requiresAuth: true,
      requestBodyDescription: 'Preset metadata, query syntax, facet payload, and alert cadence',
      responses: { '201': { description: 'Created search preset' } },
    },
    {
      method: 'get',
      path: '/api/v1/faceted-search/analytics',
      summary: 'Get search execution telemetry and zero-result diagnostics',
      tags: ['Search Filters'],
      requiresAuth: true,
      responses: { '200': { description: 'Search analytics overview' } },
    },
    {
      method: 'get',
      path: '/api/v1/faceted-search/export',
      summary: 'Export saved search filter presets as JSON or CSV',
      tags: ['Search Filters'],
      requiresAuth: true,
      responses: { '200': { description: 'Exported preset bundle' } },
    },
  ]);

  router.post(
    '/query',
    validateRequest({ body: ExecuteSearchRequestSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof ExecuteSearchRequestSchema>>(req);
        const result = deps.facetedSearchService.executeSearch(principal, body);
        res.json(
          okEnvelope(
            {
              hits: result.hits,
              pagination: result.pagination,
              facetDistribution: result.facetDistribution,
              relaxationSuggestions: result.relaxationSuggestions,
              effectiveFacets: result.effectiveFacets,
              parsedQuery: result.parsedQuery,
              latencyMs: result.latencyMs,
            },
            undefined,
            getRequestId(req, res)
          )
        );
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/presets',
    validateRequest({ query: ListPresetsQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListPresetsQuerySchema>>(req);
        const result = deps.facetedSearchService.listPresets(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/presets',
    validateRequest({ body: CreatePresetRequestSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreatePresetRequestSchema>>(req);
        const created = deps.facetedSearchService.createPreset(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/presets/:presetId',
    validateRequest({ params: PresetIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof PresetIdParamSchema>>(req);
        const preset = deps.facetedSearchService.getPreset(principal, params.presetId);
        res.json(okEnvelope(preset, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/presets/:presetId',
    validateRequest({ params: PresetIdParamSchema, body: UpdatePresetRequestSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof UpdatePresetRequestSchema>,
          unknown,
          z.infer<typeof PresetIdParamSchema>
        >(req);
        const updated = deps.facetedSearchService.updatePreset(principal, params.presetId, body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/presets/:presetId',
    validateRequest({ params: PresetIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, z.infer<typeof PresetIdParamSchema>>(req);
        const deleted = deps.facetedSearchService.deletePreset(principal, params.presetId);
        res.json(okEnvelope(deleted, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/presets/:presetId/clone',
    validateRequest({
      params: PresetIdParamSchema,
      body: z.object({ name: z.string().trim().min(2).max(80).optional() }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          { name?: string },
          unknown,
          z.infer<typeof PresetIdParamSchema>
        >(req);
        const cloned = deps.facetedSearchService.clonePreset(principal, params.presetId, body.name);
        res.status(201).json(okEnvelope(cloned, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/presets/:presetId/share',
    validateRequest({ params: PresetIdParamSchema, body: SharePresetBodySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params, body } = getValidated<
          z.infer<typeof SharePresetBodySchema>,
          unknown,
          z.infer<typeof PresetIdParamSchema>
        >(req);
        const shared = deps.facetedSearchService.sharePreset(
          principal,
          params.presetId,
          body.recipientUserId,
          body.permissionLevel
        );
        res.json(okEnvelope(shared, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/synonyms', (_req, res, next) => {
    try {
      const rules = deps.facetedSearchService.listSynonyms();
      res.json(okEnvelope(rules, undefined, getRequestId(_req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/synonyms',
    validateRequest({ body: CreateSynonymRuleSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateSynonymRuleSchema>>(req);
        const rule = deps.facetedSearchService.createSynonymRule(principal, body);
        res.status(201).json(okEnvelope(rule, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/analytics', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const overview = deps.facetedSearchService.getAnalytics(principal);
      res.json(okEnvelope(overview, undefined, getRequestId(req, res)));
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
        const bundle = deps.facetedSearchService.exportPresetsBundle(principal, query.format);
        res.json(okEnvelope(bundle, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
