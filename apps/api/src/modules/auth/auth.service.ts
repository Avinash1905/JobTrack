import {
  addDays,
  addSeconds,
  AuthenticationError,
  ConflictError,
  generateSortableId,
  isExpired,
  NotFoundError,
  nowIso,
  slugify,
  type EnvConfig,
} from '@jobtrack/shared';
import { generateSecureToken, sha256Hex } from '@jobtrack/shared/crypto';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  toPublicUser,
  type ApiKeyRecord,
  type LoginInput,
  type PublicUser,
  type RegisterInput,
  type SessionRecord,
  type UserRecord,
} from './auth.types.js';
import type { JwtService } from './jwt.service.js';
import type { MfaService } from './mfa.service.js';
import type { PasswordService } from './password.service.js';
import {
  ApiKeyRepository,
  RefreshTokenRepository,
  SessionRepository,
  UserRepository,
} from './user.repository.js';

export interface AuthTokensPayload {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  sessionId: string;
  user: PublicUser;
}

export type LoginResult =
  | { status: 'authenticated'; tokens: AuthTokensPayload }
  | { status: 'mfa_required'; challengeToken: string };

export interface RequestMeta {
  ipAddress: string;
  userAgent: string;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 900;

export class AuthService {
  private readonly db: DatabaseConnection;
  private readonly config: EnvConfig;
  private readonly users: UserRepository;
  private readonly sessions: SessionRepository;
  private readonly refreshTokens: RefreshTokenRepository;
  private readonly apiKeys: ApiKeyRepository;
  private readonly passwords: PasswordService;
  private readonly jwt: JwtService;
  private readonly mfa: MfaService;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    config: EnvConfig;
    passwords: PasswordService;
    jwt: JwtService;
    mfa: MfaService;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.db = deps.db;
    this.config = deps.config;
    this.users = new UserRepository(deps.db);
    this.sessions = new SessionRepository(deps.db);
    this.refreshTokens = new RefreshTokenRepository(deps.db);
    this.apiKeys = new ApiKeyRepository(deps.db);
    this.passwords = deps.passwords;
    this.jwt = deps.jwt;
    this.mfa = deps.mfa;
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  async register(
    input: RegisterInput,
    meta: RequestMeta,
    autoActivate = true
  ): Promise<{ user: PublicUser; verificationToken: string }> {
    const existing = this.users.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    this.passwords.assertStrongPassword(input.password);
    const passwordHash = await this.passwords.hashPassword(input.password);
    const now = nowIso();
    const userId = generateSortableId('usr');
    const rawVerifyToken = generateSecureToken(24);
    let organizationId: string | null = null;

    if (input.organizationName) {
      organizationId = generateSortableId('cmp');
      const orgType = input.role === 'placement_officer' ? 'university' : 'company';
      const orgSlug = `${slugify(input.organizationName)}-${organizationId.slice(-6).toLowerCase()}`;
      this.db.run(
        `INSERT INTO organizations (id, name, slug, type, settings_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, '{}', ?, ?);`,
        [organizationId, input.organizationName, orgSlug, orgType, now, now]
      );
    }

    const user: UserRecord = {
      id: userId,
      email: input.email.toLowerCase(),
      passwordHash,
      fullName: input.fullName,
      role: input.role,
      status: autoActivate ? 'active' : 'pending_verification',
      emailVerifiedAt: autoActivate ? now : null,
      mfaEnabled: false,
      organizationId,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.db.withTransaction((tx) => {
      this.users.create(user);
      tx.run(
        `INSERT INTO email_verifications (id, user_id, token_hash, expires_at, verified_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [
          generateSortableId('tok'),
          userId,
          sha256Hex(rawVerifyToken),
          addDays(now, 2),
          autoActivate ? now : null,
          now,
        ]
      );
    });

    this.audit.record({
      actorUserId: userId,
      actorRole: user.role,
      action: 'create',
      entityType: 'user',
      entityId: userId,
      organizationId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      after: { email: user.email, role: user.role, status: user.status },
    });

    return {
      user: toPublicUser(user),
      verificationToken: rawVerifyToken,
    };
  }

  verifyEmail(rawToken: string): PublicUser {
    const tokenHash = sha256Hex(rawToken.trim());
    const row = this.db.get<{
      id: string;
      user_id: string;
      expires_at: string;
      verified_at: string | null;
    }>('SELECT id, user_id, expires_at, verified_at FROM email_verifications WHERE token_hash = ? LIMIT 1;', [
      tokenHash,
    ]);

    if (!row || row.verified_at || isExpired(row.expires_at)) {
      throw new AuthenticationError('Email verification token is invalid or expired');
    }

    const now = nowIso();
    this.db.withTransaction((tx) => {
      tx.run('UPDATE email_verifications SET verified_at = ? WHERE id = ?;', [now, row.id]);
      tx.run(
        `UPDATE users SET status = 'active', email_verified_at = ?, updated_at = ? WHERE id = ?;`,
        [now, now, row.user_id]
      );
    });

    return toPublicUser(this.users.requireById(row.user_id));
  }

  async login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
    const user = this.users.findByEmail(input.email);
    if (!user) {
      throw new AuthenticationError('Invalid email or password');
    }

    if (user.lockedUntil && !isExpired(user.lockedUntil)) {
      throw new AuthenticationError('Account is temporarily locked due to repeated failed attempts');
    }

    if (user.status === 'suspended' || user.status === 'deactivated') {
      throw new AuthenticationError(`Account is ${user.status}`);
    }
    if (user.status === 'pending_verification') {
      throw new AuthenticationError('Please verify your email address before signing in');
    }

    const validPassword = await this.passwords.verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      const nextFailures = user.failedLoginAttempts + 1;
      const lockedUntil =
        nextFailures >= MAX_FAILED_ATTEMPTS ? addSeconds(nowIso(), LOCKOUT_SECONDS) : null;
      this.users.incrementFailedAttempts(user.id, lockedUntil, nowIso());
      this.audit.record({
        actorUserId: user.id,
        actorRole: user.role,
        action: 'login_failed',
        entityType: 'user',
        entityId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AuthenticationError('Invalid email or password');
    }

    if (user.mfaEnabled && this.config.ENABLE_MFA) {
      if (!input.totpCode) {
        const challengeToken = this.jwt.signMfaChallengeToken(user.id, user.email);
        return { status: 'mfa_required', challengeToken };
      }
      this.mfa.verifyChallenge(user.id, input.totpCode);
    }

    const tokens = this.issueSessionTokens(user, meta, input.deviceLabel ?? null);
    this.audit.record({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'login',
      entityType: 'session',
      entityId: tokens.sessionId,
      organizationId: user.organizationId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { status: 'authenticated', tokens };
  }

  completeMfaLogin(
    challengeToken: string,
    totpCode: string,
    meta: RequestMeta,
    deviceLabel?: string
  ): AuthTokensPayload {
    const claims = this.jwt.verifyMfaChallengeToken(challengeToken);
    const user = this.users.requireById(claims.sub);
    this.mfa.verifyChallenge(user.id, totpCode);
    const tokens = this.issueSessionTokens(user, meta, deviceLabel ?? null);
    this.audit.record({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'login',
      entityType: 'session',
      entityId: tokens.sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { mfa: true },
    });
    return tokens;
  }

  refreshSession(rawRefreshToken: string, meta: RequestMeta): AuthTokensPayload {
    const tokenHash = sha256Hex(rawRefreshToken.trim());
    const stored = this.refreshTokens.findByTokenHash(tokenHash);
    if (!stored) {
      throw new AuthenticationError('Invalid refresh token');
    }

    const now = nowIso();
    if (stored.usedAt || stored.revokedAt) {
      // Reuse detected: revoke entire family and associated session
      this.refreshTokens.revokeFamily(stored.familyId, now);
      this.sessions.revokeSession(stored.sessionId, now);
      throw new AuthenticationError('Refresh token reuse detected; session revoked');
    }

    if (isExpired(stored.expiresAt)) {
      throw new AuthenticationError('Refresh token has expired');
    }

    const session = this.sessions.findById(stored.sessionId);
    if (!session || session.revokedAt || isExpired(session.expiresAt)) {
      throw new AuthenticationError('Session is no longer active');
    }

    const user = this.users.requireById(stored.userId);
    if (user.status !== 'active') {
      throw new AuthenticationError('User account is not active');
    }

    this.refreshTokens.markUsed(stored.id, now);
    this.sessions.updateById(session.id, {
      last_active_at: now,
      ip_address: meta.ipAddress,
      user_agent: meta.userAgent,
    });

    const nextRawRefresh = generateSecureToken(32);
    this.refreshTokens.create({
      id: generateSortableId('tok'),
      userId: user.id,
      sessionId: session.id,
      tokenHash: sha256Hex(nextRawRefresh),
      familyId: stored.familyId,
      expiresAt: addSeconds(now, this.config.JWT_REFRESH_TTL_SECONDS),
      usedAt: null,
      revokedAt: null,
      createdAt: now,
    });

    const scopes = this.rbac.getPermissionsForRole(user.role);
    const access = this.jwt.signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: session.id,
      organizationId: user.organizationId,
      scopes,
    });

    return {
      accessToken: access.token,
      refreshToken: nextRawRefresh,
      expiresAt: access.expiresAt,
      sessionId: session.id,
      user: toPublicUser(user),
    };
  }

  logout(userId: string, sessionId: string, meta: RequestMeta): void {
    const now = nowIso();
    this.sessions.revokeSession(sessionId, now);
    this.db.run('UPDATE refresh_tokens SET revoked_at = ? WHERE session_id = ? AND revoked_at IS NULL;', [
      now,
      sessionId,
    ]);
    this.audit.record({
      actorUserId: userId,
      action: 'logout',
      entityType: 'session',
      entityId: sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  listSessions(userId: string): SessionRecord[] {
    return this.sessions.listActiveByUser(userId);
  }

  revokeUserSession(userId: string, targetSessionId: string): void {
    const session = this.sessions.requireById(targetSessionId);
    if (session.userId !== userId) {
      throw new NotFoundError('Session', targetSessionId);
    }
    const now = nowIso();
    this.sessions.revokeSession(targetSessionId, now);
    this.db.run('UPDATE refresh_tokens SET revoked_at = ? WHERE session_id = ? AND revoked_at IS NULL;', [
      now,
      targetSessionId,
    ]);
  }

  requestPasswordReset(email: string): { resetToken: string | null } {
    const user = this.users.findByEmail(email.toLowerCase());
    if (!user) {
      return { resetToken: null };
    }
    const rawToken = generateSecureToken(24);
    const now = nowIso();
    this.db.run(
      `INSERT INTO password_resets (id, user_id, token_hash, expires_at, consumed_at, created_at)
       VALUES (?, ?, ?, ?, NULL, ?);`,
      [generateSortableId('tok'), user.id, sha256Hex(rawToken), addSeconds(now, 3600), now]
    );
    return { resetToken: rawToken };
  }

  async confirmPasswordReset(rawToken: string, newPassword: string, meta: RequestMeta): Promise<void> {
    const row = this.db.get<{
      id: string;
      user_id: string;
      expires_at: string;
      consumed_at: string | null;
    }>('SELECT id, user_id, expires_at, consumed_at FROM password_resets WHERE token_hash = ? LIMIT 1;', [
      sha256Hex(rawToken.trim()),
    ]);
    if (!row || row.consumed_at || isExpired(row.expires_at)) {
      throw new AuthenticationError('Password reset token is invalid or expired');
    }

    this.passwords.assertStrongPassword(newPassword);
    const nextHash = await this.passwords.hashPassword(newPassword);
    const now = nowIso();

    this.db.withTransaction((tx) => {
      tx.run('UPDATE password_resets SET consumed_at = ? WHERE id = ?;', [now, row.id]);
      tx.run(
        'UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?;',
        [nextHash, now, row.user_id]
      );
      this.sessions.revokeAllForUser(row.user_id, now);
    });

    this.audit.record({
      actorUserId: row.user_id,
      action: 'password_changed',
      entityType: 'user',
      entityId: row.user_id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { flow: 'reset' },
    });
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    meta: RequestMeta
  ): Promise<void> {
    const user = this.users.requireById(userId);
    const valid = await this.passwords.verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AuthenticationError('Current password is incorrect');
    }
    this.passwords.assertStrongPassword(newPassword);
    const nextHash = await this.passwords.hashPassword(newPassword);
    this.users.updateById(user.id, { password_hash: nextHash, updated_at: nowIso() });

    this.audit.record({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'password_changed',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { flow: 'authenticated' },
    });
  }

  createApiKey(
    userId: string,
    input: { name: string; scopes: string[]; expiresInDays?: number }
  ): { apiKey: ApiKeyRecord; plaintextKey: string } {
    const rawKey = `jt_live_${generateSecureToken(24)}`;
    const now = nowIso();
    const record: ApiKeyRecord = {
      id: generateSortableId('key'),
      userId,
      name: input.name,
      keyPrefix: rawKey.slice(0, 14),
      keyHash: sha256Hex(rawKey),
      scopes: input.scopes,
      lastUsedAt: null,
      expiresAt: input.expiresInDays ? addDays(now, input.expiresInDays) : null,
      revokedAt: null,
      createdAt: now,
    };
    this.apiKeys.create(record);
    return { apiKey: record, plaintextKey: rawKey };
  }

  listApiKeys(userId: string): ApiKeyRecord[] {
    return this.apiKeys.listByUser(userId);
  }

  revokeApiKey(userId: string, keyId: string): void {
    const key = this.apiKeys.requireById(keyId);
    if (key.userId !== userId) {
      throw new NotFoundError('ApiKey', keyId);
    }
    this.apiKeys.updateById(keyId, { revoked_at: nowIso() });
  }

  getProfileSummary(userId: string): PublicUser {
    return toPublicUser(this.users.requireById(userId));
  }

  private issueSessionTokens(
    user: UserRecord,
    meta: RequestMeta,
    deviceLabel: string | null
  ): AuthTokensPayload {
    const now = nowIso();
    this.users.recordSuccessfulLogin(user.id, now);

    const sessionId = generateSortableId('ses');
    const session: SessionRecord = {
      id: sessionId,
      userId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      deviceLabel,
      lastActiveAt: now,
      expiresAt: addSeconds(now, this.config.JWT_REFRESH_TTL_SECONDS),
      revokedAt: null,
      createdAt: now,
    };
    this.sessions.create(session);

    const rawRefresh = generateSecureToken(32);
    const familyId = generateSortableId('tok');
    this.refreshTokens.create({
      id: generateSortableId('tok'),
      userId: user.id,
      sessionId,
      tokenHash: sha256Hex(rawRefresh),
      familyId,
      expiresAt: addSeconds(now, this.config.JWT_REFRESH_TTL_SECONDS),
      usedAt: null,
      revokedAt: null,
      createdAt: now,
    });

    const scopes = this.rbac.getPermissionsForRole(user.role);
    const access = this.jwt.signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId,
      organizationId: user.organizationId,
      scopes,
    });

    return {
      accessToken: access.token,
      refreshToken: rawRefresh,
      expiresAt: access.expiresAt,
      sessionId,
      user: toPublicUser(this.users.requireById(user.id)),
    };
  }
}
