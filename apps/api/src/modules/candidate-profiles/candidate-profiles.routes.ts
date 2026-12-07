import { Router, type NextFunction, type Request, type Response } from 'express';
import { okEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { CandidateProfilesService } from './candidate-profiles.service.js';
import {
  CreateImpactBodySchema,
  CreateVariantBodySchema,
  CreateWorkSampleBodySchema,
  IdParamSchema,
  UpdateVariantBodySchema,
  UpsertPreferencesBodySchema,
  UpsertSkillBodySchema,
  type CreateImpactBody,
  type CreateVariantBody,
  type CreateWorkSampleBody,
  type UpdateVariantBody,
  type UpsertPreferencesBody,
  type UpsertSkillBody,
} from './candidate-profiles.types.js';

export interface CandidateProfilesRouterDeps {
  db: DatabaseConnection;
  authenticate: (req: Request, res: Response, next: NextFunction) => void;
}

export function createCandidateProfilesRouter(
  deps: CandidateProfilesRouterDeps,
  registry: OpenApiRegistry
): Router {
  const router = Router();
  const service = new CandidateProfilesService(deps.db);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/candidate-profiles/variants',
      summary: 'List targeted candidate profile variants',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Profile variants list' } },
    },
    {
      method: 'post',
      path: '/api/v1/candidate-profiles/variants',
      summary: 'Create a targeted role profile variant',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '201': { description: 'Variant created' } },
    },
    {
      method: 'patch',
      path: '/api/v1/candidate-profiles/variants/:id',
      summary: 'Update a candidate profile variant',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Variant updated' } },
    },
    {
      method: 'delete',
      path: '/api/v1/candidate-profiles/variants/:id',
      summary: 'Delete a candidate profile variant',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Variant deleted' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-profiles/skills',
      summary: 'List candidate verified skill proficiency matrix',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Skill matrix entries' } },
    },
    {
      method: 'put',
      path: '/api/v1/candidate-profiles/skills',
      summary: 'Upsert skill proficiency and verification evidence',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Skill matrix entry saved' } },
    },
    {
      method: 'delete',
      path: '/api/v1/candidate-profiles/skills/:id',
      summary: 'Delete skill matrix entry',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Skill deleted' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-profiles/impacts',
      summary: 'List quantified career impact highlights',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Impact highlights list' } },
    },
    {
      method: 'post',
      path: '/api/v1/candidate-profiles/impacts',
      summary: 'Create quantified STAR impact highlight',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '201': { description: 'Impact highlight created' } },
    },
    {
      method: 'delete',
      path: '/api/v1/candidate-profiles/impacts/:id',
      summary: 'Delete impact highlight',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Impact deleted' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-profiles/work-samples',
      summary: 'List portfolio work samples',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Work samples list' } },
    },
    {
      method: 'post',
      path: '/api/v1/candidate-profiles/work-samples',
      summary: 'Create portfolio work sample',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '201': { description: 'Work sample created' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-profiles/preferences',
      summary: 'Get candidate work authorization and compensation preferences',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Career preferences' } },
    },
    {
      method: 'put',
      path: '/api/v1/candidate-profiles/preferences',
      summary: 'Upsert career preferences',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Preferences saved' } },
    },
    {
      method: 'post',
      path: '/api/v1/candidate-profiles/audit',
      summary: 'Run deterministic completeness & seniority calibration audit',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Profile readiness audit report' } },
    },
    {
      method: 'get',
      path: '/api/v1/candidate-profiles/export',
      summary: 'Export full candidate dossier JSON',
      tags: ['CandidateProfiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Candidate dossier JSON' } },
    },
  ]);

  router.use(deps.authenticate);

  router.get('/variants', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listVariants(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/variants',
    validateRequest({ body: CreateVariantBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateVariantBody>(req);
      res.status(201).json(okEnvelope(service.createVariant(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/variants/:id',
    validateRequest({ params: IdParamSchema, body: UpdateVariantBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<UpdateVariantBody, unknown, { id: string }>(req);
      res.json(okEnvelope(service.updateVariant(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/variants/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteVariant(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get('/skills', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listSkills(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/skills',
    validateRequest({ body: UpsertSkillBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<UpsertSkillBody>(req);
      res.json(okEnvelope(service.upsertSkill(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/skills/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteSkill(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get('/impacts', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listImpacts(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/impacts',
    validateRequest({ body: CreateImpactBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateImpactBody>(req);
      res.status(201).json(okEnvelope(service.createImpact(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.delete(
    '/impacts/:id',
    validateRequest({ params: IdParamSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params } = getValidated<unknown, unknown, { id: string }>(req);
      res.json(okEnvelope(service.deleteImpact(principal, params.id), undefined, getRequestId(req, res)));
    }
  );

  router.get('/work-samples', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listWorkSamples(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/work-samples',
    validateRequest({ body: CreateWorkSampleBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<CreateWorkSampleBody>(req);
      res.status(201).json(okEnvelope(service.createWorkSample(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/preferences', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.getPreferences(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/preferences',
    validateRequest({ body: UpsertPreferencesBodySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<UpsertPreferencesBody>(req);
      res.json(okEnvelope(service.upsertPreferences(principal, body), undefined, getRequestId(req, res)));
    }
  );

  router.post('/audit', (req, res) => {
    const principal = requirePrincipal(req);
    const variantId = typeof req.body?.variantId === 'string' ? req.body.variantId : undefined;
    res.json(okEnvelope(service.runProfileAudit(principal, variantId), undefined, getRequestId(req, res)));
  });

  router.get('/export', (req, res) => {
    const principal = requirePrincipal(req);
    if (req.query.format === 'markdown') {
      const variantId = typeof req.query.variantId === 'string' ? req.query.variantId : undefined;
      const md = service.exportMarkdownDossier(principal, variantId);
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="candidate-dossier.md"');
      res.send(md);
      return;
    }
    res.json(okEnvelope(service.exportDossierJson(principal), undefined, getRequestId(req, res)));
  });

  router.post('/role-fit', (req, res) => {
    const principal = requirePrincipal(req);
    const roleFamily =
      typeof req.body?.targetRoleFamily === 'string' ? req.body.targetRoleFamily : 'backend_engineering';
    const seniority =
      typeof req.body?.targetSeniority === 'string' ? req.body.targetSeniority : 'senior';
    const validSeniorities = ['intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive'] as const;
    const matchedSeniority = validSeniorities.find((s) => s === seniority) ?? 'senior';
    res.json(
      okEnvelope(
        service.evaluateRoleFit(principal, roleFamily, matchedSeniority),
        undefined,
        getRequestId(req, res)
      )
    );
  });

  return router;
}
