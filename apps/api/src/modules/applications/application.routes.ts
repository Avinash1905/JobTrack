import { Router } from 'express';
import { z } from 'zod';
import { ApplicationStatusSchema, okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { ApplicationPipelineService } from './application-pipeline.service.js';
import {
  CreateApplicationInputSchema,
  CreateNoteInputSchema,
  CreateReferralInputSchema,
  UpdateApplicationInputSchema,
} from './application.types.js';

const ApplicationListQuerySchema = z.object({
  status: ApplicationStatusSchema.optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  company: z.string().optional(),
  includeArchived: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export function createApplicationsRouter(
  deps: {
    appService: ApplicationPipelineService;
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
      path: '/api/v1/applications',
      summary: 'List candidate job applications',
      tags: ['Applications'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated applications' } },
    },
    {
      method: 'post',
      path: '/api/v1/applications',
      summary: 'Create a tracked job application',
      tags: ['Applications'],
      requiresAuth: true,
      responses: { '201': { description: 'Application created' } },
    },
    {
      method: 'get',
      path: '/api/v1/applications/board',
      summary: 'Get Kanban pipeline board grouped by stage',
      tags: ['Pipeline'],
      requiresAuth: true,
      responses: { '200': { description: 'Kanban columns and applications' } },
    },
    {
      method: 'post',
      path: '/api/v1/applications/:id/transition',
      summary: 'Transition application stage with WIP and state-machine guards',
      tags: ['Pipeline'],
      requiresAuth: true,
      responses: { '200': { description: 'Application stage updated' } },
    },
  ]);

  router.get(
    '/',
    requirePermission(deps.rbacService, 'application:read'),
    validateRequest({ query: ApplicationListQuerySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { query } = getValidated<unknown, z.infer<typeof ApplicationListQuerySchema>>(req);
      const result = deps.appService.listApplications(principal, query);
      res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
    }
  );

  router.post(
    '/',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({ body: CreateApplicationInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateApplicationInputSchema>>(req);
        const created = deps.appService.createApplication(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/board', requirePermission(deps.rbacService, 'application:read'), (req, res) => {
    const principal = requirePrincipal(req);
    const board = deps.appService.getKanbanBoard(principal);
    res.json(okEnvelope(board, undefined, getRequestId(req, res)));
  });

  router.get('/sla-alerts', requirePermission(deps.rbacService, 'application:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.appService.getSlaAlerts(principal), undefined, getRequestId(req, res)));
  });

  router.get('/stages', requirePermission(deps.rbacService, 'application:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(
      okEnvelope(deps.appService.ensureUserStages(principal.userId), undefined, getRequestId(req, res))
    );
  });

  router.patch(
    '/stages/:key',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({
      body: z.object({
        label: z.string().min(1).max(60).optional(),
        wipLimit: z.number().int().min(1).nullable().optional(),
        slaDays: z.number().int().min(1).nullable().optional(),
        color: z.string().max(24).optional(),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{
          label?: string;
          wipLimit?: number | null;
          slaDays?: number | null;
          color?: string;
        }>(req);
        const updated = deps.appService.updateStageConfig(
          principal.userId,
          String(req.params.key),
          body
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/bulk-transition',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({
      body: z.object({
        applicationIds: z.array(z.string().min(1)).min(1).max(100),
        targetStatus: ApplicationStatusSchema,
      }),
    }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<{
        applicationIds: string[];
        targetStatus: z.infer<typeof ApplicationStatusSchema>;
      }>(req);
      const outcome = deps.appService.bulkTransition(
        principal,
        body.applicationIds,
        body.targetStatus
      );
      res.json(okEnvelope(outcome, undefined, getRequestId(req, res)));
    }
  );

  router.get('/:id', requirePermission(deps.rbacService, 'application:read'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const app = deps.appService.getApplication(principal, String(req.params.id));
      res.json(okEnvelope(app, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({ body: UpdateApplicationInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateApplicationInputSchema>>(req);
        const updated = deps.appService.updateApplication(principal, String(req.params.id), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/:id', requirePermission(deps.rbacService, 'application:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      deps.appService.deleteApplication(principal, String(req.params.id));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/transition',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({
      body: z.object({
        targetStatus: ApplicationStatusSchema,
        note: z.string().max(500).optional(),
        enforceWipLimit: z.boolean().default(true),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{
          targetStatus: z.infer<typeof ApplicationStatusSchema>;
          note?: string;
          enforceWipLimit: boolean;
        }>(req);
        const updated = deps.appService.transitionStage(
          principal,
          String(req.params.id),
          body.targetStatus,
          body.note,
          body.enforceWipLimit
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id/events', requirePermission(deps.rbacService, 'application:read'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const events = deps.appService.listEvents(principal, String(req.params.id));
      res.json(okEnvelope(events, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/notes', requirePermission(deps.rbacService, 'application:read'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const notes = deps.appService.listNotes(principal, String(req.params.id));
      res.json(okEnvelope(notes, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/notes',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({ body: CreateNoteInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateNoteInputSchema>>(req);
        const created = deps.appService.addNote(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:id/notes/:noteId',
    requirePermission(deps.rbacService, 'application:write'),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        deps.appService.deleteNote(principal, String(req.params.id), String(req.params.noteId));
        res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id/referrals', requirePermission(deps.rbacService, 'application:read'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const list = deps.appService.listReferrals(principal, String(req.params.id));
      res.json(okEnvelope(list, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/referrals',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({ body: CreateReferralInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateReferralInputSchema>>(req);
        const created = deps.appService.addReferral(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id/referrals/:refId',
    requirePermission(deps.rbacService, 'application:write'),
    validateRequest({
      body: z.object({
        status: z.enum(['identified', 'requested', 'submitted', 'confirmed', 'declined']),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{
          status: 'identified' | 'requested' | 'submitted' | 'confirmed' | 'declined';
        }>(req);
        const updated = deps.appService.updateReferralStatus(
          principal,
          String(req.params.id),
          String(req.params.refId),
          body.status
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
