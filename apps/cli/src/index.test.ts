import test from 'node:test';
import assert from 'node:assert/strict';
import { JobTrackClient } from '@jobtrack/sdk';
import { parseCliArgs } from './arg-parser.js';
import { formatTable } from './formatter.js';
import { runCli } from './index.js';

test('parseCliArgs handles flags, equals syntax, short flags, and positionals', () => {
  const parsed = parseCliArgs(['jobs', 'search', '--q=typescript', '--work-mode', 'remote', '-v']);
  assert.deepEqual(parsed.positionals, ['jobs', 'search']);
  assert.equal(parsed.flags.q, 'typescript');
  assert.equal(parsed.flags['work-mode'], 'remote');
  assert.equal(parsed.flags.v, true);
});

test('formatTable aligns headers and rows cleanly', () => {
  const out = formatTable(
    [
      { key: 'company', header: 'Company' },
      { key: 'status', header: 'Stage' },
    ],
    [{ company: 'Stripe', status: 'interviewing' }]
  );
  assert.ok(out.includes('Company'));
  assert.ok(out.includes('Stripe'));
  assert.ok(out.includes('interviewing'));
});

test('runCli executes doctor, applications list, and analytics funnel commands', async () => {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io = {
    stdout: (l: string) => stdout.push(l),
    stderr: (l: string) => stderr.push(l),
  };

  const mockFetch = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/v1/applications')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            { id: 'app_1', companyName: 'Stripe', jobTitle: 'SWE', status: 'applied', priority: 'high' },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.endsWith('/api/v1/analytics/funnel')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ stage: 'applied', count: 5, percentageOfApplied: 100 }],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 });
  };

  const client = new JobTrackClient({
    baseUrl: 'http://localhost:4000',
    token: 'tok_test',
    fetchImpl: mockFetch as typeof fetch,
  });

  assert.equal(await runCli(['--help'], { client, io }), 0);
  assert.equal(await runCli(['doctor', '--format', 'json'], { client, io }), 0);
  assert.equal(await runCli(['applications', 'list'], { client, io }), 0);
  assert.equal(await runCli(['analytics', 'funnel', '--format', 'csv'], { client, io }), 0);
  assert.equal(stderr.length, 0);
  assert.ok(stdout.some((line) => line.includes('Stripe')));
  assert.ok(stdout.some((line) => line.includes('stage,count,percentageOfApplied')));
});
