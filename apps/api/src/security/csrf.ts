import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AuthorizationError } from '@jobtrack/shared';

export interface CsrfTokenPair {
  nonce: string;
  token: string;
  cookieValue: string;
}

export interface CsrfMiddlewareOptions {
  secret: string;
  cookieName?: string;
  headerName?: string;
  ignoredMethods?: readonly string[];
  exemptStatelessBearer?: boolean;
  exemptPaths?: readonly string[];
}

const DEFAULT_IGNORED_METHODS = ['GET', 'HEAD', 'OPTIONS'];

export class CsrfTokenService {
  private readonly secret: string;

  constructor(secret: string) {
    if (!secret || secret.length < 16) {
      throw new Error('CSRF secret must be at least 16 characters');
    }
    this.secret = secret;
  }

  private sign(nonce: string, sessionSeed: string): string {
    return createHmac('sha256', this.secret).update(`${nonce}.${sessionSeed}`).digest('base64url');
  }

  issueToken(sessionSeed = 'anonymous'): CsrfTokenPair {
    const nonce = randomBytes(18).toString('base64url');
    const signature = this.sign(nonce, sessionSeed);
    const token = `${nonce}.${signature}`;
    return {
      nonce,
      token,
      cookieValue: token,
    };
  }

  verifyToken(headerToken: string | undefined, cookieToken: string | undefined, sessionSeed = 'anonymous'): boolean {
    if (!headerToken || !cookieToken) return false;
    if (headerToken.length !== cookieToken.length) return false;

    const headerParts = headerToken.split('.');
    if (headerParts.length !== 2) return false;
    const [nonce, providedSig] = headerParts;
    if (!nonce || !providedSig) return false;

    const expectedSig = this.sign(nonce, sessionSeed);
    const headerBuf = Buffer.from(headerToken, 'utf8');
    const cookieBuf = Buffer.from(cookieToken, 'utf8');
    const sigBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (sigBuf.length !== expectedBuf.length) return false;

    return timingSafeEqual(headerBuf, cookieBuf) && timingSafeEqual(sigBuf, expectedBuf);
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = decodeURIComponent(part.slice(0, idx).trim());
    const value = decodeURIComponent(part.slice(idx + 1).trim());
    result[name] = value;
  }
  return result;
}

export function createCsrfMiddleware(options: CsrfMiddlewareOptions) {
  const service = new CsrfTokenService(options.secret);
  const cookieName = options.cookieName ?? 'jt_csrf';
  const headerName = (options.headerName ?? 'x-csrf-token').toLowerCase();
  const ignoredMethods = new Set(options.ignoredMethods ?? DEFAULT_IGNORED_METHODS);
  const exemptStatelessBearer = options.exemptStatelessBearer ?? true;
  const exemptPaths = new Set(options.exemptPaths ?? []);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (exemptPaths.has(req.path)) {
      next();
      return;
    }

    const authHeader = req.header('authorization') ?? '';
    const apiKeyHeader = req.header('x-api-key') ?? '';
    if (exemptStatelessBearer && (authHeader.startsWith('Bearer ') || apiKeyHeader.length > 0)) {
      next();
      return;
    }

    const cookies = parseCookieHeader(req.header('cookie'));
    const existingCookie = cookies[cookieName];

    if (ignoredMethods.has(req.method.toUpperCase())) {
      if (!existingCookie) {
        const pair = service.issueToken();
        res.setHeader(
          'Set-Cookie',
          `${cookieName}=${encodeURIComponent(pair.cookieValue)}; Path=/; SameSite=Strict`,
        );
      }
      next();
      return;
    }

    const headerToken = req.header(headerName);
    if (!service.verifyToken(headerToken, existingCookie)) {
      next(new AuthorizationError('Invalid or missing CSRF verification token'));
      return;
    }

    next();
  };
}
