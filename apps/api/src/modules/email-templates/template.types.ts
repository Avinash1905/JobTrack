export type EmailTemplateId =
  | 'welcome_verification'
  | 'password_reset'
  | 'interview_scheduled'
  | 'application_deadline_alert'
  | 'placement_drive_announcement'
  | 'saved_search_digest'
  | 'weekly_progress_report'
  | 'invoice_receipt';

export interface RenderedEmailMessage {
  templateId: EmailTemplateId;
  subject: string;
  preheader: string;
  html: string;
  text: string;
  warnings: string[];
}

export interface EmailTemplateDescriptor {
  id: EmailTemplateId;
  category: 'auth' | 'applications' | 'interviews' | 'placement' | 'digest' | 'billing';
  description: string;
  requiredFields: readonly string[];
}

export interface WelcomeVerificationVars {
  recipientName: string;
  verifyUrl: string;
  expiresHours: number;
  roleLabel: string;
}

export interface PasswordResetVars {
  recipientName: string;
  resetUrl: string;
  expiresMinutes: number;
  requestIp: string;
  userAgentSummary: string;
}

export interface InterviewScheduledVars {
  candidateName: string;
  companyName: string;
  roleTitle: string;
  roundName: string;
  scheduledStartFormatted: string;
  durationMinutes: number;
  timezone: string;
  meetingLinkOrLocation: string;
  interviewers: string[];
  prepNotesUrl: string;
}

export interface ApplicationDeadlineAlertVars {
  recipientName: string;
  companyName: string;
  roleTitle: string;
  deadlineFormatted: string;
  hoursRemaining: number;
  applicationUrl: string;
  checklistRemainingCount: number;
}

export interface PlacementDriveAnnouncementVars {
  studentName: string;
  universityName: string;
  companyName: string;
  roleTitle: string;
  ctcPackageLabel: string;
  minCgpa: number;
  eligibleBranches: string[];
  registrationDeadline: string;
  registerUrl: string;
}

export interface SavedSearchJobDigestItem {
  title: string;
  companyName: string;
  location: string;
  workMode: string;
  salaryLabel?: string;
  matchScorePct?: number;
  jobUrl: string;
}

export interface SavedSearchDigestVars {
  recipientName: string;
  searchName: string;
  totalMatches: number;
  jobs: SavedSearchJobDigestItem[];
  manageAlertsUrl: string;
}

export interface WeeklyProgressReportVars {
  recipientName: string;
  weekLabel: string;
  applicationsSubmitted: number;
  interviewsCompleted: number;
  skillHoursLogged: number;
  responseRatePct: number;
  streakDays: number;
  topNextAction: string;
  dashboardUrl: string;
}

export interface InvoiceLineItemVar {
  description: string;
  quantity: number;
  amountFormatted: string;
}

export interface InvoiceReceiptVars {
  customerName: string;
  planName: string;
  invoiceNumber: string;
  issuedDate: string;
  billingPeriod: string;
  lineItems: InvoiceLineItemVar[];
  subtotalFormatted: string;
  discountFormatted: string;
  taxFormatted: string;
  totalFormatted: string;
  billingPortalUrl: string;
}

export type EmailTemplateVariablesMap = {
  welcome_verification: WelcomeVerificationVars;
  password_reset: PasswordResetVars;
  interview_scheduled: InterviewScheduledVars;
  application_deadline_alert: ApplicationDeadlineAlertVars;
  placement_drive_announcement: PlacementDriveAnnouncementVars;
  saved_search_digest: SavedSearchDigestVars;
  weekly_progress_report: WeeklyProgressReportVars;
  invoice_receipt: InvoiceReceiptVars;
};
