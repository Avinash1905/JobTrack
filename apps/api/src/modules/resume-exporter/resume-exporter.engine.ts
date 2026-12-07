import { createHash } from 'node:crypto';
import type {
  AtsAuditReport,
  CompiledExportBundle,
  ExportFontFamily,
  ExportThemeKey,
  PaperSize,
  ResumeSectionKey,
  StudioCompileConfig,
  StudioResumeDocument,
} from './resume-exporter.types.js';

const FONT_STACKS: Record<ExportFontFamily, string> = {
  inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  georgia: "Georgia, 'Times New Roman', serif",
  merriweather: "'Merriweather', Georgia, serif",
  jetbrains_mono: "'JetBrains Mono', ui-monospace, monospace",
  source_serif: "'Source Serif 4', Georgia, serif",
  ibm_plex: "'IBM Plex Sans', 'Inter', sans-serif",
};

const ATS_SAFE_THEMES = new Set<ExportThemeKey>([
  'ats_classic',
  'modern_tech',
  'executive_clean',
  'academic_cv',
  'minimal_mono',
  'product_editorial',
]);

const STRONG_VERBS = new Set([
  'architected',
  'automated',
  'built',
  'consolidated',
  'decreased',
  'delivered',
  'designed',
  'engineered',
  'eliminated',
  'expanded',
  'hardened',
  'implemented',
  'improved',
  'launched',
  'led',
  'migrated',
  'optimized',
  'orchestrated',
  'reduced',
  'refactored',
  'scaled',
  'shipped',
  'spearheaded',
  'streamlined',
]);

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeLatex(input: string): string {
  return input
    .replaceAll('\\', '\\textbackslash{}')
    .replaceAll('&', '\\&')
    .replaceAll('%', '\\%')
    .replaceAll('$', '\\$')
    .replaceAll('#', '\\#')
    .replaceAll('_', '\\_')
    .replaceAll('{', '\\{')
    .replaceAll('}', '\\}');
}

export function applyRedactions(doc: StudioResumeDocument, redactedFields: readonly string[]): StudioResumeDocument {
  const hidden = new Set(redactedFields);
  return {
    ...doc,
    email: hidden.has('email') ? '[REDACTED EMAIL]' : doc.email,
    phone: hidden.has('phone') ? undefined : doc.phone,
    location: hidden.has('location') ? undefined : doc.location,
    websiteUrl: hidden.has('websiteUrl') ? undefined : doc.websiteUrl,
  };
}

export function evaluateAtsCompliance(
  doc: StudioResumeDocument,
  themeKey: ExportThemeKey
): AtsAuditReport {
  const allBullets: string[] = [];
  for (const exp of doc.experience) {
    for (const b of exp.bullets) allBullets.push(b);
  }
  for (const proj of doc.projects) {
    for (const h of proj.highlights) allBullets.push(h);
  }

  let quantified = 0;
  let strongVerb = 0;
  for (const b of allBullets) {
    const trimmed = b.trim();
    if (/\d+(?:\.\d+)?%|\$\d+|\d+x|\b\d{2,}\b|\b\d+\s*(?:ms|s|m|k|users|rps)\b/i.test(trimmed)) {
      quantified += 1;
    }
    const first = trimmed.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '') ?? '';
    if (STRONG_VERBS.has(first)) strongVerb += 1;
  }

  const totalBullets = allBullets.length;
  const quantifiedBulletRatio = totalBullets > 0 ? Number((quantified / totalBullets).toFixed(2)) : 0;
  const actionVerbCoverage = totalBullets > 0 ? Number((strongVerb / totalBullets).toFixed(2)) : 0;

  let presentSections = 0;
  if (doc.summary.trim().length >= 30) presentSections += 1;
  if (doc.experience.length > 0) presentSections += 1;
  if (doc.skills.length >= 4) presentSections += 1;
  if (doc.education.length > 0) presentSections += 1;
  const sectionCompleteness = Number((presentSections / 4).toFixed(2));

  const formattingSafetyScore = ATS_SAFE_THEMES.has(themeKey) ? 100 : 76;

  const findings: Array<{ severity: 'info' | 'warning' | 'critical'; message: string }> = [];
  if (!ATS_SAFE_THEMES.has(themeKey)) {
    findings.push({
      severity: 'warning',
      message: `Theme "${themeKey}" uses a two-column layout; legacy Taleo/Workday parsers prefer single-column ATS themes.`,
    });
  }
  if (quantifiedBulletRatio < 0.45 && totalBullets > 0) {
    findings.push({
      severity: 'warning',
      message: `Only ${Math.round(quantifiedBulletRatio * 100)}% of bullets include quantified metrics (target >= 50%).`,
    });
  }
  if (actionVerbCoverage < 0.6 && totalBullets > 0) {
    findings.push({
      severity: 'info',
      message: `Action-verb opener coverage is ${Math.round(actionVerbCoverage * 100)}%. Start more bullets with strong engineering verbs.`,
    });
  }
  if (doc.skills.length < 5) {
    findings.push({
      severity: 'critical',
      message: 'Skills inventory has fewer than 5 keywords, reducing ATS semantic recall.',
    });
  }
  if (findings.length === 0) {
    findings.push({
      severity: 'info',
      message: 'Resume passes all structural, quantification, and ATS parser-safety checks.',
    });
  }

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        quantifiedBulletRatio * 30 +
          actionVerbCoverage * 25 +
          sectionCompleteness * 25 +
          (formattingSafetyScore / 100) * 20
      )
    )
  );

  return {
    overallScore,
    quantifiedBulletRatio,
    actionVerbCoverage,
    sectionCompleteness,
    formattingSafetyScore,
    findings,
  };
}

