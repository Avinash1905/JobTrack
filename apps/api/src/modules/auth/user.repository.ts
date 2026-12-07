import type { AccountStatus, UserRole } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  ApiKeyRecord,
  MfaDeviceRecord,
  RefreshTokenRecord,
  SessionRecord,
  UserRecord,
} from './auth.types.js';

interface UserRow extends Record<string, SqlParam> {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
  status: string;
  email_verified_at: string | null;
  mfa_enabled: number;
  organization_id: string | null;
  failed_login_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export class UserRepository extends BaseRepository<UserRecord, UserRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'users',
      entityName: 'User',
      columns: [
        'id',
        'email',
        'password_hash',
        'full_name',
        'role',
        'status',
        'email_verified_at',
        'mfa_enabled',
        'organization_id',
        'failed_login_attempts',
        'locked_until',
        'last_login_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        email: row.email,
        passwordHash: row.password_hash,
        fullName: row.full_name,
        role: row.role as UserRole,
        status: row.status as AccountStatus,
        emailVerifiedAt: row.email_verified_at,
        mfaEnabled: Boolean(row.mfa_enabled),
        organizationId: row.organization_id,
        failedLoginAttempts: row.failed_login_attempts,
        lockedUntil: row.locked_until,
        lastLoginAt: row.last_login_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  findByEmail(email: string): UserRecord | null {
    const row = this.db.get<UserRow>(
      `SELECT ${this.selectColumnsSql} FROM users WHERE email = ? LIMIT 1;`,
      [email.toLowerCase()]
    );
    return row ? this.mapRow(row) : null;
  }

  create(user: UserRecord): UserRecord {
    this.insertRow({
      id: user.id,
      email: user.email.toLowerCase(),
      password_hash: user.passwordHash,
      full_name: user.fullName,
      role: user.role,
      status: user.status,
      email_verified_at: user.emailVerifiedAt,
      mfa_enabled: user.mfaEnabled ? 1 : 0,
      organization_id: user.organizationId,
      failed_login_attempts: user.failedLoginAttempts,
      locked_until: user.lockedUntil,
      last_login_at: user.lastLoginAt,
      created_at: user.createdAt,
      updated_at: user.updatedAt,
    });
    return user;
  }

  incrementFailedAttempts(userId: string, lockedUntil: string | null, now: string): void {
    this.db.run(
      'UPDATE users SET failed_login_attempts = failed_login_attempts + 1, locked_until = ?, updated_at = ? WHERE id = ?;',
      [lockedUntil, now, userId]
    );
  }

  recordSuccessfulLogin(userId: string, now: string): void {
    this.db.run(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?;',
      [now, now, userId]
    );
  }
}

interface SessionRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  ip_address: string;
  user_agent: string;
  device_label: string | null;
  last_active_at: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export class SessionRepository extends BaseRepository<SessionRecord, SessionRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'sessions',
      entityName: 'Session',
      columns: [
        'id',
        'user_id',
        'ip_address',
        'user_agent',
        'device_label',
        'last_active_at',
        'expires_at',
        'revoked_at',
        'created_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        ipAddress: row.ip_address,
        userAgent: row.user_agent,
        deviceLabel: row.device_label,
        lastActiveAt: row.last_active_at,
        expiresAt: row.expires_at,
        revokedAt: row.revoked_at,
        createdAt: row.created_at,
      }),
    });
  }

  create(session: SessionRecord): SessionRecord {
    this.insertRow({
      id: session.id,
      user_id: session.userId,
      ip_address: session.ipAddress,
      user_agent: session.userAgent,
      device_label: session.deviceLabel,
      last_active_at: session.lastActiveAt,
      expires_at: session.expiresAt,
      revoked_at: session.revokedAt,
      created_at: session.createdAt,
    });
    return session;
  }

  listActiveByUser(userId: string): SessionRecord[] {
    const rows = this.db.all<SessionRow>(
      `SELECT ${this.selectColumnsSql} FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }

  revokeSession(sessionId: string, revokedAt: string): boolean {
    const res = this.db.run(
      'UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL;',
      [revokedAt, sessionId]
    );
    return Number(res.changes) > 0;
  }

  revokeAllForUser(userId: string, revokedAt: string, exceptSessionId?: string): number {
    if (exceptSessionId) {
      const res = this.db.run(
        'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL;',
        [revokedAt, userId, exceptSessionId]
      );
      return Number(res.changes);
    }
    const res = this.db.run(
      'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL;',
      [revokedAt, userId]
    );
    return Number(res.changes);
  }
}

interface RefreshTokenRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  session_id: string;
  token_hash: string;
  family_id: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export class RefreshTokenRepository extends BaseRepository<RefreshTokenRecord, RefreshTokenRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'refresh_tokens',
      entityName: 'RefreshToken',
      columns: [
        'id',
        'user_id',
        'session_id',
        'token_hash',
        'family_id',
        'expires_at',
        'used_at',
        'revoked_at',
        'created_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        sessionId: row.session_id,
        tokenHash: row.token_hash,
        familyId: row.family_id,
        expiresAt: row.expires_at,
        usedAt: row.used_at,
        revokedAt: row.revoked_at,
        createdAt: row.created_at,
      }),
    });
  }

  create(token: RefreshTokenRecord): RefreshTokenRecord {
    this.insertRow({
      id: token.id,
      user_id: token.userId,
      session_id: token.sessionId,
      token_hash: token.tokenHash,
      family_id: token.familyId,
      expires_at: token.expiresAt,
      used_at: token.usedAt,
      revoked_at: token.revokedAt,
      created_at: token.createdAt,
    });
    return token;
  }

  findByTokenHash(tokenHash: string): RefreshTokenRecord | null {
    const row = this.db.get<RefreshTokenRow>(
      `SELECT ${this.selectColumnsSql} FROM refresh_tokens WHERE token_hash = ? LIMIT 1;`,
      [tokenHash]
    );
    return row ? this.mapRow(row) : null;
  }

  markUsed(id: string, usedAt: string): void {
    this.db.run('UPDATE refresh_tokens SET used_at = ? WHERE id = ?;', [usedAt, id]);
  }

  revokeFamily(familyId: string, revokedAt: string): void {
    this.db.run(
      'UPDATE refresh_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL;',
      [revokedAt, familyId]
    );
  }
}

interface MfaDeviceRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  label: string;
  secret_encrypted: string;
  backup_codes_hash_json: string;
  verified_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export class MfaDeviceRepository extends BaseRepository<MfaDeviceRecord, MfaDeviceRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'mfa_devices',
      entityName: 'MfaDevice',
      columns: [
        'id',
        'user_id',
        'label',
        'secret_encrypted',
        'backup_codes_hash_json',
        'verified_at',
        'last_used_at',
        'created_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        label: row.label,
        secretEncrypted: row.secret_encrypted,
        backupCodesHash: JSON.parse(row.backup_codes_hash_json) as string[],
        verifiedAt: row.verified_at,
        lastUsedAt: row.last_used_at,
        createdAt: row.created_at,
      }),
    });
  }

  create(device: MfaDeviceRecord): MfaDeviceRecord {
    this.insertRow({
      id: device.id,
      user_id: device.userId,
      label: device.label,
      secret_encrypted: device.secretEncrypted,
      backup_codes_hash_json: JSON.stringify(device.backupCodesHash),
      verified_at: device.verifiedAt,
      last_used_at: device.lastUsedAt,
      created_at: device.createdAt,
    });
    return device;
  }

  findPrimaryVerifiedByUser(userId: string): MfaDeviceRecord | null {
    const row = this.db.get<MfaDeviceRow>(
      `SELECT ${this.selectColumnsSql} FROM mfa_devices WHERE user_id = ? AND verified_at IS NOT NULL ORDER BY created_at DESC LIMIT 1;`,
      [userId]
    );
    return row ? this.mapRow(row) : null;
  }

  listByUser(userId: string): MfaDeviceRecord[] {
    const rows = this.db.all<MfaDeviceRow>(
      `SELECT ${this.selectColumnsSql} FROM mfa_devices WHERE user_id = ? ORDER BY created_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface ApiKeyRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  name: string;
  key_prefix: string;
  key_hash: string;
  scopes_json: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export class ApiKeyRepository extends BaseRepository<ApiKeyRecord, ApiKeyRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'api_keys',
      entityName: 'ApiKey',
      columns: [
        'id',
        'user_id',
        'name',
        'key_prefix',
        'key_hash',
        'scopes_json',
        'last_used_at',
        'expires_at',
        'revoked_at',
        'created_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        name: row.name,
        keyPrefix: row.key_prefix,
        keyHash: row.key_hash,
        scopes: JSON.parse(row.scopes_json) as string[],
        lastUsedAt: row.last_used_at,
        expiresAt: row.expires_at,
        revokedAt: row.revoked_at,
        createdAt: row.created_at,
      }),
    });
  }

  create(record: ApiKeyRecord): ApiKeyRecord {
    this.insertRow({
      id: record.id,
      user_id: record.userId,
      name: record.name,
      key_prefix: record.keyPrefix,
      key_hash: record.keyHash,
      scopes_json: JSON.stringify(record.scopes),
      last_used_at: record.lastUsedAt,
      expires_at: record.expiresAt,
      revoked_at: record.revokedAt,
      created_at: record.createdAt,
    });
    return record;
  }

  findByKeyHash(keyHash: string): ApiKeyRecord | null {
    const row = this.db.get<ApiKeyRow>(
      `SELECT ${this.selectColumnsSql} FROM api_keys WHERE key_hash = ? LIMIT 1;`,
      [keyHash]
    );
    return row ? this.mapRow(row) : null;
  }

  listByUser(userId: string): ApiKeyRecord[] {
    const rows = this.db.all<ApiKeyRow>(
      `SELECT ${this.selectColumnsSql} FROM api_keys WHERE user_id = ? ORDER BY created_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
