import { escapeHtml, sanitizeHref } from '@jobtrack/shared';
import {
  renderAlertBanner,
  renderKeyValueGrid,
  renderPrimaryButton,
  renderStatCardsRow,
  wrapEmailLayout,
} from './html-layout.js';
import type {
  EmailTemplateDescriptor,
  EmailTemplateId,
  EmailTemplateVariablesMap,
} from './template.types.js';

export const EMAIL_TEMPLATE_CATALOG: readonly EmailTemplateDescriptor[] = [
  {
    id: 'welcome_verification',
    category: 'auth',
    description: 'Account welcome and email verification link',
    requiredFields: ['recipientName', 'verifyUrl', 'expiresHours', 'roleLabel'],
  },
  {
    id: 'password_reset',
    category: 'auth',
    description: 'Password reset token notification with security metadata',
    requiredFields: ['recipientName', 'resetUrl', 'expiresMinutes', 'requestIp'],
  },
  {
    id: 'interview_scheduled',
    category: 'interviews',
    description: 'Interview schedule confirmation with timezone and prep link',
    requiredFields: ['candidateName', 'companyName', 'roleTitle', 'roundName', 'scheduledStartFormatted'],
  },
  {
    id: 'application_deadline_alert',
    category: 'applications',
    description: 'Upcoming application deadline reminder alert',
    requiredFields: ['recipientName', 'companyName', 'roleTitle', 'deadlineFormatted', 'hoursRemaining'],
  },
  {
    id: 'placement_drive_announcement',
    category: 'placement',
    description: 'Campus placement drive announcement for eligible students',
    requiredFields: ['studentName', 'universityName', 'companyName', 'roleTitle', 'registrationDeadline'],
  },
  {
    id: 'saved_search_digest',
    category: 'digest',
    description: 'Curated job matches digest from saved search criteria',
    requiredFields: ['recipientName', 'searchName', 'totalMatches', 'jobs'],
  },
  {
    id: 'weekly_progress_report',
    category: 'digest',
    description: 'Weekly career execution metrics and streak summary',
    requiredFields: ['recipientName', 'weekLabel', 'applicationsSubmitted', 'interviewsCompleted'],
  },
  {
    id: 'invoice_receipt',
    category: 'billing',
    description: 'Subscription invoice and itemized payment receipt',
    requiredFields: ['customerName', 'planName', 'invoiceNumber', 'totalFormatted'],
  },
];

type TemplateOutputBuilder<K extends EmailTemplateId> = (vars: EmailTemplateVariablesMap[K]) => {
  subject: string;
  preheader: string;
  html: string;
  text: string;
};

