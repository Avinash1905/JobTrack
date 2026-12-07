import type { NextFunction, Request, Response } from 'express';
import { RateLimitError } from '@jobtrack/shared';

export interface BruteForceConfig {
  maxAttemptsBeforeLock: number;
  windowMs: number;
  baseCooldownMs: number;
  maxCooldownMs: number;
}

interface FailureRecord {
  failures: number[];
  lockLevel: number;
  lockedUntilMs: number;
  lastAttemptMs: number;
}

export interface AttemptCheckResult {
  allowed: boolean;
  remainingAttempts: number;
  lockedUntilMs: number;
  retryAfterSeconds: number;
}

export class BruteForceGuard {
  private readonly config: BruteForceConfig;
  private readonly records = new Map<string, FailureRecord>();

  constructor(config: Partial<BruteForceConfig> = {}) {
    this.config = {
      maxAttemptsBeforeLock: config.maxAttemptsBeforeLock ?? 5,
      windowMs: config.windowMs ?? 15 * 60 * 1000,
      baseCooldownMs: config.baseCooldownMs ?? 60 * 1000,
      maxCooldownMs: config.maxCooldownMs ?? 30 * 60 * 1000,
    };
  }

  static buildCompositeKey(ip: string, identifier?: string): string {
    const normIp = (ip || 'unknown').trim().toLowerCase();
    const normId = (identifier || '').trim().toLowerCase();
    return normId ? `${normIp}::${normId}` : normIp;
  }

  check(key: string, nowMs = Date.now()): AttemptCheckResult {
    const rec = this.records.get(key);
    if (!rec) {
      return {
        allowed: true,
        remainingAttempts: this.config.maxAttemptsBeforeLock,
        lockedUntilMs: 0,
        retryAfterSeconds: 0,
      };
    }

    if (rec.lockedUntilMs > nowMs) {
      return {
        allowed: false,
        remainingAttempts: 0,
        lockedUntilMs: rec.lockedUntilMs,
        retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntilMs - nowMs) / 1000)),
      };
    }

    const cutoff = nowMs - this.config.windowMs;
    rec.failures = rec.failures.filter((ts) => ts > cutoff);
    return {
      allowed: true,
      remainingAttempts: Math.max(0, this.config.maxAttemptsBeforeLock - rec.failures.length),
      lockedUntilMs: 0,
      retryAfterSeconds: 0,
    };
  }

  recordFailure(key: string, nowMs = Date.now()): AttemptCheckResult {
    const cutoff = nowMs - this.config.windowMs;
    let rec = this.records.get(key);
    if (!rec) {
      rec = { failures: [], lockLevel: 0, lockedUntilMs: 0, lastAttemptMs: nowMs };
      this.records.set(key, rec);
    }

    rec.failures = rec.failures.filter((ts) => ts > cutoff);
    rec.failures.push(nowMs);
    rec.lastAttemptMs = nowMs;

    if (rec.failures.length >= this.config.maxAttemptsBeforeLock) {
      const cooldown = Math.min(
        this.config.maxCooldownMs,
        this.config.baseCooldownMs * 2 ** rec.lockLevel,
      );
      rec.lockLevel += 1;
      rec.lockedUntilMs = nowMs + cooldown;
      rec.failures = [];
      return {
        allowed: false,
        remainingAttempts: 0,
        lockedUntilMs: rec.lockedUntilMs,
        retryAfterSeconds: Math.max(1, Math.ceil(cooldown / 1000)),
      };
    }

    return {
      allowed: true,
      remainingAttempts: Math.max(0, this.config.maxAttemptsBeforeLock - rec.failures.length),
      lockedUntilMs: 0,
      retryAfterSeconds: 0,
    };
  }

  recordSuccess(key: string): void {
    this.records.delete(key);
  }

  unlock(key: string): boolean {
    return this.records.delete(key);
  }

  pruneExpired(nowMs = Date.now()): number {
    let removed = 0;
    const cutoff = nowMs - this.config.windowMs * 2;
    for (const [key, rec] of this.records.entries()) {
      if (rec.lockedUntilMs <= nowMs && rec.lastAttemptMs < cutoff) {
        this.records.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  trackedKeysCount(): number {
    return this.records.size;
  }
}

export function createBruteForceCheckMiddleware(
  guard: BruteForceGuard,
  extractIdentifier: (req: Request) => string | undefined = (req) =>
    typeof req.body?.email === 'string' ? req.body.email : undefined,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = BruteForceGuard.buildCompositeKey(
      req.ip || req.socket.remoteAddress || 'unknown',
      extractIdentifier(req),
    );
    const status = guard.check(key);
    if (!status.allowed) {
      res.setHeader('Retry-After', String(status.retryAfterSeconds));
      next(
        new RateLimitError(
          status.retryAfterSeconds,
          `Too many failed attempts. Please wait ${status.retryAfterSeconds}s before retrying.`,
        ),
      );
      return;
    }
    next();
  };
}
