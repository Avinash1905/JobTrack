import { Briefcase, Calendar, FileCheck2, Target } from 'lucide-react';
import { SYSTEM_MODULES } from '@jobtrack/shared';
import { AppShell } from './components/layout/AppShell';
import { Card, CardBody, CardHeader, StatCard } from './components/ui/Card';
import { StatusPill } from './components/ui/Badge';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider } from './lib/auth-context';
import { Link, RouterProvider, useRouter } from './lib/router';
import { ThemeProvider } from './lib/theme';
import { ForgotResetPasswordPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { SecuritySettingsPage } from './pages/settings/SecuritySettingsPage';
import { JobDiscoveryPage } from './pages/jobs/JobDiscoveryPage';
import { OfferComparisonPage } from './pages/jobs/OfferComparisonPage';
import { ApplicationsPage } from './pages/applications/ApplicationsPage';
import { KanbanPipelinePage } from './pages/applications/KanbanPipelinePage';
import { ProfilePortfolioPage } from './pages/profiles/ProfilePortfolioPage';
import { ResumeBuilderPage } from './pages/resumes/ResumeBuilderPage';
import { CoverLetterStudioPage } from './pages/resumes/CoverLetterStudioPage';
import { InterviewsPrepPage } from './pages/interviews/InterviewsPrepPage';
import { SkillsRoadmapPage } from './pages/roadmap/SkillsRoadmapPage';
import { CompaniesCrmPage } from './pages/companies/CompaniesCrmPage';
import { RecruiterPortalPage } from './pages/companies/RecruiterPortalPage';
import { PlacementConsolePage } from './pages/placement/PlacementConsolePage';
import { MatchingAnalyzerPage } from './pages/analytics/MatchingAnalyzerPage';
import { AnalyticsDashboardPage } from './pages/analytics/AnalyticsDashboardPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { BillingPortalPage } from './pages/billing/BillingPortalPage';
import { AdminConsolePage } from './pages/admin/AdminConsolePage';
import { IntegrationsPage } from './pages/integrations/IntegrationsPage';

function WorkspaceHome() {
  return (
    <>
      <div className="jt-grid-stats">
        <StatCard
          label="Core Platform Modules"
          value={SYSTEM_MODULES.length}
          delta="Full-stack architecture active"
          icon={<Target size={18} />}
        />
        <StatCard
          label="Active Applications"
          value={12}
          delta="Kanban pipeline synced"
          icon={<Briefcase size={18} />}
        />
        <StatCard
          label="Upcoming Interviews"
          value={3}
          delta="ICS calendar export ready"
          icon={<Calendar size={18} />}
        />
        <StatCard
          label="Resume Versions"
          value={4}
          delta="ATS analyzer ready"
          icon={<FileCheck2 size={18} />}
        />
      </div>

      <div style={{ marginTop: 20 }}>
        <Card>
          <CardHeader
            title="Platform Module Readiness"
            subtitle="All 18 JobTrack modules available across navigation"
            actions={<StatusPill status="active" />}
          />
          <CardBody>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SYSTEM_MODULES.map((mod) => (
                <span key={mod} className="jt-badge jt-badge-neutral">
                  {mod}
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
              <Link to="/jobs">Job Discovery</Link>
              <Link to="/pipeline">Pipeline Kanban</Link>
              <Link to="/resumes">Resume Builder</Link>
              <Link to="/matching">ATS Matcher</Link>
              <Link to="/notifications">Notifications</Link>
              <Link to="/billing">Billing</Link>
              <Link to="/integrations">Import / Webhooks</Link>
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function RoutedWorkspace() {
  const { path } = useRouter();

  const renderView = () => {
    switch (path) {
      case '/login':
        return <LoginPage />;
      case '/register':
        return <RegisterPage />;
      case '/forgot-password':
        return <ForgotResetPasswordPage />;
      case '/jobs':
        return <JobDiscoveryPage />;
      case '/offers':
        return <OfferComparisonPage />;
      case '/applications':
        return <ApplicationsPage />;
      case '/pipeline':
        return <KanbanPipelinePage />;
      case '/profile':
        return <ProfilePortfolioPage />;
      case '/resumes':
        return <ResumeBuilderPage />;
      case '/cover-letters':
        return <CoverLetterStudioPage />;
      case '/interviews':
        return <InterviewsPrepPage />;
      case '/roadmap':
        return <SkillsRoadmapPage />;
      case '/companies':
        return <CompaniesCrmPage />;
      case '/recruiter':
        return <RecruiterPortalPage />;
      case '/placement':
        return <PlacementConsolePage />;
      case '/matching':
        return <MatchingAnalyzerPage />;
      case '/analytics':
        return <AnalyticsDashboardPage />;
      case '/notifications':
        return <NotificationsPage />;
      case '/billing':
        return <BillingPortalPage />;
      case '/admin':
        return <AdminConsolePage />;
      case '/integrations':
        return <IntegrationsPage />;
      case '/settings':
        return <SecuritySettingsPage />;
      default:
        return <WorkspaceHome />;
    }
  };

  const title = path === '/' ? 'Command Center' : `JobTrack — ${path.slice(1).replace(/-/g, ' ')}`;
  return <AppShell title={title}>{renderView()}</AppShell>;
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider>
            <RoutedWorkspace />
          </RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
