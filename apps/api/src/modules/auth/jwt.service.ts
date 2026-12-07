import { createHmac } from 'node:crypto';
import { AuthenticationError, generateSortableId, type UserRole } from '@jobtrack/shared';
import { safeEqualStrings } from '@jobtrack/shared/crypto';

export interface AccessTokenClaims {
  sub: string;
  email: string;
  role: UserRole;
  sid: string;
  orgId?: string;
  scopes: string[];
  type: 'access';
  jti: string;
  iat: number;
  exp: number;
  iss: string;
}

export interface MfaChallengeClaims {
  sub: string;
  email: string;
  type: 'mfa_challenge';
  jti: string;
  iat: number;
  exp: number;
  iss: string;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecodeJson<T>(segment: string): T {
  const raw = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(raw) as T;
}

export class JwtService {
  private readonly accessSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly issuer: string;

  constructor(accessSecret: string, accessTtlSeconds = 900, issuer = 'jobtrack.api') {
    this.accessSecret = accessSecret;
    this.accessTtlSeconds = accessTtlSeconds;
    this.issuer = issuer;
  }

  signAccessToken(
    payload: {
      userId: string;
      email: string;
      role: UserRole;
      sessionId: string;
      organizationId?: string | null;
      scopes: string[];
    },
    nowSeconds = Math.floor(Date.now() / 1000)
  ): { token: string; expiresAt: string; claims: AccessTokenClaims } {
    const claims: AccessTokenClaims = {
      sub: payload.userId,
      email: payload.email,
      role: payload.role,
      sid: payload.sessionId,
      ...(payload.organizationId ? { orgId: payload.organizationId } : {}),
      scopes: payload.scopes,
      type: 'access',
      jti: generateSortableId('tok'),
      iat: nowSeconds,
      exp: nowSeconds + this.accessTtlSeconds,
      iss: this.issuer,
    };

    const token = this.signClaims(claims);
    return {
      token,
      expiresAt: new Date(claims.exp * 1000).toISOString(),
      claims,
    };
  }

  signMfaChallengeToken(
    userId: string,
    email: string,
    ttlSeconds = 300,
    nowSeconds = Math.floor(Date.now() / 1000)
  ): string {
    const claims: MfaChallengeClaims = {
      sub: userId,
      email,
      type: 'mfa_challenge',
      jti: generateSortableId('tok'),
      iat: nowSeconds,
      exp: nowSeconds + ttlSeconds,
      iss: this.issuer,
    };
    return this.signClaims(claims);
  }

  verifyAccessToken(token: string, nowSeconds = Math.floor(Date.now() / 1000)): AccessTokenClaims {
    const claims = this.verifyClaims<AccessTokenClaims>(token, nowSeconds);
    if (claims.type !== 'access' || !claims.sub || !claims.sid) {
      throw new AuthenticationError('Invalid access token payload');
    }
    return claims;
  }

  verifyMfaChallengeToken(
    token: string,
    nowSeconds = Math.floor(Date.now() / 1000)
  ): MfaChallengeClaims {
    const claims = this.verifyClaims<MfaChallengeClaims>(token, nowSeconds);
    if (claims.type !== 'mfa_challenge' || !claims.sub) {
      throw new AuthenticationError('Invalid MFA challenge token');
    }
    return claims;
  }

  private signClaims(claims: object): string {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(JSON.stringify(claims));
    const signingInput = `${header}.${body}`;
    const signature = createHmac('sha256', this.accessSecret)
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  private verifyClaims<T extends { exp: number; iss: string }>(
    token: string,
    nowSeconds: number
  ): T {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AuthenticationError('Malformed bearer token');
    }

    const [headerB64, payloadB64, signatureB64] = parts as [string, string, string];
    const expectedSig = createHmac('sha256', this.accessSecret)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');

    if (!safeEqualStrings(expectedSig, signatureB64)) {
      throw new AuthenticationError('Invalid token signature');
    }

    let claims: T;
    try {
      claims = base64UrlDecodeJson<T>(payloadB64);
    } catch {
      throw new AuthenticationError('Unreadable token payload');
    }

    if (claims.iss !== this.issuer) {
      throw new AuthenticationError('Invalid token issuer');
    }
    if (!Number.isFinite(claims.exp) || claims.exp <= nowSeconds) {
      throw new AuthenticationError('Token has expired');
    }

    return claims;
  }
}
