import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { CompaniesCrmPage } from '../companies/CompaniesCrmPage';
import { RecruiterPortalPage } from '../companies/RecruiterPortalPage';
import { PlacementConsolePage } from './PlacementConsolePage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/placement">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Companies, Recruiter Portal, and Placement Console Pages', () => {
  it('renders CompaniesCrmPage, RecruiterPortalPage, and PlacementConsolePage', () => {
    const cmpHtml = wrap(<CompaniesCrmPage />);
    expect(cmpHtml).toContain('Target Companies &amp; Culture Research');
    expect(cmpHtml).toContain('Neha Verma');

    const recHtml = wrap(<RecruiterPortalPage />);
    expect(recHtml).toContain('Recruiter Candidate Pipeline');
    expect(recHtml).toContain('94%');

    const plcHtml = wrap(<PlacementConsolePage />);
    expect(plcHtml).toContain('Placement Cell Drive &amp; Eligibility Console');
    expect(plcHtml).toContain('Atlassian');
  });
});
