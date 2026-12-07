import {
  AuthenticationError,
  ConflictError,
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import {
  generateBase32Secret,
  generateNumericOtp,
  sha256Hex,
  verifyTotpCode,
} from '@jobtrack/shared/crypto';
import type { DatabaseConnection } from '../../db/index.js';
import type { MfaDeviceRecord } from './auth.types.js';
import { MfaDeviceRepository, UserRepository } from './user.repository.js';

export interface MfaEnrollmentResult {
  deviceId: string;
  secret: string;
  otpauthUri: string;
  backupCodes: string[];
}

export class MfaService {
  private readonly db: DatabaseConnection;
  private readonly devices: MfaDeviceRepository;
  private readonly users: UserRepository;

  constructor(db: DatabaseConnection) {
    this.db = db;
    this.devices = new MfaDeviceRepository(db);
    this.users = new UserRepository(db);
  }

  enrollDevice(userId: string, label = 'Authenticator App'): MfaEnrollmentResult {
    const user = this.users.requireById(userId);
    const secret = generateBase32Secret(20);
    const backupCodes = Array.from({ length: 8 }, () => `${generateNumericOtp(4)}-${generateNumericOtp(4)}`);
    const backupHashes = backupCodes.map((code) => sha256Hex(code));
    const createdAt = nowIso();

    const record: MfaDeviceRecord = {
      id: generateSortableId('ses'),
      userId: user.id,
      label,
      secretEncrypted: secret,
      backupCodesHash: backupHashes,
      verifiedAt: null,
      lastUsedAt: null,
      createdAt,
    };
    this.devices.create(record);

    const issuer = encodeURIComponent('JobTrack');
    const account = encodeURIComponent(user.email);
    const otpauthUri = `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

    return {
      deviceId: record.id,
      secret,
      otpauthUri,
      backupCodes,
    };
  }

  verifyEnrollment(userId: string, deviceId: string, code: string): MfaDeviceRecord {
    const device = this.devices.findById(deviceId);
    if (!device || device.userId !== userId) {
      throw new NotFoundError('MfaDevice', deviceId);
    }
    if (device.verifiedAt) {
      throw new ConflictError('MFA device is already verified');
    }
    if (!verifyTotpCode(device.secretEncrypted, code)) {
      throw new AuthenticationError('Invalid TOTP verification code');
    }

    const now = nowIso();
    this.db.withTransaction((tx) => {
      tx.run('UPDATE mfa_devices SET verified_at = ?, last_used_at = ? WHERE id = ?;', [
        now,
        now,
        device.id,
      ]);
      tx.run('UPDATE users SET mfa_enabled = 1, updated_at = ? WHERE id = ?;', [now, userId]);
    });

    return this.devices.requireById(device.id);
  }

  verifyChallenge(userId: string, codeOrBackup: string): { method: 'totp' | 'backup_code' } {
    const device = this.devices.findPrimaryVerifiedByUser(userId);
    if (!device) {
      throw new AuthenticationError('No verified MFA device registered for user');
    }

    const trimmed = codeOrBackup.trim();
    if (verifyTotpCode(device.secretEncrypted, trimmed)) {
      this.devices.updateById(device.id, { last_used_at: nowIso() });
      return { method: 'totp' };
    }

    const candidateHash = sha256Hex(trimmed);
    const idx = device.backupCodesHash.indexOf(candidateHash);
    if (idx !== -1) {
      const remaining = device.backupCodesHash.filter((_, i) => i !== idx);
      this.devices.updateById(device.id, {
        backup_codes_hash_json: JSON.stringify(remaining),
        last_used_at: nowIso(),
      });
      return { method: 'backup_code' };
    }

    throw new AuthenticationError('Invalid MFA code or backup recovery code');
  }

  disableMfa(userId: string): void {
    const now = nowIso();
    this.db.withTransaction((tx) => {
      tx.run('DELETE FROM mfa_devices WHERE user_id = ?;', [userId]);
      tx.run('UPDATE users SET mfa_enabled = 0, updated_at = ? WHERE id = ?;', [now, userId]);
    });
  }

  listDevices(userId: string): Array<{
    id: string;
    label: string;
    verifiedAt: string | null;
    lastUsedAt: string | null;
    remainingBackupCodes: number;
    createdAt: string;
  }> {
    return this.devices.listByUser(userId).map((d) => ({
      id: d.id,
      label: d.label,
      verifiedAt: d.verifiedAt,
      lastUsedAt: d.lastUsedAt,
      remainingBackupCodes: d.backupCodesHash.length,
      createdAt: d.createdAt,
    }));
  }
}
