import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { JobTrackFullSdk } from './resources.js';
import { ResilientSdkTransport, verifyJobTrackWebhookSignature } from './transport.js';

test('ResilientSdkTransport retries 503 responses, caches ETags, and paginates pages', async () => {
  let attempts = 0;
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    attempts += 1;

    if (url.endsWith('/retry-test')) {
      if (attempts === 1) {
        return new Response(JSON.stringify({ success: false, error: { code: 'TMP', detail: 'Busy' } }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true, data: { recovered: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ETag: 'W/"abc"' },
      });
    }

    if (url.endsWith('/etag-test')) {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (headers['If-None-Match'] === 'W/"v1"') {
        return new Response(null, { status: 304 });
      }
      return new Response(JSON.stringify({ success: true, data: { plans: ['free', 'pro'] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ETag: 'W/"v1"' },
      });
    }

    const pageMatch = url.match(/page=(\d+)/);
    const page = pageMatch ? Number(pageMatch[1]) : 1;
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          items: [{ id: `u_${page}` }],
          pagination: { page, pageSize: 1, totalItems: 2, totalPages: 2 },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const transport = new ResilientSdkTransport({
    baseUrl: 'https://api.jobtrack.dev',
    token: 'tok_123',
    fetchImpl: mockFetch,
    retryPolicy: { baseDelayMs: 5, maxDelayMs: 20, maxRetries: 2 },
  });

  const retryResult = await transport.request<{ recovered: boolean }>('GET', '/retry-test');
  assert.equal(retryResult.recovered, true);
  assert.equal(attempts, 2);

  const firstEtag = await transport.request<{ plans: string[] }>('GET', '/etag-test', undefined, {
    useETagCache: true,
  });
  const secondEtag = await transport.request<{ plans: string[] }>('GET', '/etag-test', undefined, {
    useETagCache: true,
  });
  assert.deepEqual(firstEtag.plans, ['free', 'pro']);
  assert.deepEqual(secondEtag.plans, ['free', 'pro']);

  const sdk = new JobTrackFullSdk({ baseUrl: 'https://api.jobtrack.dev', fetchImpl: mockFetch });
  const collected: Array<Record<string, unknown>> = [];
  for await (const batch of sdk.transport.paginateAll((p) => sdk.admin.listUsers(p))) {
    collected.push(...batch);
  }
  assert.deepEqual(collected, [{ id: 'u_1' }, { id: 'u_2' }]);
});

test('verifyJobTrackWebhookSignature validates timestamp tolerance and HMAC digest', () => {
  const secret = 'whsec_test_secret_key';
  const payload = JSON.stringify({ event: 'application.offer', id: 'app_9' });
  const ts = 1760000000;
  const sig = createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');

  assert.equal(verifyJobTrackWebhookSignature(payload, `t=${ts},v1=${sig}`, secret, 300, ts + 20), true);
  assert.equal(verifyJobTrackWebhookSignature(payload, `t=${ts},v1=${sig}`, secret, 300, ts + 900), false);
  assert.equal(verifyJobTrackWebhookSignature(payload, `t=${ts},v1=deadbeef`, secret, 300, ts), false);
});
