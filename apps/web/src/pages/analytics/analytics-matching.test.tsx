import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { AnalyticsDashboardPage } from './AnalyticsDashboardPage';
import { MatchingAnalyzerPage, computeLocalMatchPreview } from './MatchingAnalyzerPage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/analytics">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Analytics & AI Matching Frontend Pages', () => {
  it('computes local match keyword overlaps and renders MatchingAnalyzerPage', () => {
    const preview = computeLocalMatchPreview(
      'TypeScript PostgreSQL Docker',
      'TypeScript PostgreSQL Kubernetes'
    );
    expect(preview.matched).toEqual(['postgresql', 'typescript']);
    expect(preview.missing).toEqual(['kubernetes']);
    expect(preview.score).toBe(67);

    const html = wrap(<MatchingAnalyzerPage />);
    expect(html).toContain('AI Resume &amp; Job Description Match Analyzer');
  });

  it('renders AnalyticsDashboardPage SVG funnel and source effectiveness table', () => {
    const html = wrap(<AnalyticsDashboardPage />);
    expect(html).toContain('Application Funnel Conversion');
    expect(html).toContain('referral');
    expect(html).toContain('<svg');
  });
});
