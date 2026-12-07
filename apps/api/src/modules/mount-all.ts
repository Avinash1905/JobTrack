import type { Router } from 'express';
import type { EnvConfig } from '@jobtrack/shared';
import type { DatabaseConnection } from '../db/index.js';
import type { OpenApiRegistry } from '../http/openapi.js';
import { AdminService } from './admin/admin.service.js';
import { createAdminRouter } from './admin/admin.routes.js';
import { AnalyticsService } from './analytics/analytics.service.js';
import { createAnalyticsRouter } from './analytics/analytics.routes.js';
import { ApplicationPipelineService } from './applications/application-pipeline.service.js';
import { createApplicationsRouter } from './applications/application.routes.js';
import { AuditLogService } from './audit/audit.service.js';
import { createAuditRouter } from './audit/audit.routes.js';
import { createAuthenticateMiddleware } from './auth/auth.middleware.js';
import { createAuthRouter } from './auth/auth.routes.js';
import { AuthService } from './auth/auth.service.js';
import { seedRbacCatalog } from './auth/identity.seed.js';
import { JwtService } from './auth/jwt.service.js';
import { MfaService } from './auth/mfa.service.js';
import { PasswordService } from './auth/password.service.js';
import { ApiKeyRepository, SessionRepository, UserRepository } from './auth/user.repository.js';
import { BillingService } from './billing/billing.service.js';
import { createBillingRouter } from './billing/billing.routes.js';
import { CompanyCrmService } from './companies/company-crm.service.js';
import { createCompaniesRouter } from './companies/company.routes.js';
import { IntegrationService } from './integrations/integration.service.js';
import { createIntegrationsRouter } from './integrations/integration.routes.js';
import { MentorshipService } from './mentorship/mentorship.service.js';
import { createMentorshipRouter } from './mentorship/mentorship.routes.js';
import { FeedConnectorService } from './connectors/connector.service.js';
import { createConnectorsRouter } from './connectors/connector.routes.js';
import { InterviewService } from './interviews/interview.service.js';
import { createInterviewsRouter } from './interviews/interview.routes.js';
import { JobSearchService } from './jobs/job-search.service.js';
import { createJobsRouter } from './jobs/job.routes.js';
import { MatchingEngineService } from './matching/matching.engine.js';
import { createMatchingRouter } from './matching/matching.routes.js';
import { NotificationService } from './notifications/notification.service.js';
import { createNotificationsRouter } from './notifications/notification.routes.js';
import { PlacementCellService } from './placement/placement.service.js';
import { createPlacementRouter } from './placement/placement.routes.js';
import { ProfileService } from './profiles/profile.service.js';
import { createProfilesRouter } from './profiles/profile.routes.js';
import { RbacService } from './rbac/rbac.service.js';
import { ResumeService } from './resumes/resume.service.js';
import { createResumesRouter } from './resumes/resume.routes.js';
import { SkillsRoadmapService } from './skills/skills-roadmap.service.js';
import { createSkillsRoadmapRouter } from './skills/skills-roadmap.routes.js';

export function mountAllJobTrackModules(
  apiRouter: Router,
  registry: OpenApiRegistry,
  db: DatabaseConnection,
  config: EnvConfig
) {
  seedRbacCatalog(db);

  const passwords = new PasswordService(config.BCRYPT_OR_SCRYPT_COST);
  const jwtService = new JwtService(config.JWT_ACCESS_SECRET, config.JWT_ACCESS_TTL_SECONDS);
  const mfaService = new MfaService(db);
  const rbacService = new RbacService(db);
  const auditService = new AuditLogService(db);

  const authService = new AuthService({
    db,
    config,
    passwords,
    jwt: jwtService,
    mfa: mfaService,
    rbac: rbacService,
    audit: auditService,
  });

  const authenticate = createAuthenticateMiddleware({
    jwtService,
    userRepo: new UserRepository(db),
    sessionRepo: new SessionRepository(db),
    apiKeyRepo: new ApiKeyRepository(db),
    rbacService,
  });

  const jobService = new JobSearchService({ db, rbac: rbacService, audit: auditService });
  const appService = new ApplicationPipelineService({ db, rbac: rbacService, audit: auditService });
  const profileService = new ProfileService({ db, rbac: rbacService, audit: auditService });
  const resumeService = new ResumeService({ db, rbac: rbacService, audit: auditService });
  const interviewService = new InterviewService({ db, rbac: rbacService, audit: auditService });
  const skillsService = new SkillsRoadmapService({ db, rbac: rbacService });
  const crmService = new CompanyCrmService({ db, rbac: rbacService, audit: auditService });
  const placementService = new PlacementCellService({ db, rbac: rbacService, audit: auditService });
  const matchingService = new MatchingEngineService({
    db,
    pythonMatchingUrl: config.PYTHON_MATCHING_URL,
  });
  const analyticsService = new AnalyticsService({ db, rbac: rbacService });
  const notificationService = new NotificationService(db);
  const billingService = new BillingService({ db, rbac: rbacService, audit: auditService });
  const adminService = new AdminService({ db, rbac: rbacService, audit: auditService });
  const integrationService = new IntegrationService({ db, rbac: rbacService, audit: auditService });
  const mentorshipService = new MentorshipService({ db, audit: auditService });
  const connectorService = new FeedConnectorService({ db, audit: auditService });

  apiRouter.use('/auth', createAuthRouter({ db, authService, mfaService, jwtService, rbacService }, registry));
  apiRouter.use('/audit-logs', createAuditRouter({ auditService, rbacService, authenticate }, registry));
  apiRouter.use('/jobs', createJobsRouter({ jobService, rbacService, authenticate }, registry));
  apiRouter.use('/applications', createApplicationsRouter({ appService, rbacService, authenticate }, registry));
  apiRouter.use('/profiles', createProfilesRouter({ profileService, rbacService, authenticate }, registry));
  apiRouter.use('/resumes', createResumesRouter({ resumeService, rbacService, authenticate }, registry));
  apiRouter.use('/interviews', createInterviewsRouter({ interviewService, rbacService, authenticate }, registry));
  apiRouter.use('/skills', createSkillsRoadmapRouter({ skillsService, rbacService, authenticate }, registry));
  apiRouter.use('/companies', createCompaniesRouter({ crmService, rbacService, authenticate }, registry));
  apiRouter.use('/placement', createPlacementRouter({ placementService, rbacService, authenticate }, registry));
  apiRouter.use('/matching', createMatchingRouter({ matchingService, rbacService, authenticate }, registry));
  apiRouter.use('/analytics', createAnalyticsRouter({ analyticsService, rbacService, authenticate }, registry));
  apiRouter.use('/notifications', createNotificationsRouter({ notificationService, authenticate }, registry));
  apiRouter.use('/billing', createBillingRouter({ billingService, rbacService, authenticate }, registry));
  apiRouter.use('/admin', createAdminRouter({ adminService, rbacService, authenticate }, registry));
  apiRouter.use('/integrations', createIntegrationsRouter({ integrationService, rbacService, authenticate }, registry));
  apiRouter.use('/mentorship', createMentorshipRouter({ mentorshipService, authenticate }, registry));
  apiRouter.use('/connectors', createConnectorsRouter({ connectorService, authenticate }, registry));
}
