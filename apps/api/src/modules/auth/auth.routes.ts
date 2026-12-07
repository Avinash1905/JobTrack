import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope } from '@jobtrack/shared';
import { getRequestContext, getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { createAuthenticateMiddleware, requirePrincipal } from './auth.middleware.js';
import type { AuthService } from './auth.service.js';
import {
  ChangePasswordSchema,
  CreateApiKeySchema,
  LoginInputSchema,
  PasswordResetConfirmSchema,
  PasswordResetRequestSchema,
  RefreshTokenInputSchema,
  RegisterInputSchema,
} from './auth.types.js';
import type { MfaService } from './mfa.service.js';
import { ApiKeyRepository, SessionRepository, UserRepository } from './user.repository.js';
import type { JwtService } from './jwt.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import type { DatabaseConnection } from '../../db/index.js';

export interface AuthRouterDeps {
  db: DatabaseConnection;
  authService: AuthService;
  mfaService: MfaService;
  jwtService: JwtService;
  rbacService: RbacService;
}

export function createAuthRouter(deps: AuthRouterDeps, registry: OpenApiRegistry): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware({
    jwtService: deps.jwtService,
    userRepo: new UserRepository(deps.db),
    sessionRepo: new SessionRepository(deps.db),
    apiKeyRepo: new ApiKeyRepository(deps.db),
    rbacService: deps.rbacService,
  });

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/auth/register',
      summary: 'Register a new user account',
      tags: ['Auth'],
      requestBodyDescription: 'Registration credentials and role',
      responses: { '201': { description: 'User registered' } },
    },
    {
      method: 'post',
      path: '/api/v1/auth/login',
      summary: 'Authenticate user and issue access & refresh tokens',
      tags: ['Auth'],
      requestBodyDescription: 'Email, password, optional TOTP code',
      responses: { '200': { description: 'Authenticated or MFA challenge required' } },
    },
    {
      method: 'post',
      path: '/api/v1/auth/refresh',
      summary: 'Rotate refresh token and issue new access token',
      tags: ['Auth'],
      responses: { '200': { description: 'Tokens refreshed' } },
    },
    {
      method: 'get',
      path: '/api/v1/auth/me',
      summary: 'Get authenticated user profile and effective permissions',
      tags: ['Auth'],
      requiresAuth: true,
      responses: { '200': { description: 'Current user profile' } },
    },
    {
      method: 'post',
      path: '/api/v1/auth/mfa/enroll',
      summary: 'Start TOTP MFA device enrollment',
      tags: ['Auth'],
      requiresAuth: true,
      responses: { '201': { description: 'MFA secret and backup codes generated' } },
    },
    {
      method: 'post',
      path: '/api/v1/auth/api-keys',
      summary: 'Create scoped API key',
      tags: ['Auth'],
      requiresAuth: true,
      responses: { '201': { description: 'API key created' } },
    },
  ]);

  router.post('/register', validateRequest({ body: RegisterInputSchema }), async (req, res, next) => {
    try {
      const { body } = getValidated<z.infer<typeof RegisterInputSchema>>(req);
      const ctx = getRequestContext(req);
      const result = await deps.authService.register(body, {
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });
      res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/verify-email',
    validateRequest({ body: z.object({ token: z.string().min(10) }) }),
    (req, res, next) => {
      try {
        const { body } = getValidated<{ token: string }>(req);
        const user = deps.authService.verifyEmail(body.token);
        res.json(okEnvelope({ user }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/login', validateRequest({ body: LoginInputSchema }), async (req, res, next) => {
    try {
      const { body } = getValidated<z.infer<typeof LoginInputSchema>>(req);
      const ctx = getRequestContext(req);
      const result = await deps.authService.login(body, {
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });
      res.json(okEnvelope(result, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/mfa/challenge',
    validateRequest({
      body: z.object({
        challengeToken: z.string().min(10),
        code: z.string().min(6).max(16),
        deviceLabel: z.string().max(100).optional(),
      }),
    }),
    (req, res, next) => {
      try {
        const { body } = getValidated<{
          challengeToken: string;
          code: string;
          deviceLabel?: string;
        }>(req);
        const ctx = getRequestContext(req);
        const tokens = deps.authService.completeMfaLogin(
          body.challengeToken,
          body.code,
          { ipAddress: ctx.ip, userAgent: ctx.userAgent },
          body.deviceLabel
        );
        res.json(okEnvelope({ status: 'authenticated', tokens }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/refresh', validateRequest({ body: RefreshTokenInputSchema }), (req, res, next) => {
    try {
      const { body } = getValidated<z.infer<typeof RefreshTokenInputSchema>>(req);
      const ctx = getRequestContext(req);
      const tokens = deps.authService.refreshSession(body.refreshToken, {
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });
      res.json(okEnvelope(tokens, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', authenticate, (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const ctx = getRequestContext(req);
      if (principal.sessionId) {
        deps.authService.logout(principal.userId, principal.sessionId, {
          ipAddress: ctx.ip,
          userAgent: ctx.userAgent,
        });
      }
      res.json(okEnvelope({ loggedOut: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', authenticate, (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const user = deps.authService.getProfileSummary(principal.userId);
      const permissions = deps.rbacService.getPermissionsForRole(user.role);
      res.json(okEnvelope({ user, permissions }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/sessions', authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    const sessions = deps.authService.listSessions(principal.userId);
    res.json(okEnvelope(sessions, undefined, getRequestId(req, res)));
  });

  router.delete('/sessions/:id', authenticate, (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      deps.authService.revokeUserSession(principal.userId, String(req.params.id));
      res.json(okEnvelope({ revoked: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/password/reset-request',
    validateRequest({ body: PasswordResetRequestSchema }),
    (req, res) => {
      const { body } = getValidated<z.infer<typeof PasswordResetRequestSchema>>(req);
      const result = deps.authService.requestPasswordReset(body.email);
      res.json(
        okEnvelope(
          {
            accepted: true,
            ...(process.env.NODE_ENV !== 'production' && result.resetToken
              ? { devResetToken: result.resetToken }
              : {}),
          },
          undefined,
          getRequestId(req, res)
        )
      );
    }
  );

  router.post(
    '/password/reset-confirm',
    validateRequest({ body: PasswordResetConfirmSchema }),
    async (req, res, next) => {
      try {
        const { body } = getValidated<z.infer<typeof PasswordResetConfirmSchema>>(req);
        const ctx = getRequestContext(req);
        await deps.authService.confirmPasswordReset(body.token, body.newPassword, {
          ipAddress: ctx.ip,
          userAgent: ctx.userAgent,
        });
        res.json(okEnvelope({ passwordReset: true }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/password/change',
    authenticate,
    validateRequest({ body: ChangePasswordSchema }),
    async (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof ChangePasswordSchema>>(req);
        const ctx = getRequestContext(req);
        await deps.authService.changePassword(
          principal.userId,
          body.currentPassword,
          body.newPassword,
          { ipAddress: ctx.ip, userAgent: ctx.userAgent }
        );
        res.json(okEnvelope({ changed: true }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/mfa/enroll',
    authenticate,
    validateRequest({ body: z.object({ label: z.string().min(2).max(80).default('Authenticator') }) }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<{ label: string }>(req);
      const enrollment = deps.mfaService.enrollDevice(principal.userId, body.label);
      res.status(201).json(okEnvelope(enrollment, undefined, getRequestId(req, res)));
    }
  );

  router.post(
    '/mfa/verify',
    authenticate,
    validateRequest({
      body: z.object({ deviceId: z.string().min(4), code: z.string().min(6).max(8) }),
    }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ deviceId: string; code: string }>(req);
        const device = deps.mfaService.verifyEnrollment(principal.userId, body.deviceId, body.code);
        res.json(okEnvelope({ mfaEnabled: true, deviceId: device.id }, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/mfa/devices', authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.mfaService.listDevices(principal.userId), undefined, getRequestId(req, res)));
  });

  router.delete('/mfa', authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    deps.mfaService.disableMfa(principal.userId);
    res.json(okEnvelope({ mfaEnabled: false }, undefined, getRequestId(req, res)));
  });

  router.post(
    '/api-keys',
    authenticate,
    validateRequest({ body: CreateApiKeySchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof CreateApiKeySchema>>(req);
      const created = deps.authService.createApiKey(principal.userId, body);
      res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
    }
  );

  router.get('/api-keys', authenticate, (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.authService.listApiKeys(principal.userId), undefined, getRequestId(req, res)));
  });

  router.delete('/api-keys/:id', authenticate, (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      deps.authService.revokeApiKey(principal.userId, String(req.params.id));
      res.json(okEnvelope({ revoked: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
