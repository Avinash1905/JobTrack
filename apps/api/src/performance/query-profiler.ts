import { createHash } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DatabaseConnection } from '../db/connection.js';

export interface QuerySample {
  label: string;
  durationMs: number;
  recordedAtMs: number;
  slow: boolean;
}

export interface ProfilerSummary {
  totalRecorded: number;
  slowCount: number;
  maxMs: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  recentSlow: QuerySample[];
}

export class QueryLatencyProfiler {
  private readonly slowThresholdMs: number;
  private readonly maxSamples: number;
  private readonly samples: QuerySample[] = [];

  constructor(slowThresholdMs = 50, maxSamples = 500) {
    this.slowThresholdMs = Math.max(1, slowThresholdMs);
    this.maxSamples = Math.max(10, maxSamples);
  }

  measureSync<T>(label: string, fn: () => T): T {
    const start = performance.now();
    try {
      return fn();
    } finally {
      this.record(label, performance.now() - start);
    }
  }

  async measureAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    try {
      return await fn();
    } finally {
      this.record(label, performance.now() - start);
    }
  }

  record(label: string, durationMs: number): void {
    const rounded = Number(durationMs.toFixed(3));
    if (this.samples.length >= this.maxSamples) {
      this.samples.shift();
    }
    this.samples.push({
      label,
      durationMs: rounded,
      recordedAtMs: Date.now(),
      slow: rounded >= this.slowThresholdMs,
    });
  }

  summarize(): ProfilerSummary {
    if (this.samples.length === 0) {
      return {
        totalRecorded: 0,
        slowCount: 0,
        maxMs: 0,
        avgMs: 0,
        p50Ms: 0,
        p95Ms: 0,
        p99Ms: 0,
        recentSlow: [],
      };
    }

    const sorted = this.samples.map((s) => s.durationMs).sort((a, b) => a - b);
    const total = sorted.reduce((acc, n) => acc + n, 0);
    const quantile = (q: number): number => {
      const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * q));
      return sorted[idx] ?? 0;
    };

    const recentSlow = this.samples.filter((s) => s.slow).slice(-10);

    return {
      totalRecorded: this.samples.length,
      slowCount: this.samples.filter((s) => s.slow).length,
      maxMs: sorted[sorted.length - 1] ?? 0,
      avgMs: Number((total / sorted.length).toFixed(3)),
      p50Ms: quantile(0.5),
      p95Ms: quantile(0.95),
      p99Ms: quantile(0.99),
      recentSlow,
    };
  }
}

export function computeWeakETag(payload: unknown): string {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const hash = createHash('sha1').update(serialized).digest('base64url');
  return `W/"${hash}"`;
}

export function sendWithETag(req: Request, res: Response, payload: unknown, maxAgeSeconds = 30): void {
  const etag = computeWeakETag(payload);
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', `private, max-age=${Math.max(0, maxAgeSeconds)}, must-revalidate`);

  const ifNoneMatch = req.header('if-none-match');
  if (ifNoneMatch && ifNoneMatch.trim() === etag) {
    res.status(304).end();
    return;
  }

  res.json(payload);
}

export function createETagJsonInterceptor(maxAgeSeconds = 30) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const etag = computeWeakETag(body);
        res.setHeader('ETag', etag);
        if (!res.getHeader('Cache-Control')) {
          res.setHeader('Cache-Control', `private, max-age=${Math.max(0, maxAgeSeconds)}`);
        }
        const ifNoneMatch = req.header('if-none-match');
        if (ifNoneMatch && ifNoneMatch.trim() === etag) {
          res.status(304).end();
          return res;
        }
      }
      return originalJson(body);
    }) as Response['json'];

    next();
  };
}

export interface SqliteTuningReport {
  journalMode: string;
  foreignKeys: number;
  pageSize: number;
  indexCount: number;
  viewCount: number;
}

export function inspectSqlitePerformanceState(db: DatabaseConnection): SqliteTuningReport {
  const jm = db.get<{ journal_mode: string }>('PRAGMA journal_mode;');
  const fk = db.get<{ foreign_keys: number }>('PRAGMA foreign_keys;');
  const ps = db.get<{ page_size: number }>('PRAGMA page_size;');
  const idx = db.get<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%';",
  );
  const views = db.get<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type = 'view';",
  );

  return {
    journalMode: jm?.journal_mode ?? 'unknown',
    foreignKeys: Number(fk?.foreign_keys ?? 0),
    pageSize: Number(ps?.page_size ?? 4096),
    indexCount: Number(idx?.cnt ?? 0),
    viewCount: Number(views?.cnt ?? 0),
  };
}
