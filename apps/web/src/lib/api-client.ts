export interface ApiClientErrorPayload {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field?: string; message: string }>;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Array<{ field?: string; message: string }>;

  constructor(payload: ApiClientErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  token?: string | null;
  headers?: Record<string, string>;
}

export function buildQueryString(
  query?: Record<string, string | number | boolean | undefined>
): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') {
      params.set(k, String(v));
    }
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  fetchImpl: typeof fetch = fetch
): Promise<T> {
  const url = `${path}${buildQueryString(options.query)}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...options.headers,
  };

  const response = await fetchImpl(url, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};

  if (!response.ok || parsed.success === false) {
    const errObj = (parsed.error ?? {}) as Record<string, unknown>;
    throw new ApiClientError({
      status: response.status,
      code: String(errObj.code ?? 'API_ERROR'),
      message: String(errObj.detail ?? errObj.message ?? response.statusText ?? 'Request failed'),
      details: Array.isArray(errObj.errors)
        ? (errObj.errors as Array<{ field?: string; message: string }>)
        : undefined,
    });
  }

  return ('data' in parsed ? parsed.data : parsed) as T;
}