export const TEMPLATE_BUILDERS: { [K in EmailTemplateId]: TemplateOutputBuilder<K> } = {
  welcome_verification: (v) => {
    const subject = 'Verify your JobTrack account';
    const preheader = `Confirm your email to activate your ${v.roleLabel} workspace.`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Welcome to JobTrack, ${escapeHtml(v.recipientName)}</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Your <strong>${escapeHtml(v.roleLabel)}</strong> workspace is ready. Please verify your email address within
        <strong>${v.expiresHours} hours</strong> to unlock job tracking, resume analysis, and interview reminders.
      </p>
      ${renderPrimaryButton('Verify Email Address', v.verifyUrl)}
      ${renderAlertBanner('info', 'Security Notice', 'If you did not create a JobTrack account, you can safely ignore this message.')}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      footerReason: 'You received this because a new account was registered with this address.',
      bodyHtml,
    });
    const text = `Welcome to JobTrack, ${v.recipientName}\n\nVerify your ${v.roleLabel} account within ${v.expiresHours} hours:\n${v.verifyUrl}\n`;
    return { subject, preheader, html, text };
  },

  password_reset: (v) => {
    const subject = 'Reset your JobTrack password';
    const preheader = `Password reset request expiring in ${v.expiresMinutes} minutes.`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Password Reset Request</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${escapeHtml(v.recipientName)}, we received a request to reset your JobTrack password.
        This single-use link expires in <strong>${v.expiresMinutes} minutes</strong>.
      </p>
      ${renderPrimaryButton('Reset Password', v.resetUrl, '#dc2626')}
      ${renderKeyValueGrid([
        { label: 'Request IP', value: v.requestIp },
        { label: 'Client Device', value: v.userAgentSummary },
      ])}
      ${renderAlertBanner('warning', 'Did not request this?', 'Change your password immediately from Security Settings if you suspect unauthorized access.')}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      brandAccentHex: '#dc2626',
      footerReason: 'Security notification sent to protect your JobTrack credentials.',
      bodyHtml,
    });
    const text = `Password Reset Request\n\nHi ${v.recipientName},\nReset link (expires in ${v.expiresMinutes} min): ${v.resetUrl}\nIP: ${v.requestIp} | Device: ${v.userAgentSummary}\n`;
    return { subject, preheader, html, text };
  },

  interview_scheduled: (v) => {
    const subject = `Interview Scheduled: ${v.companyName} — ${v.roundName}`;
    const preheader = `${v.roleTitle} interview on ${v.scheduledStartFormatted} (${v.timezone}).`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Interview Confirmed</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${escapeHtml(v.candidateName)}, your <strong>${escapeHtml(v.roundName)}</strong> interview with
        <strong>${escapeHtml(v.companyName)}</strong> is scheduled.
      </p>
      ${renderKeyValueGrid([
        { label: 'Company & Role', value: `${v.companyName} — ${v.roleTitle}` },
        { label: 'When', value: `${v.scheduledStartFormatted} (${v.timezone})` },
        { label: 'Duration', value: `${v.durationMinutes} minutes` },
        { label: 'Location / Link', value: v.meetingLinkOrLocation },
        { label: 'Panelists', value: v.interviewers.length > 0 ? v.interviewers.join(', ') : 'TBA' },
      ])}
      ${renderPrimaryButton('Open Interview Prep & Checklist', v.prepNotesUrl)}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      footerReason: 'Interview calendar alert from your JobTrack schedule.',
      unsubscribeUrl: v.prepNotesUrl,
      bodyHtml,
    });
    const text = `Interview Confirmed: ${v.companyName} (${v.roleTitle})\nRound: ${v.roundName}\nWhen: ${v.scheduledStartFormatted} (${v.timezone}) for ${v.durationMinutes}m\nLocation: ${v.meetingLinkOrLocation}\nPrep: ${v.prepNotesUrl}\n`;
    return { subject, preheader, html, text };
  },

  application_deadline_alert: (v) => {
    const tone = v.hoursRemaining <= 24 ? 'urgent' : 'warning';
    const subject = `Deadline Alert (${v.hoursRemaining}h left): ${v.companyName} — ${v.roleTitle}`;
    const preheader = `Application closes ${v.deadlineFormatted}.`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Upcoming Application Deadline</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${escapeHtml(v.recipientName)}, don't miss the submission window for <strong>${escapeHtml(v.roleTitle)}</strong> at <strong>${escapeHtml(v.companyName)}</strong>.
      </p>
      ${renderAlertBanner(
        tone,
        `${v.hoursRemaining} hours remaining`,
        `Closes on ${v.deadlineFormatted}. Pending checklist items: ${v.checklistRemainingCount}.`,
      )}
      ${renderPrimaryButton('Review & Submit Application', v.applicationUrl, v.hoursRemaining <= 24 ? '#dc2626' : '#2563eb')}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      footerReason: 'Automated deadline reminder configured in JobTrack.',
      bodyHtml,
    });
    const text = `Deadline Alert: ${v.companyName} - ${v.roleTitle}\nCloses: ${v.deadlineFormatted} (${v.hoursRemaining}h left)\nOpen: ${v.applicationUrl}\n`;
    return { subject, preheader, html, text };
  },

  placement_drive_announcement: (v) => {
    const subject = `Campus Placement Drive: ${v.companyName} — ${v.roleTitle}`;
    const preheader = `${v.universityName} drive registration closes ${v.registrationDeadline}.`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">New Placement Drive Open</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${escapeHtml(v.studentName)}, <strong>${escapeHtml(v.universityName)} Placement Cell</strong> has opened registrations for <strong>${escapeHtml(v.companyName)}</strong>.
      </p>
      ${renderKeyValueGrid([
        { label: 'Role', value: v.roleTitle },
        { label: 'CTC Package', value: v.ctcPackageLabel },
        { label: 'Min CGPA', value: String(v.minCgpa) },
        { label: 'Eligible Branches', value: v.eligibleBranches.join(', ') },
        { label: 'Register By', value: v.registrationDeadline },
      ])}
      ${renderPrimaryButton('Apply via Placement Portal', v.registerUrl, '#059669')}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      brandAccentHex: '#059669',
      footerReason: `Campus placement update from ${v.universityName}.`,
      bodyHtml,
    });
    const text = `Campus Placement Drive: ${v.companyName} (${v.roleTitle})\nCTC: ${v.ctcPackageLabel} | Min CGPA: ${v.minCgpa}\nDeadline: ${v.registrationDeadline}\nRegister: ${v.registerUrl}\n`;
    return { subject, preheader, html, text };
  },

  saved_search_digest: (v) => {
    const subject = `${v.totalMatches} new jobs matching "${v.searchName}"`;
    const preheader = `Top new matches for your saved search ${v.searchName}.`;
    const jobCards = v.jobs
      .slice(0, 10)
      .map(
        (j) => `<div style="padding:14px;margin-bottom:10px;border:1px solid #e2e8f0;border-radius:8px;">
  <div style="font-weight:700;font-size:15px;color:#0f172a;">
    <a href="${escapeHtml(sanitizeHref(j.jobUrl))}" style="color:#2563eb;text-decoration:none;">${escapeHtml(j.title)}</a>
  </div>
  <div style="font-size:13px;color:#475569;margin-top:4px;">
    ${escapeHtml(j.companyName)} &bull; ${escapeHtml(j.location)} (${escapeHtml(j.workMode)})
    ${j.salaryLabel ? ` &bull; ${escapeHtml(j.salaryLabel)}` : ''}
    ${j.matchScorePct !== undefined ? ` &bull; <strong>${j.matchScorePct}% match</strong>` : ''}
  </div>
</div>`,
      )
      .join('\n');

    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Saved Search Digest</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${escapeHtml(v.recipientName)}, we found <strong>${v.totalMatches}</strong> new openings matching <strong>${escapeHtml(v.searchName)}</strong>:
      </p>
      ${jobCards}
      ${renderPrimaryButton('Manage Saved Searches', v.manageAlertsUrl)}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      footerReason: 'Saved job search alert digest.',
      unsubscribeUrl: v.manageAlertsUrl,
      bodyHtml,
    });
    const textList = v.jobs
      .slice(0, 10)
      .map((j) => `- ${j.title} at ${j.companyName} (${j.location}): ${j.jobUrl}`)
      .join('\n');
    const text = `Saved Search Digest: ${v.searchName} (${v.totalMatches} matches)\n\n${textList}\n`;
    return { subject, preheader, html, text };
  },

  weekly_progress_report: (v) => {
    const subject = `Weekly Career Report (${v.weekLabel}): ${v.applicationsSubmitted} applications sent`;
    const preheader = `Your response rate is ${v.responseRatePct}% with a ${v.streakDays}-day prep streak.`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Your Weekly Progress — ${escapeHtml(v.weekLabel)}</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Great momentum this week, ${escapeHtml(v.recipientName)}. Here is your career execution snapshot:
      </p>
      ${renderStatCardsRow([
        { label: 'Applications', value: String(v.applicationsSubmitted) },
        { label: 'Interviews', value: String(v.interviewsCompleted) },
        { label: 'Response Rate', value: `${v.responseRatePct}%` },
        { label: 'Prep Hours', value: `${v.skillHoursLogged}h`, hint: `${v.streakDays}d streak` },
      ])}
      ${renderAlertBanner('success', 'Recommended Next Action', v.topNextAction)}
      ${renderPrimaryButton('Open Analytics Dashboard', v.dashboardUrl)}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      footerReason: 'Weekly career insights report from JobTrack.',
      bodyHtml,
    });
    const text = `Weekly Report (${v.weekLabel})\nApplications: ${v.applicationsSubmitted} | Interviews: ${v.interviewsCompleted} | Response Rate: ${v.responseRatePct}% | Hours: ${v.skillHoursLogged}\nNext action: ${v.topNextAction}\n`;
    return { subject, preheader, html, text };
  },

  invoice_receipt: (v) => {
    const subject = `Receipt for JobTrack ${v.planName} — ${v.invoiceNumber}`;
    const preheader = `Payment of ${v.totalFormatted} confirmed for ${v.billingPeriod}.`;
    const itemRows = v.lineItems
      .map(
        (item) => `<tr>
  <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;">${escapeHtml(item.description)}</td>
  <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:center;">${item.quantity}</td>
  <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:right;">${escapeHtml(item.amountFormatted)}</td>
</tr>`,
      )
      .join('\n');

    const bodyHtml = `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Payment Receipt</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${escapeHtml(v.customerName)}, thank you for subscribing to <strong>JobTrack ${escapeHtml(v.planName)}</strong>.
      </p>
      ${renderKeyValueGrid([
        { label: 'Invoice Number', value: v.invoiceNumber },
        { label: 'Issued Date', value: v.issuedDate },
        { label: 'Billing Period', value: v.billingPeriod },
      ])}
      <table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:8px 10px;text-align:left;font-size:12px;color:#475569;border-bottom:1px solid #cbd5e1;">Description</th>
            <th style="padding:8px 10px;text-align:center;font-size:12px;color:#475569;border-bottom:1px solid #cbd5e1;">Qty</th>
            <th style="padding:8px 10px;text-align:right;font-size:12px;color:#475569;border-bottom:1px solid #cbd5e1;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      ${renderKeyValueGrid([
        { label: 'Subtotal', value: v.subtotalFormatted },
        { label: 'Discount', value: v.discountFormatted },
        { label: 'Tax', value: v.taxFormatted },
        { label: 'Total Paid', value: v.totalFormatted },
      ])}
      ${renderPrimaryButton('View Billing Portal', v.billingPortalUrl)}
    `;
    const html = wrapEmailLayout({
      title: subject,
      preheader,
      footerReason: 'Billing invoice notification for your JobTrack subscription.',
      bodyHtml,
    });
    const text = `Invoice ${v.invoiceNumber} — JobTrack ${v.planName}\nDate: ${v.issuedDate} | Period: ${v.billingPeriod}\nTotal Paid: ${v.totalFormatted}\nPortal: ${v.billingPortalUrl}\n`;
    return { subject, preheader, html, text };
  },
};
