import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { ValidationError } from '@jobtrack/shared';

function scryptDerive(
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'admin123',
  'letmein123',
  'welcome123',
]);

export interface PasswordStrengthResult {
  valid: boolean;
  score: number;
  reasons: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const reasons: string[] = [];
  let score = 0;

  if (password.length < 8) {
    reasons.push('Password must be at least 8 characters long');
  } else {
    score += 1;
    if (password.length >= 12) score += 1;
  }

  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
    score += 1;
  } else {
    reasons.push('Include both uppercase and lowercase letters');
  }

  if (/\d/.test(password)) {
    score += 1;
  } else {
    reasons.push('Include at least one numeric digit');
  }

  if (/[^a-zA-Z0-9]/.test(password)) {
    score += 1;
  }

  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    reasons.push('Password is too common and easily guessed');
    score = 0;
  }

  return {
    valid: reasons.length === 0,
    score: Math.min(5, score),
    reasons,
  };
}

export class PasswordService {
  private readonly cost: number;

  constructor(cost = 16384) {
    this.cost = cost;
  }

  assertStrongPassword(password: string): void {
    const check = evaluatePasswordStrength(password);
    if (!check.valid) {
      throw new ValidationError(
        'Password does not meet security requirements',
        check.reasons.map((msg) => ({ field: 'password', message: msg }))
      );
    }
  }

  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = await scryptDerive(password, salt, 64, {
      N: this.cost,
      r: 8,
      p: 1,
      maxmem: 64 * 1024 * 1024,
    });
    return `scrypt$${this.cost}$8$1$${salt}$${derived.toString('hex')}`;
  }

  async verifyPassword(password: string, encodedHash: string): Promise<boolean> {
    const parts = encodedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
      return false;
    }
    const cost = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4]!;
    const expectedHex = parts[5]!;
    if (!Number.isFinite(cost) || !salt || !expectedHex) {
      return false;
    }

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const derived = await scryptDerive(password, salt, expectedBuf.length, {
      N: cost,
      r,
      p,
      maxmem: 64 * 1024 * 1024,
    });

    if (derived.length !== expectedBuf.length) {
      return false;
    }
    return timingSafeEqual(derived, expectedBuf);
  }
}
