import { escapeHtml, sanitizeHref } from '@jobtrack/shared';
import type { ResumeDocumentModel, ResumePrintTheme } from './exporter.types.js';

const THEME_STYLESHEETS: Record<ResumePrintTheme, string> = {
  ats_classic: `
    body { font-family: 'Georgia', 'Times New Roman', serif; color: #111827; max-width: 820px; margin: 0 auto; padding: 32px; line-height: 1.45; }
    h1 { font-size: 24px; margin: 0 0 4px; text-transform: uppercase; letter-spacing: 0.04em; text-align: center; }
    .contact { text-align: center; font-size: 12px; color: #374151; margin-bottom: 18px; border-bottom: 1.5px solid #111827; padding-bottom: 10px; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid #d1d5db; padding-bottom: 3px; margin: 18px 0 8px; }
  `,
  modern_tech: `
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; max-width: 840px; margin: 0 auto; padding: 34px; line-height: 1.5; }
    h1 { font-size: 28px; margin: 0 0 4px; color: #1d4ed8; font-weight: 800; letter-spacing: -0.02em; }
    .headline { font-size: 14px; font-weight: 600; color: #334155; margin-bottom: 6px; }
    .contact { font-size: 12px; color: #475569; margin-bottom: 18px; padding-bottom: 12px; border-bottom: 2px solid #2563eb; }
    h2 { font-size: 14px; font-weight: 700; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.05em; margin: 20px 0 10px; }
    .pill { display: inline-block; padding: 3px 9px; margin: 2px 4px 2px 0; background: #eff6ff; color: #1e40af; border-radius: 999px; font-size: 11px; font-weight: 600; }
  `,
  executive_clean: `
    body { font-family: 'Segoe UI', Roboto, Helvetica, sans-serif; color: #1e293b; max-width: 820px; margin: 0 auto; padding: 36px; line-height: 1.5; }
    h1 { font-size: 26px; margin: 0 0 4px; font-weight: 700; color: #0f172a; }
    .headline { font-size: 15px; color: #0f766e; font-weight: 600; margin-bottom: 8px; }
    .contact { font-size: 12px; color: #475569; margin-bottom: 20px; padding: 10px 14px; background: #f8fafc; border-left: 4px solid #0f766e; }
    h2 { font-size: 14px; font-weight: 700; color: #0f172a; border-left: 3px solid #0f766e; padding-left: 8px; margin: 20px 0 10px; }
    .pill { display: inline-block; padding: 2px 8px; margin: 2px 4px 2px 0; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 11px; }
  `,
  academic_cv: `
    body { font-family: 'Palatino Linotype', 'Book Antiqua', Georgia, serif; color: #1c1917; max-width: 820px; margin: 0 auto; padding: 34px; line-height: 1.5; }
    h1 { font-size: 23px; margin: 0 0 4px; font-weight: 700; }
    .headline { font-size: 13px; font-style: italic; color: #44403c; margin-bottom: 6px; }
    .contact { font-size: 12px; color: #57534e; border-top: 1px solid #a8a29e; border-bottom: 1px solid #a8a29e; padding: 6px 0; margin-bottom: 16px; }
    h2 { font-size: 14px; font-variant: small-caps; letter-spacing: 0.06em; border-bottom: 1px solid #78716c; margin: 18px 0 8px; padding-bottom: 2px; }
  `,
};

