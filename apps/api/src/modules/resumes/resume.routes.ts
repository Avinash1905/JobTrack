import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { ResumeService } from './resume.service.js';
import {
  AddResumeVersionInputSchema,
  CoverLetterInputSchema,
  CreateResumeInputSchema,
} from './resume.types.js';

export function createResumesRouter(
  deps: {
    resumeService: ResumeService;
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
      path: '/api/v1/resumes',
      summary: 'List candidate resumes',
      tags: ['Resumes'],
      requiresAuth: true,
      responses: { '200': { description: 'Resume list' } },
    },
    {
      method: 'post',
      path: '/api/v1/resumes',
      summary: 'Create a structured resume with version 1',
      tags: ['Resumes'],
      requiresAuth: true,
      responses: { '201': { description: 'Resume created' } },
    },
    {
      method: 'get',
      path: '/api/v1/resumes/:id/export',
      summary: 'Export resume in Markdown, JSON Resume, or PDF format',
      tags: ['Resumes'],
      requiresAuth: true,
      responses: { '200': { description: 'Rendered resume artifact' } },
    },
  ]);

  router.get('/cover-letters', requirePermission(deps.rbacService, 'resume:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.resumeService.listCoverLetters(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/cover-letters',
    requirePermission(deps.rbacService, 'resume:write'),
    validateRequest({ body: CoverLetterInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CoverLetterInputSchema>>(req);
      const created = deps.resumeService.createCoverLetter(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/cover-letters/generate',
    requirePermission(deps.rbacService, 'resume:write'),
    validateRequest({
      body: z.object({
        resumeId: z.string().min(4),
        companyName: z.string().min(1),
        roleTitle: z.string().min(2),
        tone: z.enum(['professional', 'enthusiastic', 'concise', 'technical']).default('professional'),
        highlights: z.array(z.string()).optional(),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{
          resumeId: string;
          companyName: string;
          roleTitle: string;
          tone: 'professional' | 'enthusiastic' | 'concise' | 'technical';
          highlights?: string[];
        }>(req);
        const created = deps.resumeService.generateTailoredCoverLetterDraft(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/', requirePermission(deps.rbacService, 'resume:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.resumeService.listResumes(principal), undefined, getRequestId(req, res)));
  });

  router.post(
    '/',
    requirePermission(deps.rbacService, 'resume:write'),
    validateRequest({ body: CreateResumeInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateResumeInputSchema>>(req);
      const created = deps.resumeService.createResume(principal, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.get('/:id', requirePermission(deps.rbacService, 'resume:read'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const bundle = deps.resumeService.getResumeWithVersions(principal, String(req.params.id));
      res.json(okEnvelope(bundle, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/versions',
    requirePermission(deps.rbacService, 'resume:write'),
    validateRequest({ body: AddResumeVersionInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof AddResumeVersionInputSchema>>(req);
        const result = deps.resumeService.addVersion(principal, String(req.params.id), body);
        res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/diff',
    requirePermission(deps.rbacService, 'resume:read'),
    validateRequest({
      query: z.object({
        from: z.coerce.number().int().min(1),
        to: z.coerce.number().int().min(1),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { from: number; to: number }>(req);
        const diff = deps.resumeService.diffVersions(
          principal,
          String(req.params.id),
          query.from,
          query.to
        );
        res.json(okEnvelope(diff, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/export',
    requirePermission(deps.rbacService, 'resume:read'),
    validateRequest({
      query: z.object({
        format: z.enum(['markdown', 'json', 'pdf']).default('markdown'),
        version: z.coerce.number().int().min(1).optional(),
      }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, { format: 'markdown' | 'json' | 'pdf'; version?: number }>(
          req
        );
        const exported = deps.resumeService.exportResume(
          principal,
          String(req.params.id),
          query.format,
          query.version
        );
        res.setHeader('Content-Type', exported.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
        res.send(exported.payload);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/:id', requirePermission(deps.rbacService, 'resume:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      deps.resumeService.deleteResume(principal, String(req.params.id));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
