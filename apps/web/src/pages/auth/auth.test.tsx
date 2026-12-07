import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { RequireAuth, RequirePermission } from '../../components/auth/RequireAuth';
import { ForgotResetPasswordPage, LoginPage, RegisterPage } from './AuthPages';
import { SecuritySettingsPage } from '../settings/SecuritySettingsPage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/login">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Frontend Authentication & Security Pages', () => {
  it('renders LoginPage, RegisterPage, and ForgotResetPasswordPage', () => {
    const loginHtml = wrap(<LoginPage />);
    expect(loginHtml).toContain('Sign in to JobTrack');

    const regHtml = wrap(<RegisterPage />);
    expect(regHtml).toContain('Create your JobTrack account');
    expect(regHtml).toContain('Placement Officer');

    const resetHtml = wrap(<ForgotResetPasswordPage />);
    expect(resetHtml).toContain('Reset Password');
  });

  it('renders RequireAuth fallback and SecuritySettingsPage tables', () => {
    const guarded = wrap(
      <RequireAuth>
        <div>Secret Workspace</div>
      </RequireAuth>
    );
    expect(guarded).toContain('Sign in required');

    const perm = wrap(
      <RequirePermission permission="admin:users">
        <div>Admin</div>
      </RequirePermission>
    );
    expect(perm).toContain('Access Restricted');

    const secHtml = wrap(
      <SecuritySettingsPage
        initialSessions={[
          {
            id: 'ses_1',
            ipAddress: '10.0.0.1',
            userAgent: 'Chrome',
            deviceLabel: 'Workstation',
            lastActiveAt: '2026-12-07T00:00:00Z',
          },
        ]}
        initialApiKeys={[
          {
            id: 'key_1',
            name: 'CLI Sync',
            keyPrefix: 'jt_live_abc',
            scopes: ['job:read'],
            createdAt: '2026-12-07T00:00:00Z',
            revokedAt: null,
          },
        ]}
      />
    );
    expect(secHtml).toContain('Workstation');
    expect(secHtml).toContain('CLI Sync');
  });
});
