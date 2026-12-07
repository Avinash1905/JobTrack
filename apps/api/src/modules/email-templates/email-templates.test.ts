import assert from 'node:assert/strict';
import test from 'node:test';
import { EmailTemplateRenderer } from './template-renderer.js';

test('EmailTemplateRenderer renders all 8 transactional templates safely', () => {
  const renderer = new EmailTemplateRenderer();
  assert.equal(renderer.listCatalog().length, 8);

  const welcome = renderer.render('welcome_verification', {
    recipientName: 'Avinash <script>alert(1)</script>',
    verifyUrl: 'https://jobtrack.dev/verify?tok=abc',
    expiresHours: 24,
    roleLabel: 'Job Seeker',
  });
  assert.ok(welcome.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.equal(welcome.warnings.length, 0);

  const reset = renderer.render('password_reset', {
    recipientName: 'Avinash',
    resetUrl: 'javascript:evil()',
    expiresMinutes: 30,
    requestIp: '203.0.113.5',
    userAgentSummary: 'Chrome / Windows',
  });
  assert.ok(reset.html.includes('href="#"'));
  assert.ok(reset.warnings.some((w) => w.includes('sanitized URLs')));

  const interview = renderer.render('interview_scheduled', {
    candidateName: 'Priya',
    companyName: 'Stripe',
    roleTitle: 'Backend Engineer',
    roundName: 'System Design',
    scheduledStartFormatted: '2026-12-10 15:00',
    durationMinutes: 60,
    timezone: 'Asia/Kolkata',
    meetingLinkOrLocation: 'https://meet.jobtrack.dev/room-1',
    interviewers: ['Elena', 'Marcus'],
    prepNotesUrl: 'https://jobtrack.dev/interviews/int_1',
  });
  assert.ok(interview.subject.includes('Stripe'));

  const deadline = renderer.render('application_deadline_alert', {
    recipientName: 'Priya',
    companyName: 'Cloudflare',
    roleTitle: 'Systems Engineer',
    deadlineFormatted: '2026-12-11 23:59 UTC',
    hoursRemaining: 12,
    applicationUrl: 'https://jobtrack.dev/applications/app_1',
    checklistRemainingCount: 2,
  });
  assert.ok(deadline.html.includes('12 hours remaining'));

  const drive = renderer.render('placement_drive_announcement', {
    studentName: 'Rohan',
    universityName: 'NIT Warangal',
    companyName: 'Atlassian',
    roleTitle: 'SDE-1',
    ctcPackageLabel: '₹42 LPA',
    minCgpa: 7.5,
    eligibleBranches: ['CSE', 'ECE'],
    registrationDeadline: '2026-12-14',
    registerUrl: 'https://jobtrack.dev/placement/drv_1',
  });
  assert.ok(drive.html.includes('NIT Warangal'));

  const digest = renderer.render('saved_search_digest', {
    recipientName: 'Avinash',
    searchName: 'Remote TypeScript',
    totalMatches: 2,
    jobs: [
      {
        title: 'Senior TypeScript Engineer',
        companyName: 'Linear',
        location: 'Remote',
        workMode: 'remote',
        salaryLabel: '$190k',
        matchScorePct: 92,
        jobUrl: 'https://jobtrack.dev/jobs/job_1',
      },
    ],
    manageAlertsUrl: 'https://jobtrack.dev/jobs/saved',
  });
  assert.ok(digest.html.includes('92% match'));

  const weekly = renderer.render('weekly_progress_report', {
    recipientName: 'Avinash',
    weekLabel: 'Nov 30 - Dec 6',
    applicationsSubmitted: 11,
    interviewsCompleted: 3,
    skillHoursLogged: 9.5,
    responseRatePct: 27,
    streakDays: 6,
    topNextAction: 'Follow up on Stripe System Design prep notes.',
    dashboardUrl: 'https://jobtrack.dev/analytics',
  });
  assert.ok(weekly.html.includes('27%'));

  const invoice = renderer.render('invoice_receipt', {
    customerName: 'Avinash',
    planName: 'Pro',
    invoiceNumber: 'INV-2026-0091',
    issuedDate: '2026-12-01',
    billingPeriod: 'Dec 2026',
    lineItems: [{ description: 'JobTrack Pro Monthly', quantity: 1, amountFormatted: '$19.00' }],
    subtotalFormatted: '$19.00',
    discountFormatted: '$0.00',
    taxFormatted: '$0.00',
    totalFormatted: '$19.00',
    billingPortalUrl: 'https://jobtrack.dev/billing',
  });
  assert.ok(invoice.html.includes('INV-2026-0091'));
});
