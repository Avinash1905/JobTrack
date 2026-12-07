import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { JobDiscoveryPage } from './JobDiscoveryPage';
import { OfferComparisonPage, computeOfferMetrics } from './OfferComparisonPage';
import { ApplicationsPage } from '../applications/ApplicationsPage';
import { KanbanPipelinePage } from '../applications/KanbanPipelinePage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/jobs">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Jobs, Applications, Kanban, and Offer Comparison Pages', () => {
  it('renders JobDiscoveryPage with job listings and facets', () => {
    const html = wrap(
      <JobDiscoveryPage
        initialJobs={[
          {
            relevanceScore: 95,
            job: {
              id: 'job_1',
              companyName: 'Stripe',
              title: 'Staff Backend Engineer',
              location: 'Remote',
              workMode: 'remote',
              employmentType: 'full_time',
              experienceLevel: 'staff',
              salaryMin: 210000,
              salaryMax: 250000,
              salaryCurrency: 'USD',
              skills: ['TypeScript', 'Distributed Systems'],
              description: 'Payments infrastructure',
              applyUrl: null,
              publishedAt: '2026-12-07T00:00:00Z',
            },
          },
        ]}
      />
    );
    expect(html).toContain('Staff Backend Engineer');
    expect(html).toContain('95%');
  });

  it('renders ApplicationsPage and KanbanPipelinePage', () => {
    const sampleApp = {
      id: 'app_1',
      companyName: 'Linear',
      jobTitle: 'Product Engineer',
      location: 'Remote',
      workMode: 'remote',
      status: 'applied' as const,
      stageKey: 'applied',
      priority: 'high' as const,
      expectedSalary: 195000,
      currency: 'USD',
      appliedAt: '2026-12-07T00:00:00Z',
      deadlineAt: null,
      updatedAt: '2026-12-07T00:00:00Z',
    };

    const tableHtml = wrap(<ApplicationsPage initialApplications={[sampleApp]} />);
    expect(tableHtml).toContain('Linear');
    expect(tableHtml).toContain('Product Engineer');

    const kanbanHtml = wrap(
      <KanbanPipelinePage
        initialColumns={[
          {
            stage: { key: 'applied', label: 'Applied', wipLimit: 10, color: '#3b82f6' },
            applications: [sampleApp],
            count: 1,
            wipExceeded: false,
          },
        ]}
      />
    );
    expect(kanbanHtml).toContain('Application Pipeline Kanban');
    expect(kanbanHtml).toContain('Advance');
  });

  it('computes offer COLA metrics and renders OfferComparisonPage', () => {
    const metrics = computeOfferMetrics({
      id: 'o1',
      companyName: 'Acme',
      roleTitle: 'SWE',
      baseSalary: 150000,
      annualBonus: 15000,
      annualEquity: 35000,
      signingBonus: 0,
      costOfLivingIndex: 125,
    });
    expect(metrics.totalAnnual).toBe(200000);
    expect(metrics.colaAdjusted).toBe(160000);

    const html = wrap(<OfferComparisonPage />);
    expect(html).toContain('RemoteFlow');
  });
});
