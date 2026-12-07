import type { NextFunction, Request, Response } from 'express';
import { RateLimitError } from '@jobtrack/shared';

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
}

interface BucketEntry {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly buckets = new Map<string, BucketEntry>();

  constructor(windowMs: number, maxRequests: number) {
    this.windowMs = Math.max(1000, windowMs);
    this.maxRequests = Math.max(1, maxRequests);
  }

  consume(key: string, nowMs = Date.now()): {
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAtEpochSeconds: number;
    retryAfterSeconds: number;
  } {
    const cutoff = nowMs - this.windowMs;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      this.buckets.set(key, bucket);
    }

    while (bucket.timestamps.length > 0 && bucket.timestamps[0]! <= cutoff) {
      bucket.timestamps.shift();
    }

    const resetAtEpochSeconds = Math.ceil((nowMs + this.windowMs) / 1000);

    if (bucket.timestamps.length >= this.maxRequests) {
      const oldest = bucket.timestamps[0]!;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        resetAtEpochSeconds,
        retryAfterSeconds,
      };
    }

    bucket.timestamps.push(nowMs);
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - bucket.timestamps.length),
      resetAtEpochSeconds,
      retryAfterSeconds: 0,
    };
  }

  prune(nowMs = Date.now()): number {
    const cutoff = nowMs - this.windowMs;
    let removed = 0;
    for (const [key, bucket] of this.buckets.entries()) {
      while (bucket.timestamps.length > 0 && bucket.timestamps[0]! <= cutoff) {
        bucket.timestamps.shift();
      }
      if (bucket.timestamps.length === 0) {
        this.buckets.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  size(): number {
    return this.buckets.size;
  }
}

export function createRateLimitMiddleware(options: RateLimiterOptions) {
  const limiter = new SlidingWindowRateLimiter(options.windowMs, options.maxRequests);
  const getKey = options.keyGenerator ?? ((req: Request) => req.ip || 'anonymous');

  return (req: Request, res: Response, next: NextFunction): void => {
    if (options.skip?.(req)) {
      next();
      return;
    }

    const result = limiter.consume(getKey(req));
    res.setHeader('X-RateLimit-Limit', String(result.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    res.setHeader('X-RateLimit-Reset', String(result.resetAtEpochSeconds));

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      next(new RateLimitError(result.retryAfterSeconds));
      return;
    }
    next();
  };
}
