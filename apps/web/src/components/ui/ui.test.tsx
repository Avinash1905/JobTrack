import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { apiRequest, ApiClientError, buildQueryString } from '../../lib/api-client';
import { matchRoutePattern, RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from './Toast';
import { Button } from './Button';
import { Card, CardBody, CardHeader, StatCard } from './Card';
import { DataTable } from './Table';
import { StatusPill } from './Badge';
import { App } from '../../App';

describe('Web UI design system and utilities', () => {
  it('matchRoutePattern extracts dynamic route parameters', () => {
    expect(matchRoutePattern('/applications/:id', '/applications/app_123')).toEqual({
      id: 'app_123',
    });
    expect(matchRoutePattern('/jobs/:jobId/notes', '/jobs/j_1/other')).toBeNull();
  });

  it('buildQueryString ignores undefined and empty parameters', () => {
    expect(buildQueryString({ page: 2, q: 'typescript', remote: true, empty: '' })).toBe(
      '?page=2&q=typescript&remote=true'
    );
  });

  it('apiRequest parses envelopes and throws ApiClientError on failure', async () => {
    const okFetch = vi.fn(async () =>
      new Response(JSON.stringify({ success: true, data: { id: 'usr_1' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    const data = await apiRequest<{ id: string }>('/api/v1/me', {}, okFetch as unknown as typeof fetch);
    expect(data.id).toBe('usr_1');

    const failFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: false,
          error: { code: 'VALIDATION_ERROR', detail: 'Bad email' },
        }),
        { status: 422 }
      )
    );
    await expect(
      apiRequest('/api/v1/auth/login', { method: 'POST', body: {} }, failFetch as unknown as typeof fetch)
    ).rejects.toBeInstanceOf(ApiClientError);
  });

  it('renders App, Card, StatCard, Button, StatusPill, and DataTable cleanly', () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <ToastProvider>
          <RouterProvider initialPath="/jobs">
            <Card>
              <CardHeader title="Jobs" actions={<Button>New Job</Button>} />
              <CardBody>
                <StatCard label="Total" value={42} />
                <StatusPill status="interviewing" />
                <DataTable
                  columns={[{ key: 'title', header: 'Title', render: (r: { id: string; title: string }) => r.title }]}
                  rows={[{ id: '1', title: 'Staff Engineer' }]}
                  rowKey={(r) => r.id}
                />
              </CardBody>
            </Card>
          </RouterProvider>
        </ToastProvider>
      </ThemeProvider>
    );
    expect(html).toContain('Staff Engineer');
    expect(html).toContain('interviewing');

    const appHtml = renderToStaticMarkup(<App />);
    expect(appHtml).toContain('JobTrack');
    expect(appHtml).toContain('Platform Module Readiness');
  });
});
