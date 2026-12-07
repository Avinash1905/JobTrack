import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import {
  errorEnvelope,
  Logger,
  normalizeError,
  NotFoundError,
  ValidationError,
  type ErrorDetail,
} from '@jobtrack/shared';
import { getRequestContext, initRequestContext } from './context.js';

export function securityHeadersMiddleware() {
  return (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'");
    next();
  };
}

export function corsMiddleware(allowedOrigins: readonly string[]) {
  const allowAll = allowedOrigins.includes('*');
  const originSet = new Set(allowedOrigins);

  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.header('origin');
    if (origin && (allowAll || originSet.has(origin))) {
      res.setHeader('Access-Control-Allow-Origin', allowAll ? '*' : origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Request-Id, X-API-Key, X-CSRF-Token'
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

export function requestTracingMiddleware(logger: Logger) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ctx = initRequestContext(req);
    res.setHeader('X-Request-Id', ctx.requestId);

    res.on('finish', () => {
      const durationMs = Date.now() - ctx.startedAtMs;
      logger.info('http_request', {
        requestId: ctx.requestId,
        userId: ctx.principal?.userId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs,
        ip: ctx.ip,
      });
    });

    next();
  };
}

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

const VALIDATED_SYMBOL = Symbol('jobtrack.validated');

export interface ValidatedPayload<TBody = unknown, TQuery = unknown, TParams = unknown> {
  body: TBody;
  query: TQuery;
  params: TParams;
}

export function getValidated<TBody = unknown, TQuery = unknown, TParams = unknown>(
  req: Request
): ValidatedPayload<TBody, TQuery, TParams> {
  const stored = (req as Request & { [VALIDATED_SYMBOL]?: ValidatedPayload })[VALIDATED_SYMBOL];
  return (stored ?? { body: req.body, query: req.query, params: req.params }) as ValidatedPayload<
    TBody,
    TQuery,
    TParams
  >;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ErrorDetail[] = [];
    const payload: ValidatedPayload = {
      body: req.body,
      query: req.query,
      params: req.params,
    };

    if (schemas.params) {
      const res = schemas.params.safeParse(req.params);
      if (!res.success) {
        for (const issue of res.error.issues) {
          details.push({
            field: `params.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        payload.params = res.data;
      }
    }

    if (schemas.query) {
      const res = schemas.query.safeParse(req.query);
      if (!res.success) {
        for (const issue of res.error.issues) {
          details.push({
            field: `query.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        payload.query = res.data;
      }
    }

    if (schemas.body) {
      const res = schemas.body.safeParse(req.body);
      if (!res.success) {
        for (const issue of res.error.issues) {
          details.push({
            field: issue.path.join('.') || 'body',
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        payload.body = res.data;
        req.body = res.data;
      }
    }

    if (details.length > 0) {
      next(new ValidationError('Request validation failed', details));
      return;
    }

    (req as Request & { [VALIDATED_SYMBOL]?: ValidatedPayload })[VALIDATED_SYMBOL] = payload;
    next();
  };
}

export function notFoundMiddleware() {
  return (req: Request, _res: Response, next: NextFunction): void => {
    next(new NotFoundError('Route', `${req.method} ${req.path}`));
  };
}

export function errorHandlerMiddleware(logger: Logger) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    const ctx = getRequestContext(req);
    const appErr = normalizeError(err);

    if (!appErr.isOperational || appErr.statusCode >= 500) {
      logger.error('unhandled_request_error', {
        requestId: ctx.requestId,
        userId: ctx.principal?.userId,
        method: req.method,
        path: req.originalUrl,
        statusCode: appErr.statusCode,
        error: err,
      });
    }

    const problem = appErr.toProblemDetails(req.originalUrl, ctx.requestId);
    res.status(appErr.statusCode).json(errorEnvelope(problem, ctx.requestId));
  };
}
