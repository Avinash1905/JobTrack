import type { NextFunction, Request, Response } from 'express';
import { AuthenticationError, isExpired, type UserRole } from '@jobtrack/shared';
import { sha256Hex } from '@jobtrack/shared/crypto';
import {
  getAuthenticatedPrincipal,
  setRequestPrincipal,
  type AuthPrincipal,
} from '../../http/context.js';
import type { JwtService } from './jwt.service.js';
import type { ApiKeyRepository, SessionRepository, UserRepository } from './user.repository.js';
import type { RbacService } from '../rbac/rbac.service.js';

export interface AuthMiddlewareDeps {
  jwtService: JwtService;
  userRepo: UserRepository;
  sessionRepo: SessionRepository;
  apiKeyRepo: ApiKeyRepository;
  rbacService: RbacService;
}

export function createAuthenticateMiddleware(deps: AuthMiddlewareDeps) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const authHeader = req.header('authorization');
      const apiKeyHeader = req.header('x-api-key');

      if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
        const token = authHeader.slice(7).trim();
        const claims = deps.jwtService.verifyAccessToken(token);
        const session = deps.sessionRepo.findById(claims.sid);
        if (!session || session.revokedAt || isExpired(session.expiresAt)) {
          throw new AuthenticationError('Session has been revoked or expired');
        }
        const user = deps.userRepo.findById(claims.sub);
        if (!user || user.status !== 'active') {
          throw new AuthenticationError('User account is not active');
        }

        setRequestPrincipal(req, {
          userId: user.id,
          email: user.email,
          role: user.role,
          sessionId: session.id,
          organizationId: user.organizationId ?? undefined,
          scopes: claims.scopes,
        });
        next();
        return;
      }

      if (apiKeyHeader) {
        const keyHash = sha256Hex(apiKeyHeader.trim());
        const apiKey = deps.apiKeyRepo.findByKeyHash(keyHash);
        if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && isExpired(apiKey.expiresAt))) {
          throw new AuthenticationError('Invalid or revoked API key');
        }
        const user = deps.userRepo.findById(apiKey.userId);
        if (!user || user.status !== 'active') {
          throw new AuthenticationError('API key owner account is not active');
        }

        deps.apiKeyRepo.updateById(apiKey.id, { last_used_at: new Date().toISOString() });
        setRequestPrincipal(req, {
          userId: user.id,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId ?? undefined,
          scopes: apiKey.scopes,
        });
        next();
        return;
      }

      throw new AuthenticationError('Missing Authorization bearer token or X-API-Key header');
    } catch (err) {
      next(err);
    }
  };
}

export function requirePrincipal(req: Request): AuthPrincipal {
  const principal = getAuthenticatedPrincipal(req);
  if (!principal) {
    throw new AuthenticationError('Authentication required');
  }
  return principal;
}

export function requirePermission(rbac: RbacService, permission: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const principal = requirePrincipal(req);
      rbac.assertPermission(principal, permission);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRoles(rbac: RbacService, roles: readonly UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const principal = requirePrincipal(req);
      rbac.assertAnyRole(principal, roles);
      next();
    } catch (err) {
      next(err);
    }
  };
}
