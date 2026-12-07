export const JOBTRACK_VERSION = '1.0.0';

export const SYSTEM_MODULES = [
  'auth',
  'profiles',
  'resumes',
  'jobs',
  'applications',
  'pipeline',
  'interviews',
  'companies',
  'skills',
  'placement',
  'notifications',
  'analytics',
  'admin',
  'billing',
  'integrations',
  'matching',
  'rbac',
  'audit',
] as const;

export type SystemModule = (typeof SYSTEM_MODULES)[number];

export * from './config/env.js';
export * from './errors/app-error.js';
export * from './logging/logger.js';
export * from './http/response.js';
export * from './domain/types.js';
export * from './domain/query-dsl.js';
export * from './utils/ids-and-dates.js';
export * from './utils/state-machine.js';
export * from './normalizers/location-cola.js';
export * from './normalizers/skill-taxonomy.js';
export * from './normalizers/markdown-safe.js';
export * from './normalizers/currency-fx.js';
export * from './normalizers/locale-formatters.js';
export * from './catalogs/index.js';
export * as advancedJobDiscovery from './features/advanced-job-discovery.js';
export * as candidateProfileMgmt from './features/candidate-profile-mgmt.js';
export * as resumeParsingModule from './features/resume-parsing-module.js';
export * as applicationPipelineV2 from './features/application-pipeline-v2.js';
export * as interviewSchedulingV2 from './features/interview-scheduling-v2.js';
export * as recruiterDashboardV2 from './features/recruiter-dashboard-v2.js';
export * as companyManagementV2 from './features/company-management-v2.js';
export * as careerRoadmapV2 from './features/career-roadmap-v2.js';
export * as skillsTrackingV2 from './features/skills-tracking-v2.js';
export * as jobMatchingV2 from './features/job-matching-v2.js';
export * as applicationAnalyticsV2 from './features/application-analytics-v2.js';
export * as notificationPreferencesV2 from './features/notification-preferences-v2.js';
export * as placementManagementV2 from './features/placement-management-v2.js';
export * as jobAlertsEngine from './features/job-alerts-engine.js';
export * as resumeExportStudio from './features/resume-export-studio.js';
export * as searchFiltersV2 from './features/search-filters-v2.js';
export * as savedJobsMgmt from './features/saved-jobs-mgmt.js';
export * as activityHistoryV2 from './features/activity-history-v2.js';
export * as candidateReportsV2 from './features/candidate-reports-v2.js';
export * as adminDashboardV2 from './features/admin-dashboard-v2.js';
export * as recruiterAnalyticsV2 from './features/recruiter-analytics-v2.js';
export * as interviewFeedbackV2 from './features/interview-feedback-v2.js';
export * as salaryInsightsV2 from './features/salary-insights-v2.js';
export * as csvImportV2 from './features/csv-import-v2.js';
export * as applicationRemindersV2 from './features/application-reminders-v2.js';
export * as userSettingsV2 from './features/user-settings-v2.js';
export * as companyReviewsV2 from './features/company-reviews-v2.js';
export * as careerProgressV2 from './features/career-progress-v2.js';
export * as advancedReportingV2 from './features/advanced-reporting-v2.js';
export * as dashboardExperienceV2 from './features/dashboard-experience-v2.js';
