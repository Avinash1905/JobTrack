import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { NotificationsPage } from '../notifications/NotificationsPage';
import { BillingPortalPage } from '../billing/BillingPortalPage';
import { AdminConsolePage } from './AdminConsolePage';
import { IntegrationsPage } from '../integrations/IntegrationsPage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/admin">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Phase 8 Web Console Pages', () => {
  it('renders Notifications, Billing, Admin, and Integrations pages cleanly', () => {
    const nHtml = wrap(<NotificationsPage />);
    expect(nHtml).toContain('Notification Center');
    expect(nHtml).toContain('24h Interview Reminder');

    const bHtml = wrap(<BillingPortalPage />);
    expect(bHtml).toContain('Subscription Plans &amp; Usage Quotas');
    expect(bHtml).toContain('JobTrack Pro');

    const aHtml = wrap(<AdminConsolePage />);
    expect(aHtml).toContain('User Directory &amp; Moderation');
    expect(aHtml).toContain('ai_cover_letters');

    const iHtml = wrap(<IntegrationsPage />);
    expect(iHtml).toContain('Import &amp; Export Data Studio');
    expect(iHtml).toContain('Outbound Webhooks');
  });
});