function countWords(text: string): number {
  const cleaned = text.replace(/<[^>]+>/g, ' ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function estimatePages(
  doc: StudioResumeDocument,
  fontSizePt: number,
  lineHeight: number,
  marginMm: number,
  paperSize: PaperSize
): number {
  const plain = compilePlainAts(doc, ['summary', 'experience', 'projects', 'skills', 'education', 'certifications']);
  const wc = countWords(plain);
  const bullets = doc.experience.reduce((a, e) => a + e.bullets.length, 0);
  const paperHeight = paperSize === 'a4' ? 297 : 279.4;
  const printableH = Math.max(120, paperHeight - marginMm * 2);
  const density = (10.5 / fontSizePt) * (1.38 / lineHeight) * (printableH / 250);
  const wordsPerPage = Math.max(200, Math.round(470 * density));
  return Math.max(0.4, Number(((wc + bullets * 6) / wordsPerPage).toFixed(2)));
}

export function compileHtmlPrint(doc: StudioResumeDocument, cfg: StudioCompileConfig): string {
  const fontStack = FONT_STACKS[cfg.fontFamily];
  const pageSizeCss = cfg.paperSize === 'a4' ? 'A4' : 'letter';
  const contactParts = [doc.email, doc.phone, doc.location, doc.websiteUrl, doc.githubUrl, doc.linkedinUrl].filter(
    (v): v is string => Boolean(v && v.trim().length > 0)
  );

  const sectionHtml = (key: ResumeSectionKey): string => {
    switch (key) {
      case 'summary':
        return doc.summary
          ? `<section><h2>Summary</h2><p>${escapeHtml(doc.summary)}</p></section>`
          : '';
      case 'experience':
        return doc.experience.length > 0
          ? `<section><h2>Experience</h2>${doc.experience
              .map(
                (e) => `<article class="entry">
                  <div class="row"><strong>${escapeHtml(e.role)}</strong><span>${escapeHtml(e.startDate)} – ${escapeHtml(e.endDate)}</span></div>
                  <div class="sub">${escapeHtml(e.company)}${e.location ? ` · ${escapeHtml(e.location)}` : ''}</div>
                  <ul>${e.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
                </article>`
              )
              .join('')}</section>`
          : '';
      case 'projects':
        return doc.projects.length > 0
          ? `<section><h2>Selected Projects</h2>${doc.projects
              .map(
                (p) => `<article class="entry">
                  <div class="row"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.stack.join(' · '))}</span></div>
                  <p>${escapeHtml(p.summary)}</p>
                  ${p.highlights.length > 0 ? `<ul>${p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
                </article>`
              )
              .join('')}</section>`
          : '';
      case 'skills':
        return doc.skills.length > 0
          ? `<section><h2>Technical Skills</h2><p class="skills">${doc.skills.map(escapeHtml).join(' · ')}</p></section>`
          : '';
      case 'education':
        return doc.education.length > 0
          ? `<section><h2>Education</h2>${doc.education
              .map(
                (ed) => `<div class="row"><strong>${escapeHtml(ed.institution)}</strong><span>${escapeHtml(ed.graduationDate)}</span></div>
                  <div class="sub">${escapeHtml(ed.degree)}${ed.fieldOfStudy ? ` in ${escapeHtml(ed.fieldOfStudy)}` : ''}${ed.gpaLabel ? ` · ${escapeHtml(ed.gpaLabel)}` : ''}</div>`
              )
              .join('')}</section>`
          : '';
      case 'certifications':
        return doc.certifications && doc.certifications.length > 0
          ? `<section><h2>Certifications</h2><ul>${doc.certifications
              .map((c) => `<li>${escapeHtml(c.name)} — ${escapeHtml(c.issuer)} (${escapeHtml(c.issuedAt)})</li>`)
              .join('')}</ul></section>`
          : '';
    }
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.fullName)} — Resume</title>
  <style>
    @page { size: ${pageSizeCss}; margin: ${cfg.marginMm}mm; }
    body { font-family: ${fontStack}; font-size: ${cfg.fontSizePt}pt; line-height: ${cfg.lineHeight}; color: #0f172a; margin: 0; padding: ${cfg.marginMm}mm; }
    header { border-bottom: 2px solid ${cfg.accentHex}; padding-bottom: 8px; margin-bottom: 12px; }
    h1 { margin: 0; font-size: 19pt; color: ${cfg.accentHex}; }
    .headline { font-weight: 600; color: #334155; margin-top: 2px; }
    .contact { font-size: 9pt; color: #475569; margin-top: 4px; }
    h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: 0.06em; color: ${cfg.accentHex}; border-bottom: 1px solid #cbd5e1; padding-bottom: 2px; margin: 12px 0 6px; }
    .entry { margin-bottom: 8px; }
    .row { display: flex; justify-content: space-between; align-items: baseline; }
    .sub { font-size: 9.5pt; color: #475569; margin-bottom: 3px; }
    ul { margin: 3px 0 0 16px; padding: 0; }
    li { margin-bottom: 2px; }
    p { margin: 4px 0; }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(doc.fullName)}</h1>
    ${doc.headline ? `<div class="headline">${escapeHtml(doc.headline)}</div>` : ''}
    <div class="contact">${contactParts.map(escapeHtml).join(' | ')}</div>
  </header>
  ${cfg.sectionOrder.map(sectionHtml).join('\n  ')}
</body>
</html>`;
}

export function compileMarkdown(doc: StudioResumeDocument, order: readonly ResumeSectionKey[]): string {
  const lines: string[] = [
    `# ${doc.fullName}`,
    doc.headline ? `**${doc.headline}**` : '',
    [doc.email, doc.phone, doc.location, doc.websiteUrl].filter(Boolean).join(' | '),
    '',
  ];
  for (const sec of order) {
    if (sec === 'summary' && doc.summary) {
      lines.push('## Summary', doc.summary, '');
    } else if (sec === 'experience' && doc.experience.length > 0) {
      lines.push('## Experience');
      for (const e of doc.experience) {
        lines.push(`### ${e.role} — ${e.company} (${e.startDate} – ${e.endDate})`);
        for (const b of e.bullets) lines.push(`- ${b}`);
        lines.push('');
      }
    } else if (sec === 'projects' && doc.projects.length > 0) {
      lines.push('## Projects');
      for (const p of doc.projects) {
        lines.push(`### ${p.name} (${p.stack.join(', ')})`, p.summary);
        for (const h of p.highlights) lines.push(`- ${h}`);
        lines.push('');
      }
    } else if (sec === 'skills' && doc.skills.length > 0) {
      lines.push('## Skills', doc.skills.join(', '), '');
    } else if (sec === 'education' && doc.education.length > 0) {
      lines.push('## Education');
      for (const ed of doc.education) {
        lines.push(`- **${ed.institution}** — ${ed.degree} (${ed.graduationDate})`);
      }
      lines.push('');
    }
  }
  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
}

export function compileLatex(doc: StudioResumeDocument, order: readonly ResumeSectionKey[]): string {
  const header = `\\documentclass[10.5pt,letterpaper]{article}
\\usepackage[margin=0.6in]{geometry}
\\usepackage{enumitem}
\\setlist[itemize]{noitemsep, topsep=2pt}
\\begin{document}
\\begin{center}
  {\\LARGE \\textbf{${escapeLatex(doc.fullName)}}} \\\\
  \\small ${escapeLatex([doc.email, doc.phone, doc.location].filter(Boolean).join(' | '))}
\\end{center}`;

  const sections: string[] = [header];
  for (const sec of order) {
    if (sec === 'summary' && doc.summary) {
      sections.push(`\\section*{Summary}\n${escapeLatex(doc.summary)}`);
    } else if (sec === 'experience' && doc.experience.length > 0) {
      const items = doc.experience
        .map(
          (e) =>
            `\\textbf{${escapeLatex(e.role)}} --- ${escapeLatex(e.company)} \\hfill ${escapeLatex(e.startDate)} -- ${escapeLatex(e.endDate)}\n\\begin{itemize}\n${e.bullets
              .map((b) => `  \\item ${escapeLatex(b)}`)
              .join('\n')}\n\\end{itemize}`
        )
        .join('\n\n');
      sections.push(`\\section*{Experience}\n${items}`);
    } else if (sec === 'skills' && doc.skills.length > 0) {
      sections.push(`\\section*{Skills}\n${escapeLatex(doc.skills.join(', '))}`);
    } else if (sec === 'education' && doc.education.length > 0) {
      const eds = doc.education
        .map((ed) => `\\textbf{${escapeLatex(ed.institution)}} --- ${escapeLatex(ed.degree)} \\hfill ${escapeLatex(ed.graduationDate)}`)
        .join(' \\\\\n');
      sections.push(`\\section*{Education}\n${eds}`);
    }
  }
  sections.push('\\end{document}');
  return sections.join('\n\n');
}

export function compileJsonResume(doc: StudioResumeDocument): string {
  return JSON.stringify(
    {
      $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
      basics: {
        name: doc.fullName,
        label: doc.headline,
        email: doc.email,
        phone: doc.phone ?? '',
        url: doc.websiteUrl ?? '',
        summary: doc.summary,
        location: { city: doc.location ?? '' },
      },
      work: doc.experience.map((e) => ({
        name: e.company,
        position: e.role,
        startDate: e.startDate,
        endDate: e.endDate,
        highlights: e.bullets,
      })),
      projects: doc.projects.map((p) => ({
        name: p.name,
        description: p.summary,
        keywords: p.stack,
        highlights: p.highlights,
      })),
      education: doc.education.map((ed) => ({
        institution: ed.institution,
        studyType: ed.degree,
        area: ed.fieldOfStudy ?? '',
        endDate: ed.graduationDate,
        score: ed.gpaLabel ?? '',
      })),
      skills: [{ name: 'Core Stack', keywords: doc.skills }],
    },
    null,
    2
  );
}

export function compilePlainAts(doc: StudioResumeDocument, order: readonly ResumeSectionKey[]): string {
  const out: string[] = [
    doc.fullName.toUpperCase(),
    doc.headline,
    [doc.email, doc.phone, doc.location, doc.websiteUrl].filter(Boolean).join(' | '),
    '',
  ];
  for (const sec of order) {
    if (sec === 'summary' && doc.summary) {
      out.push('SUMMARY', doc.summary, '');
    } else if (sec === 'experience' && doc.experience.length > 0) {
      out.push('EXPERIENCE');
      for (const e of doc.experience) {
        out.push(`${e.role} | ${e.company} | ${e.startDate} - ${e.endDate}`);
        for (const b of e.bullets) out.push(`* ${b}`);
        out.push('');
      }
    } else if (sec === 'projects' && doc.projects.length > 0) {
      out.push('PROJECTS');
      for (const p of doc.projects) {
        out.push(`${p.name} (${p.stack.join(', ')}) - ${p.summary}`);
      }
      out.push('');
    } else if (sec === 'skills' && doc.skills.length > 0) {
      out.push('SKILLS', doc.skills.join(', '), '');
    } else if (sec === 'education' && doc.education.length > 0) {
      out.push('EDUCATION');
      for (const ed of doc.education) {
        out.push(`${ed.institution} | ${ed.degree} | ${ed.graduationDate}`);
      }
      out.push('');
    }
  }
  return out.join('\n');
}

export function compileResumeBundle(rawDoc: StudioResumeDocument, cfg: StudioCompileConfig): CompiledExportBundle {
  const doc = applyRedactions(rawDoc, cfg.redactedFields);
  const slug = doc.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'resume';

  let contentText = '';
  let filename = `${slug}.txt`;
  let mimeType = 'text/plain; charset=utf-8';

  switch (cfg.exportFormat) {
    case 'html_print':
      contentText = compileHtmlPrint(doc, cfg);
      filename = `${slug}-${cfg.themeKey}.html`;
      mimeType = 'text/html; charset=utf-8';
      break;
    case 'markdown':
      contentText = compileMarkdown(doc, cfg.sectionOrder);
      filename = `${slug}.md`;
      mimeType = 'text/markdown; charset=utf-8';
      break;
    case 'latex':
      contentText = compileLatex(doc, cfg.sectionOrder);
      filename = `${slug}.tex`;
      mimeType = 'application/x-tex; charset=utf-8';
      break;
    case 'json_resume':
      contentText = compileJsonResume(doc);
      filename = `${slug}.resume.json`;
      mimeType = 'application/json; charset=utf-8';
      break;
    case 'plain_ats':
      contentText = compilePlainAts(doc, cfg.sectionOrder);
      filename = `${slug}-ats.txt`;
      mimeType = 'text/plain; charset=utf-8';
      break;
  }

  const plainForStats = compilePlainAts(doc, cfg.sectionOrder);
  const wordCount = countWords(plainForStats);
  const estimatedPages = estimatePages(doc, cfg.fontSizePt, cfg.lineHeight, cfg.marginMm, cfg.paperSize);
  const atsAudit = evaluateAtsCompliance(doc, cfg.themeKey);

  return {
    filename,
    mimeType,
    contentText,
    wordCount,
    estimatedPages,
    atsAudit,
  };
}

export function sha256Checksum(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export interface ExportTextDiffSummary {
  addedLines: number;
  removedLines: number;
  unchangedLines: number;
  previewChanges: Array<{ op: 'add' | 'remove'; line: string }>;
}

export function diffCompiledExports(previousText: string, currentText: string): ExportTextDiffSummary {
  const prevLines = previousText.split(/\r?\n/);
  const currLines = currentText.split(/\r?\n/);
  const prevSet = new Set(prevLines);
  const currSet = new Set(currLines);

  const previewChanges: Array<{ op: 'add' | 'remove'; line: string }> = [];
  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;

  for (const line of prevLines) {
    if (!currSet.has(line)) {
      removedLines += 1;
      if (previewChanges.length < 40) previewChanges.push({ op: 'remove', line });
    } else {
      unchangedLines += 1;
    }
  }
  for (const line of currLines) {
    if (!prevSet.has(line)) {
      addedLines += 1;
      if (previewChanges.length < 40) previewChanges.push({ op: 'add', line });
    }
  }

  return {
    addedLines,
    removedLines,
    unchangedLines,
    previewChanges,
  };
}

export function compileSideBySideHtmlPreview(doc: StudioResumeDocument, cfg: StudioCompileConfig): string {
  const fontStack = FONT_STACKS[cfg.fontFamily];
  const skillsHtml = doc.skills.map((s) => `<span class="pill">${escapeHtml(s)}</span>`).join('');
  const expHtml = doc.experience
    .map(
      (e) => `<div class="exp">
        <div class="row"><strong>${escapeHtml(e.role)}</strong><span>${escapeHtml(e.startDate)}–${escapeHtml(e.endDate)}</span></div>
        <div class="co">${escapeHtml(e.company)}</div>
        <ul>${e.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(doc.fullName)} — Visual Sheet</title>
<style>
  body { font-family: ${fontStack}; font-size: ${cfg.fontSizePt}pt; line-height: ${cfg.lineHeight}; margin: 0; padding: ${cfg.marginMm}mm; color: #0f172a; }
  .grid { display: grid; grid-template-columns: 210px 1fr; gap: 18px; }
  aside { border-right: 2px solid ${cfg.accentHex}; padding-right: 14px; }
  h1 { margin: 0; font-size: 17pt; color: ${cfg.accentHex}; }
  h2 { font-size: 10pt; text-transform: uppercase; letter-spacing: 0.06em; color: ${cfg.accentHex}; margin: 12px 0 6px; }
  .pill { display: inline-block; padding: 2px 6px; margin: 2px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 8.5pt; }
  .row { display: flex; justify-content: space-between; }
  .co { color: #475569; font-size: 9pt; margin-bottom: 3px; }
</style>
</head>
<body>
  <div class="grid">
    <aside>
      <h1>${escapeHtml(doc.fullName)}</h1>
      <p>${escapeHtml(doc.headline)}</p>
      <p>${escapeHtml(doc.email)}</p>
      <h2>Skills</h2>
      <div>${skillsHtml}</div>
    </aside>
    <main>
      <h2>Summary</h2>
      <p>${escapeHtml(doc.summary)}</p>
      <h2>Experience</h2>
      ${expHtml}
    </main>
  </div>
</body>
</html>`;
}