export function renderResumeHtmlDocument(
  doc: ResumeDocumentModel,
  theme: ResumePrintTheme = 'modern_tech',
): string {
  const contacts: string[] = [escapeHtml(doc.email)];
  if (doc.phone) contacts.push(escapeHtml(doc.phone));
  if (doc.location) contacts.push(escapeHtml(doc.location));
  if (doc.linkedinUrl) {
    contacts.push(`<a href="${escapeHtml(sanitizeHref(doc.linkedinUrl))}">LinkedIn</a>`);
  }
  if (doc.githubUrl) {
    contacts.push(`<a href="${escapeHtml(sanitizeHref(doc.githubUrl))}">GitHub</a>`);
  }
  if (doc.websiteUrl) {
    contacts.push(`<a href="${escapeHtml(sanitizeHref(doc.websiteUrl))}">Portfolio</a>`);
  }

  const skillsHtml = doc.skills
    .map((s) => `<span class="pill">${escapeHtml(s)}</span>`)
    .join(' ');

  const expHtml = doc.experience
    .map(
      (exp) => `<div class="entry">
  <div class="entry-head">
    <strong>${escapeHtml(exp.role)}</strong> &mdash; <span>${escapeHtml(exp.company)}</span>
    <span class="dates">${escapeHtml(exp.startDate)} &ndash; ${escapeHtml(exp.endDate)}${exp.location ? ` | ${escapeHtml(exp.location)}` : ''}</span>
  </div>
  <ul>${exp.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
</div>`,
    )
    .join('\n');

  const projHtml = doc.projects
    .map(
      (p) => `<div class="entry">
  <div class="entry-head">
    <strong>${p.url ? `<a href="${escapeHtml(sanitizeHref(p.url))}">${escapeHtml(p.name)}</a>` : escapeHtml(p.name)}</strong>
    <span class="dates">${escapeHtml(p.stack.join(' · '))}</span>
  </div>
  <p style="margin:4px 0;">${escapeHtml(p.summary)}</p>
  ${p.highlights.length ? `<ul>${p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
</div>`,
    )
    .join('\n');

  const eduHtml = doc.education
    .map(
      (ed) => `<div class="entry">
  <div class="entry-head">
    <strong>${escapeHtml(ed.institution)}</strong> &mdash; ${escapeHtml(ed.degree)}${ed.fieldOfStudy ? ` in ${escapeHtml(ed.fieldOfStudy)}` : ''}
    <span class="dates">${escapeHtml(ed.graduationDate)}${ed.gpaLabel ? ` | ${escapeHtml(ed.gpaLabel)}` : ''}</span>
  </div>
  ${ed.highlights?.length ? `<ul>${ed.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
</div>`,
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(doc.fullName)} — Resume (${theme})</title>
  <style>
    @page { size: A4; margin: 14mm; }
    @media print { body { padding: 0 !important; } a { color: inherit; text-decoration: none; } }
    .entry { margin-bottom: 12px; }
    .entry-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px; font-size: 13.5px; }
    .dates { font-size: 12px; color: #64748b; }
    ul { margin: 5px 0 0 18px; padding: 0; font-size: 13px; }
    li { margin-bottom: 3px; }
    .pill { display: inline-block; font-size: 12px; margin-right: 8px; }
    ${THEME_STYLESHEETS[theme]}
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(doc.fullName)}</h1>
    ${doc.headline ? `<div class="headline">${escapeHtml(doc.headline)}</div>` : ''}
    <div class="contact">${contacts.join(' &bull; ')}</div>
  </header>
  ${doc.summary ? `<section><h2>Summary</h2><p style="font-size:13.5px;margin:4px 0;">${escapeHtml(doc.summary)}</p></section>` : ''}
  ${doc.skills.length ? `<section><h2>Core Skills</h2><div>${skillsHtml}</div></section>` : ''}
  ${doc.experience.length ? `<section><h2>Experience</h2>${expHtml}</section>` : ''}
  ${doc.projects.length ? `<section><h2>Projects</h2>${projHtml}</section>` : ''}
  ${doc.education.length ? `<section><h2>Education</h2>${eduHtml}</section>` : ''}
  ${doc.certifications?.length ? `<section><h2>Certifications</h2><ul>${doc.certifications.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul></section>` : ''}
  ${doc.awards?.length ? `<section><h2>Awards</h2><ul>${doc.awards.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul></section>` : ''}
</body>
</html>`;
}
