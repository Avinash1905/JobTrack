import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { SkillsRoadmapService } from './skills-roadmap.service.js';
import {
  CreateRoadmapSchema,
  LogStudySessionSchema,
  UpsertUserSkillSchema,
} from './skills.types.js';

export function createSkillsRoadmapRouter(
  deps: {
    skillsService: SkillsRoadmapService;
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
      path: '/api/v1/skills/catalog',
      summary: 'List platform skills catalog with market demand index',
      tags: ['Skills'],
      requiresAuth: true,
      responses: { '200': { description: 'Skill catalog' } },
    },
    {
      method: 'get',
      path: '/api/v1/skills/gap-analysis',
      summary: 'Analyze skill gaps against target role benchmark',
      tags: ['Skills'],
      requiresAuth: true,
      responses: { '200': { description: 'Skill gap report' } },
    },
    {
      method: 'post',
      path: '/api/v1/skills/roadmaps',
      summary: 'Create a structured career roadmap with weekly milestones',
      tags: ['Roadmaps'],
      requiresAuth: true,
      responses: { '201': { description: 'Career roadmap created' } },
    },
  ]);

  router.get('/catalog', requirePermission(deps.rbacService, 'skills:read'), (req, res) => {
    res.json(okEnvelope(deps.skillsService.listCatalog(), undefined, getRequestId(req, res)));
  });

  router.get('/mine', requirePermission(deps.rbacService, 'skills:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.skillsService.listUserSkills(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/mine',
    requirePermission(deps.rbacService, 'skills:write'),
    validateRequest({ body: UpsertUserSkillSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof UpsertUserSkillSchema>>(req);
      const saved = deps.skillsService.upsertUserSkill(principal, body);
      res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
    }
  );

  router.get(
    '/gap-analysis',
    requirePermission(deps.rbacService, 'skills:read'),
    validateRequest({
      query: z.object({ targetRole: z.string().min(2).default('Full-Stack Engineer') }),
    }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<unknown, { targetRole: string }>(req);
      res.json(
        okEnvelope(
          deps.skillsService.analyzeSkillGap(principal, query.targetRole),
          undefined,
          getRequestId(req, res)
        )
      );
    }
  );

  router.get('/roadmaps', requirePermission(deps.rbacService, 'skills:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.skillsService.listRoadmaps(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/roadmaps',
    requirePermission(deps.rbacService, 'skills:write'),
    validateRequest({ body: CreateRoadmapSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateRoadmapSchema>>(req);
      const created = deps.skillsService.createRoadmap(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.patch(
    '/roadmaps/:roadmapId/milestones/:milestoneId',
    requirePermission(deps.rbacService, 'skills:write'),
    validateRequest({
      body: z.object({ status: z.enum(['pending', 'in_progress', 'completed', 'skipped']) }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ status: 'pending' | 'in_progress' | 'completed' | 'skipped' }>(
          req
        );
        const updated = deps.skillsService.updateMilestoneStatus(
          principal,
          String(req.params.roadmapId),
          String(req.params.milestoneId),
          body.status
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/study-sessions', requirePermission(deps.rbacService, 'skills:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.skillsService.getStudySummary(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/study-sessions',
    requirePermission(deps.rbacService, 'skills:write'),
    validateRequest({ body: LogStudySessionSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof LogStudySessionSchema>>(req);
      const created = deps.skillsService.logStudySession(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  return router;
}
