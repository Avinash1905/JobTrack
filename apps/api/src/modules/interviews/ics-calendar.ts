import type { InterviewRecord } from './interview.types.js';

function formatIcsDateUtc(iso: string): string {
  const d = new Date(iso);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildInterviewIcsCalendar(
  interviews: readonly InterviewRecord[],
  calendarName = 'JobTrack Interviews'
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JobTrack//Interview Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  const stamp = formatIcsDateUtc(new Date().toISOString());

  for (const iv of interviews) {
    const summary = `${iv.companyName} — ${iv.roundName} (${iv.roleTitle})`;
    const descParts = [
      `Type: ${iv.interviewType.replace(/_/g, ' ')}`,
      `Status: ${iv.status}`,
      iv.interviewerNames.length > 0 ? `Interviewers: ${iv.interviewerNames.join(', ')}` : '',
      iv.locationOrLink ? `Location/Link: ${iv.locationOrLink}` : '',
    ].filter(Boolean);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${iv.id}@jobtrack.dev`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${formatIcsDateUtc(iv.scheduledStart)}`,
      `DTEND:${formatIcsDateUtc(iv.scheduledEnd)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      ...(iv.locationOrLink ? [`LOCATION:${escapeIcsText(iv.locationOrLink)}`] : []),
      `STATUS:${iv.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
