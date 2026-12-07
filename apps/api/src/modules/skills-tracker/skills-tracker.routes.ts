import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { SkillsTrackerService } from './skills-tracker.service.js';
import {
  AddSkillAssessmentInputSchema,
  AddSkillEvidenceInputSchema,
  BatchAssessSkillsInputSchema,
  CreateSkillLearningGoalInputSchema,
  LogSkillPracticeInputSchema,
  SkillGapQuerySchema,
  UpsertSkillInventoryInputSchema,
} from './skills-tracker.types.js';

export function createSkillsTrackerRouter(
  deps: {
    skillsService: SkillsTrackerService;
    authenticate: RequestHandler;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/skills-tracker/dashboard',
      summary: 'Load skill inventory, decay retention, category rollup, and target role readiness',
      tags: ['Skills Tracker'],
      requiresAuth: true,
      responses: { '200': { description: 'Skills tracking dashboard payload' } },
    },
    {
      method: 'put',
      path: '/api/v1/skills-tracker/skills',
      summary: 'Create or update a tracked skill in the user proficiency inventory',
      tags: ['Skills Tracker'],
      requiresAuth: true,
      responses: { '200': { description: 'Skill inventory item saved' } },
    },
    {
      method: 'post',
      path: '/api/v1/skills-tracker/skills/:skillId/practice',
      summary: 'Log a skill practice session and refresh Ebbinghaus retention score',
      tags: ['Skills Tracker'],
      requiresAuth: true,
      responses: { '201': { description: 'Practice session recorded' } },
    },
    {
      method: 'post',
      path: '/api/v1/skills-tracker/skills/:skillId/evidence',
      summary: 'Attach proof-of-work evidence to strengthen skill half-life',
      tags: ['Skills Tracker'],
      requiresAuth: true,
      responses: { '201': { description: 'Skill evidence added' } },
    },
  ]);

  router.get(
    '/dashboard',
    validateRequest({ query: SkillGapQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof SkillGapQuerySchema>>(req);
        const payload = deps.skillsService.listSkillsDashboard(principal, query.roleName);
        res.json(okEnvelope(payload, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/skills',
    validateRequest({ body: UpsertSkillInventoryInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertSkillInventoryInputSchema>>(req);
        const saved = deps.skillsService.upsertSkill(principal, body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/skills/:skillId/practice',
    validateRequest({ body: LogSkillPracticeInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof LogSkillPracticeInputSchema>>(req);
        const result = deps.skillsService.logPracticeSession(
          principal,
          String(req.params.skillId),
          body
        );
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/skills/:skillId/evidence',
    validateRequest({ body: AddSkillEvidenceInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddSkillEvidenceInputSchema>>(req);
        const created = deps.skillsService.addEvidence(
          principal,
          String(req.params.skillId),
          body
        );
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/skills/:skillId/assessments',
    validateRequest({ body: AddSkillAssessmentInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddSkillAssessmentInputSchema>>(req);
        const result = deps.skillsService.addAssessment(
          principal,
          String(req.params.skillId),
          body
        );
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const roleName =
        typeof req.query.roleName === 'string'
          ? req.query.roleName
          : 'Staff Distributed Systems Engineer';
      const csv = deps.skillsService.exportSkillsCsv(principal, roleName);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/skills/:skillId/deep-dive', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const report = deps.skillsService.getSkillDeepDive(principal, String(req.params.skillId));
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/goals', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const goals = deps.skillsService.listLearningGoals(principal);
      res.json(okEnvelope(goals, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/goals',
    validateRequest({ body: CreateSkillLearningGoalInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateSkillLearningGoalInputSchema>>(req);
        const created = deps.skillsService.createLearningGoal(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/skills/batch-assess',
    validateRequest({ body: BatchAssessSkillsInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof BatchAssessSkillsInputSchema>>(req);
        const result = deps.skillsService.batchAssessSkills(principal, body);
        res.json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/analytics/synergies', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const recs = deps.skillsService.getSynergyRecommendations(principal);
      res.json(okEnvelope(recs, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
