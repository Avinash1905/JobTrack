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
import { AdvancedJobDiscoveryPage } from './pages/modules/AdvancedJobDiscoveryPage';
import { CandidateProfileManagementPage } from './pages/modules/CandidateProfileManagementPage';
import { ResumeParserStudioPage } from './pages/modules/ResumeParserStudioPage';
import { ApplicationPipelineBoardPage } from './pages/modules/ApplicationPipelineBoardPage';
import { InterviewSchedulerPage } from './pages/modules/InterviewSchedulerPage';
import { RecruiterDashboardConsolePage } from './pages/modules/RecruiterDashboardConsolePage';
import { CompanyManagementHubPage } from './pages/modules/CompanyManagementHubPage';
import { CareerRoadmapPlannerPage } from './pages/modules/CareerRoadmapPlannerPage';
import { SkillsTrackingMatrixPage } from './pages/modules/SkillsTrackingMatrixPage';
import { SmartJobMatchingPage } from './pages/modules/SmartJobMatchingPage';
import { ApplicationAnalyticsConsolePage } from './pages/modules/ApplicationAnalyticsConsolePage';
import { NotificationPreferencesCenterPage } from './pages/modules/NotificationPreferencesCenterPage';
import { PlacementManagementDeskPage } from './pages/modules/PlacementManagementDeskPage';
import { JobAlertsManagerPage } from './pages/modules/JobAlertsManagerPage';
import { ResumeExportStudioPage } from './pages/modules/ResumeExportStudioPage';
import { SearchFiltersWorkbenchPage } from './pages/modules/SearchFiltersWorkbenchPage';
import { SavedJobsCollectionPage } from './pages/modules/SavedJobsCollectionPage';
import { ActivityHistoryTimelinePage } from './pages/modules/ActivityHistoryTimelinePage';
import { CandidateReportsCenterPage } from './pages/modules/CandidateReportsCenterPage';
import { AdminGovernanceDashboardPage } from './pages/modules/AdminGovernanceDashboardPage';
import { RecruiterAnalyticsSuitePage } from './pages/modules/RecruiterAnalyticsSuitePage';
import { InterviewFeedbackHubPage } from './pages/modules/InterviewFeedbackHubPage';
import { SalaryInsightsExplorerPage } from './pages/modules/SalaryInsightsExplorerPage';
import { CsvBulkImportWizardPage } from './pages/modules/CsvBulkImportWizardPage';
import { ApplicationRemindersPage } from './pages/modules/ApplicationRemindersPage';
import { UserSettingsWorkspacePage } from './pages/modules/UserSettingsWorkspacePage';
import { CompanyReviewsBoardPage } from './pages/modules/CompanyReviewsBoardPage';
import { CareerProgressTrackerPage } from './pages/modules/CareerProgressTrackerPage';
import { AdvancedReportingStudioPage } from './pages/modules/AdvancedReportingStudioPage';
import { UnifiedDashboardExperiencePage } from './pages/modules/UnifiedDashboardExperiencePage';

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
      case '/discovery-v2':
        return <AdvancedJobDiscoveryPage />;
      case '/candidate-profiles':
        return <CandidateProfileManagementPage />;
      case '/resume-parser':
        return <ResumeParserStudioPage />;
      case '/pipeline-board':
        return <ApplicationPipelineBoardPage />;
      case '/interview-scheduler':
        return <InterviewSchedulerPage />;
      case '/recruiter-console':
        return <RecruiterDashboardConsolePage />;
      case '/company-hub':
        return <CompanyManagementHubPage />;
      case '/career-roadmap':
        return <CareerRoadmapPlannerPage />;
      case '/skills-matrix':
        return <SkillsTrackingMatrixPage />;
      case '/smart-matching':
        return <SmartJobMatchingPage />;
      case '/analytics-console':
        return <ApplicationAnalyticsConsolePage />;
      case '/notification-prefs':
        return <NotificationPreferencesCenterPage />;
      case '/placement-desk':
        return <PlacementManagementDeskPage />;
      case '/job-alerts':
        return <JobAlertsManagerPage />;
      case '/resume-export':
        return <ResumeExportStudioPage />;
      case '/search-filters':
        return <SearchFiltersWorkbenchPage />;
      case '/saved-jobs':
        return <SavedJobsCollectionPage />;
      case '/activity-history':
        return <ActivityHistoryTimelinePage />;
      case '/candidate-reports':
        return <CandidateReportsCenterPage />;
      case '/admin-governance':
        return <AdminGovernanceDashboardPage />;
      case '/recruiter-analytics':
        return <RecruiterAnalyticsSuitePage />;
      case '/interview-feedback':
        return <InterviewFeedbackHubPage />;
      case '/salary-insights':
        return <SalaryInsightsExplorerPage />;
      case '/csv-import':
        return <CsvBulkImportWizardPage />;
      case '/app-reminders':
        return <ApplicationRemindersPage />;
      case '/user-settings':
        return <UserSettingsWorkspacePage />;
      case '/company-reviews':
        return <CompanyReviewsBoardPage />;
      case '/career-progress':
        return <CareerProgressTrackerPage />;
      case '/advanced-reporting':
        return <AdvancedReportingStudioPage />;
      case '/dashboard-v2':
        return <UnifiedDashboardExperiencePage />;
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
