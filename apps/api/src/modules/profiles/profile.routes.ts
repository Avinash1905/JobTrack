import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePermission, requirePrincipal } from '../auth/auth.middleware.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { ProfileService } from './profile.service.js';
import {
  CertificationInputSchema,
  EducationInputSchema,
  ExperienceInputSchema,
  ProjectInputSchema,
  UpsertProfileInputSchema,
} from './profile.types.js';

export function createProfilesRouter(
  deps: {
    profileService: ProfileService;
    rbacService: RbacService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/profiles/me',
      summary: 'Get authenticated candidate profile and portfolio completeness score',
      tags: ['Profiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Candidate profile bundle' } },
    },
    {
      method: 'put',
      path: '/api/v1/profiles/me',
      summary: 'Update candidate profile and portfolio settings',
      tags: ['Profiles'],
      requiresAuth: true,
      responses: { '200': { description: 'Profile updated' } },
    },
    {
      method: 'get',
      path: '/api/v1/profiles/public/:slug',
      summary: 'View public candidate portfolio by slug',
      tags: ['Profiles'],
      responses: { '200': { description: 'Public portfolio' }, '404': { description: 'Not found or private' } },
    },
  ]);

  router.get('/public/:slug', (req, res, next) => {
    try {
      const portfolio = deps.profileService.getPublicPortfolio(String(req.params.slug));
      res.json(okEnvelope(portfolio, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.use(deps.authenticate);

  router.get('/me', requirePermission(deps.rbacService, 'profile:read'), (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.profileService.getOrCreateMyProfile(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/me',
    requirePermission(deps.rbacService, 'profile:write'),
    validateRequest({ body: UpsertProfileInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertProfileInputSchema>>(req);
        res.json(okEnvelope(deps.profileService.upsertMyProfile(principal, body), undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/me/educations',
    requirePermission(deps.rbacService, 'profile:write'),
    validateRequest({ body: EducationInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof EducationInputSchema>>(req);
      const updated = deps.profileService.addEducation(principal, {
        institution: body.institution,
        degree: body.degree,
        fieldOfStudy: body.fieldOfStudy,
        startDate: body.startDate,
        endDate: body.endDate ?? null,
        gpa: body.gpa ?? null,
        highlights: body.highlights,
        sortOrder: body.sortOrder,
      });
      res.status(201).json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  router.delete('/me/educations/:id', requirePermission(deps.rbacService, 'profile:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const updated = deps.profileService.deleteEducation(principal, String(req.params.id));
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/me/experiences',
    requirePermission(deps.rbacService, 'profile:write'),
    validateRequest({ body: ExperienceInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof ExperienceInputSchema>>(req);
      const updated = deps.profileService.addExperience(principal, {
        company: body.company,
        title: body.title,
        location: body.location ?? null,
        employmentType: body.employmentType,
        startDate: body.startDate,
        endDate: body.endDate ?? null,
        isCurrent: body.isCurrent,
        summary: body.summary,
        achievements: body.achievements,
        skills: body.skills,
        sortOrder: body.sortOrder,
      });
      res.status(201).json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  router.delete('/me/experiences/:id', requirePermission(deps.rbacService, 'profile:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const updated = deps.profileService.deleteExperience(principal, String(req.params.id));
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/me/projects',
    requirePermission(deps.rbacService, 'profile:write'),
    validateRequest({ body: ProjectInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof ProjectInputSchema>>(req);
      const updated = deps.profileService.addProject(principal, {
        name: body.name,
        role: body.role ?? null,
        tagline: body.tagline,
        description: body.description,
        repoUrl: body.repoUrl ?? null,
        liveUrl: body.liveUrl ?? null,
        techStack: body.techStack,
        highlights: body.highlights,
        featured: body.featured,
        sortOrder: body.sortOrder,
      });
      res.status(201).json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  router.delete('/me/projects/:id', requirePermission(deps.rbacService, 'profile:write'), (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const updated = deps.profileService.deleteProject(principal, String(req.params.id));
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/me/certifications',
    requirePermission(deps.rbacService, 'profile:write'),
    validateRequest({ body: CertificationInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CertificationInputSchema>>(req);
      const updated = deps.profileService.addCertification(principal, {
        name: body.name,
        issuer: body.issuer,
        issuedAt: body.issuedAt,
        expiresAt: body.expiresAt ?? null,
        credentialId: body.credentialId ?? null,
        credentialUrl: body.credentialUrl ?? null,
      });
      res.status(201).json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  return router;
}
