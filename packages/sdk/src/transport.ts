import { createHmac, timingSafeEqual } from 'node:crypto';
import { JobTrackSdkError } from './index.js';

export interface RetryPolicy {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  timeoutMs: number;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 3,
  baseDelayMs: 250,
  maxDelayMs: 6000,
  timeoutMs: 15_000,
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function computeBackoffWithJitter(attempt: number, baseMs: number, maxMs: number): number {
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
  const jitter = Math.round(exp * 0.2 * Math.random());
  return Math.min(maxMs, exp + jitter);
}

export function shouldRetryStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

export class ResilientSdkTransport {
  private readonly baseUrl: string;
  private token?: string;
  private apiKey?: string;
  private readonly fetchImpl: typeof fetch;
  private readonly policy: RetryPolicy;
  private readonly etagCache = new Map<string, { etag: string; data: unknown }>();

  constructor(options: {
    baseUrl: string;
    token?: string;
    apiKey?: string;
    fetchImpl?: typeof fetch;
    retryPolicy?: Partial<RetryPolicy>;
  }) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.policy = { ...DEFAULT_RETRY_POLICY, ...options.retryPolicy };
  }

  setCredentials(creds: { token?: string; apiKey?: string }): void {
    if ('token' in creds) this.token = creds.token;
    if ('apiKey' in creds) this.apiKey = creds.apiKey;
  }

  async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    requestOptions: { useETagCache?: boolean; requestId?: string } = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const cacheKey = `${method}:${url}`;

    for (let attempt = 0; attempt <= this.policy.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.policy.timeoutMs);

      try {
        const headers: Record<string, string> = {
          Accept: 'application/json',
        };
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
        if (this.apiKey) headers['X-API-Key'] = this.apiKey;
        if (requestOptions.requestId) headers['X-Request-Id'] = requestOptions.requestId;

        if (method === 'GET' && requestOptions.useETagCache) {
          const cached = this.etagCache.get(cacheKey);
          if (cached) headers['If-None-Match'] = cached.etag;
        }

        const res = await this.fetchImpl(url, {
          method,
          headers,
          signal: controller.signal,
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });

        clearTimeout(timer);

        if (res.status === 304 && method === 'GET' && requestOptions.useETagCache) {
          const cached = this.etagCache.get(cacheKey);
          if (cached) return cached.data as T;
        }

        const payload = (await res.json()) as Record<string, unknown>;
        if (!res.ok || payload.success === false) {
          if (attempt < this.policy.maxRetries && shouldRetryStatus(res.status)) {
            const retryAfter = Number(res.headers.get('retry-after'));
            const delayMs =
              Number.isFinite(retryAfter) && retryAfter > 0
                ? retryAfter * 1000
                : computeBackoffWithJitter(attempt, this.policy.baseDelayMs, this.policy.maxDelayMs);
            await sleep(delayMs);
            continue;
          }

          const err = (payload.error ?? {}) as Record<string, unknown>;
          throw new JobTrackSdkError(
            res.status,
            String(err.code ?? 'SDK_ERROR'),
            String(err.detail ?? res.statusText ?? 'Request failed'),
          );
        }

        const data = ('data' in payload ? payload.data : payload) as T;
        const etag = res.headers.get('etag');
        if (method === 'GET' && requestOptions.useETagCache && etag) {
          this.etagCache.set(cacheKey, { etag, data });
        }
        return data;
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof JobTrackSdkError) throw err;
        if (attempt >= this.policy.maxRetries) {
          throw new JobTrackSdkError(503, 'NETWORK_ERROR', err instanceof Error ? err.message : 'Network error');
        }
        await sleep(computeBackoffWithJitter(attempt, this.policy.baseDelayMs, this.policy.maxDelayMs));
      }
    }

    throw new JobTrackSdkError(500, 'RETRY_EXHAUSTED', 'Request retries exhausted');
  }

  async *paginateAll<TItem>(
    fetchPage: (page: number) => Promise<{
      items: TItem[];
      pagination?: { page: number; totalPages: number };
    }>,
  ): AsyncGenerator<TItem[], void, unknown> {
    let page = 1;
    while (true) {
      const result = await fetchPage(page);
      if (result.items.length > 0) {
        yield result.items;
      }
      if (!result.pagination || page >= result.pagination.totalPages) {
        break;
      }
      page += 1;
    }
  }
}

export function verifyJobTrackWebhookSignature(
  payloadRaw: string,
  signatureHeader: string,
  secret: string,
  toleranceSeconds = 300,
  nowEpochSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const parts = Object.fromEntries(
    signatureHeader
      .split(',')
      .map((kv) => kv.split('='))
      .filter((pair) => pair.length === 2) as Array<[string, string]>,
  );

  const timestamp = Number(parts.t);
  const providedSig = parts.v1;
  if (!Number.isFinite(timestamp) || !providedSig) return false;
  if (Math.abs(nowEpochSeconds - timestamp) > toleranceSeconds) return false;

  const expectedSig = createHmac('sha256', secret)
    .update(`${timestamp}.${payloadRaw}`)
    .digest('hex');

  const a = Buffer.from(providedSig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
