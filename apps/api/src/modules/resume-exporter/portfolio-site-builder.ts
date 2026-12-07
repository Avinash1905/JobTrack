import { escapeHtml, sanitizeHref } from '@jobtrack/shared';
import type { PortfolioSiteTheme, ResumeDocumentModel } from './exporter.types.js';

const PORTFOLIO_PALETTES: Record<
  PortfolioSiteTheme,
  { bg: string; surface: string; text: string; muted: string; accent: string; border: string }
> = {
  dark_slate: {
    bg: '#0b1120',
    surface: '#111827',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#38bdf8',
    border: '#1e293b',
  },
  light_editorial: {
    bg: '#f8fafc',
    surface: '#ffffff',
    text: '#0f172a',
    muted: '#475569',
    accent: '#2563eb',
    border: '#e2e8f0',
  },
  emerald_grid: {
    bg: '#042f2e',
    surface: '#064e3b',
    text: '#ecfdf5',
    muted: '#a7f3d0',
    accent: '#34d399',
    border: '#065f46',
  },
  warm_studio: {
    bg: '#faf7f2',
    surface: '#ffffff',
    text: '#1c1917',
    muted: '#57534e',
    accent: '#d97706',
    border: '#e7e5e4',
  },
};

export function generateStaticPortfolioHtml(
  profile: ResumeDocumentModel,
  theme: PortfolioSiteTheme = 'dark_slate',
): string {
  const c = PORTFOLIO_PALETTES[theme];

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.fullName,
    jobTitle: profile.headline,
    email: profile.email,
    sameAs: [profile.linkedinUrl, profile.githubUrl, profile.websiteUrl].filter(Boolean),
    knowsAbout: profile.skills.slice(0, 15),
  });

  const projectsHtml = profile.projects
    .map(
      (proj) => `<article class="card">
  <h3>${proj.url ? `<a href="${escapeHtml(sanitizeHref(proj.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(proj.name)}</a>` : escapeHtml(proj.name)}</h3>
  <p class="muted">${escapeHtml(proj.summary)}</p>
  <div class="tags">${proj.stack.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
</article>`,
    )
    .join('\n');

  const experienceHtml = profile.experience
    .map(
      (exp) => `<div class="timeline-item">
  <div class="timeline-head">
    <strong>${escapeHtml(exp.role)}</strong> at <span>${escapeHtml(exp.company)}</span>
    <span class="muted">${escapeHtml(exp.startDate)} – ${escapeHtml(exp.endDate)}</span>
  </div>
  <ul>${exp.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
</div>`,
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(profile.fullName)} — Portfolio</title>
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: ${c.bg}; color: ${c.text}; line-height: 1.6; }
    .wrap { max-width: 960px; margin: 0 auto; padding: 48px 24px; }
    header { padding-bottom: 28px; border-bottom: 1px solid ${c.border}; }
    h1 { font-size: 36px; margin: 0 0 8px; letter-spacing: -0.02em; }
    h2 { font-size: 20px; margin: 36px 0 14px; color: ${c.accent}; }
    h3 { margin: 0 0 6px; font-size: 17px; }
    a { color: ${c.accent}; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .muted { color: ${c.muted}; font-size: 14px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .card { background: ${c.surface}; border: 1px solid ${c.border}; border-radius: 12px; padding: 18px; }
    .timeline-item { background: ${c.surface}; border: 1px solid ${c.border}; border-radius: 10px; padding: 16px 20px; margin-bottom: 12px; }
    .timeline-head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .tag { font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid ${c.border}; color: ${c.text}; }
    .links { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 12px; font-size: 14px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>${escapeHtml(profile.fullName)}</h1>
      <div style="font-size:18px;font-weight:600;color:${c.accent};">${escapeHtml(profile.headline)}</div>
      <p class="muted" style="max-width:720px;">${escapeHtml(profile.summary)}</p>
      <div class="links">
        <a href="mailto:${escapeHtml(profile.email)}">${escapeHtml(profile.email)}</a>
        ${profile.githubUrl ? `<a href="${escapeHtml(sanitizeHref(profile.githubUrl))}">GitHub</a>` : ''}
        ${profile.linkedinUrl ? `<a href="${escapeHtml(sanitizeHref(profile.linkedinUrl))}">LinkedIn</a>` : ''}
        ${profile.websiteUrl ? `<a href="${escapeHtml(sanitizeHref(profile.websiteUrl))}">Website</a>` : ''}
      </div>
    </header>
    <section>
      <h2>Skills</h2>
      <div class="tags">${profile.skills.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join('')}</div>
    </section>
    <section>
      <h2>Featured Projects</h2>
      <div class="grid">${projectsHtml}</div>
    </section>
    <section>
      <h2>Experience</h2>
      ${experienceHtml}
    </section>
  </div>
</body>
</html>`;
}
