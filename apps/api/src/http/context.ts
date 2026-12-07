import type { Request, Response } from 'express';
import { generateSortableId, type UserRole } from '@jobtrack/shared';

export interface AuthPrincipal {
  userId: string;
  email: string;
  role: UserRole;
  sessionId?: string;
  organizationId?: string;
  scopes: string[];
}

export interface RequestContext {
  requestId: string;
  startedAtMs: number;
  ip: string;
  userAgent: string;
  principal?: AuthPrincipal;
}

const CONTEXT_SYMBOL = Symbol('jobtrack.requestContext');

type RequestWithContext = Request & {
  [CONTEXT_SYMBOL]?: RequestContext;
};

export function initRequestContext(req: Request): RequestContext {
  const headerId = req.header('x-request-id');
  const requestId =
    headerId && /^[a-zA-Z0-9_-]{6,64}$/.test(headerId)
      ? headerId
      : generateSortableId('evt');

  const ctx: RequestContext = {
    requestId,
    startedAtMs: Date.now(),
    ip: req.ip || req.socket.remoteAddress || 'unknown',
    userAgent: req.header('user-agent') || 'unknown',
  };
  (req as RequestWithContext)[CONTEXT_SYMBOL] = ctx;
  return ctx;
}

export function getRequestContext(req: Request): RequestContext {
  const existing = (req as RequestWithContext)[CONTEXT_SYMBOL];
  if (existing) return existing;
  return initRequestContext(req);
}

export function setRequestPrincipal(req: Request, principal: AuthPrincipal): void {
  const ctx = getRequestContext(req);
  ctx.principal = principal;
}

export function getAuthenticatedPrincipal(req: Request): AuthPrincipal | undefined {
  return getRequestContext(req).principal;
}

export function getRequestId(req: Request, res?: Response): string {
  const fromCtx = (req as RequestWithContext)[CONTEXT_SYMBOL]?.requestId;
  if (fromCtx) return fromCtx;
  const fromHeader = res?.getHeader('x-request-id');
  if (typeof fromHeader === 'string') return fromHeader;
  return initRequestContext(req).requestId;
}
