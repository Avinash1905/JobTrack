import test from 'node:test';
import assert from 'node:assert/strict';
import { getSdkMetadata, JobTrackClient, JobTrackSdkError } from './index.js';

test('sdk metadata returns versioned user agent', () => {
  const meta = getSdkMetadata();
  assert.equal(meta.version, '1.0.0');
  assert.equal(meta.userAgent, 'jobtrack-sdk/1.0.0');
});

test('JobTrackClient dispatches typed requests and wraps error responses', async () => {
  const calls: Array<{ url: string; method: string; auth?: string }> = [];
  const mockFetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, method: init?.method ?? 'GET', auth: headers.Authorization });
    if (url.includes('/fail')) {
      return new Response(
        JSON.stringify({ success: false, error: { code: 'NOT_FOUND', detail: 'Missing' } }),
        { status: 404 }
      );
    }
    return new Response(JSON.stringify({ success: true, data: { items: [] } }), { status: 200 });
  };

  const client = new JobTrackClient({
    baseUrl: 'https://api.jobtrack.dev/',
    token: 'tok_abc',
    fetchImpl: mockFetch as typeof fetch,
  });

  await client.applications.list();
  assert.equal(calls[0]?.url, 'https://api.jobtrack.dev/api/v1/applications');
  assert.equal(calls[0]?.auth, 'Bearer tok_abc');

  await assert.rejects(() => client.request('GET', '/fail'), JobTrackSdkError);
});
