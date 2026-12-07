import { JOBTRACK_VERSION } from '@jobtrack/shared';

export interface SdkClientConfig {
  baseUrl: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

export class JobTrackSdkError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'JobTrackSdkError';
    this.status = status;
    this.code = code;
  }
}

export class JobTrackClient {
  private readonly baseUrl: string;
  private token?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SdkClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.token = config.token;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  setToken(token: string | undefined): void {
    this.token = token;
  }

  async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown
  ): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    const payload = (await res.json()) as Record<string, unknown>;
    if (!res.ok || payload.success === false) {
      const err = (payload.error ?? {}) as Record<string, unknown>;
      throw new JobTrackSdkError(
        res.status,
        String(err.code ?? 'SDK_ERROR'),
        String(err.detail ?? res.statusText ?? 'Request failed')
      );
    }
    return ('data' in payload ? payload.data : payload) as T;
  }

  readonly auth = {
    register: (input: { email: string; password: string; fullName: string; role?: string }) =>
      this.request('POST', '/api/v1/auth/register', input),
    login: (input: { email: string; password: string }) =>
      this.request<{ status: string; tokens?: { accessToken: string; refreshToken: string } }>(
        'POST',
        '/api/v1/auth/login',
        input
      ),
    me: () => this.request('GET', '/api/v1/auth/me'),
  };

  readonly jobs = {
    search: (query = '') => this.request('GET', `/api/v1/jobs${query ? `?${query}` : ''}`),
    create: (input: Record<string, unknown>) => this.request('POST', '/api/v1/jobs', input),
    compareOffers: (input: Record<string, unknown>) =>
      this.request('POST', '/api/v1/jobs/compare-offers', input),
  };

  readonly applications = {
    list: () => this.request('GET', '/api/v1/applications'),
    board: () => this.request('GET', '/api/v1/applications/board'),
    create: (input: Record<string, unknown>) => this.request('POST', '/api/v1/applications', input),
    transition: (id: string, targetStatus: string, note?: string) =>
      this.request('POST', `/api/v1/applications/${id}/transition`, { targetStatus, note }),
  };

  readonly resumes = {
    list: () => this.request('GET', '/api/v1/resumes'),
    create: (input: Record<string, unknown>) => this.request('POST', '/api/v1/resumes', input),
    diff: (id: string, from: number, to: number) =>
      this.request('GET', `/api/v1/resumes/${id}/diff?from=${from}&to=${to}`),
  };

  readonly matching = {
    analyzeResume: (resumeText: string) =>
      this.request('POST', '/api/v1/matching/analyze-resume', { resumeText }),
    matchJob: (resumeText: string, jobDescription: string, requiredSkills?: string[]) =>
      this.request('POST', '/api/v1/matching/match-job', {
        resumeText,
        jobDescription,
        requiredSkills,
      }),
    recommendJobs: (resumeId: string) =>
      this.request('GET', `/api/v1/matching/recommend-jobs/${resumeId}`),
  };

  readonly analytics = {
    funnel: () => this.request('GET', '/api/v1/analytics/funnel'),
    careerReport: () => this.request('GET', '/api/v1/analytics/career-report'),
  };

  readonly notifications = {
    inbox: () => this.request('GET', '/api/v1/notifications'),
    markAllRead: () => this.request('POST', '/api/v1/notifications/read-all'),
  };

  readonly billing = {
    plans: () => this.request('GET', '/api/v1/billing/plans'),
    subscribe: (input: Record<string, unknown>) =>
      this.request('POST', '/api/v1/billing/subscribe', input),
  };
}

export function getSdkMetadata(): { version: string; userAgent: string } {
  return {
    version: JOBTRACK_VERSION,
    userAgent: `jobtrack-sdk/${JOBTRACK_VERSION}`,
  };
}
