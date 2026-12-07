import type {
  ExportedResumeArtifact,
  PortfolioSiteTheme,
  ResumeDocumentModel,
  ResumePrintTheme,
} from './exporter.types.js';
import { generateStaticPortfolioHtml } from './portfolio-site-builder.js';
import { renderResumeHtmlDocument } from './resume-themes.js';

export class DocumentExporterService {
  exportResume(
    doc: ResumeDocumentModel,
    theme: ResumePrintTheme = 'modern_tech',
  ): ExportedResumeArtifact {
    const html = renderResumeHtmlDocument(doc, theme);
    const plainText = this.renderPlainTextAts(doc);
    const jsonResume = this.toJsonResumeSchema(doc);
    const wordCount = plainText.split(/\s+/).filter(Boolean).length;

    return {
      theme,
      html,
      plainText,
      jsonResume,
      wordCount,
    };
  }

  exportPortfolioSite(
    doc: ResumeDocumentModel,
    theme: PortfolioSiteTheme = 'dark_slate',
  ): { theme: PortfolioSiteTheme; html: string } {
    return {
      theme,
      html: generateStaticPortfolioHtml(doc, theme),
    };
  }

  renderPlainTextAts(doc: ResumeDocumentModel): string {
    const lines: string[] = [
      doc.fullName.toUpperCase(),
      doc.headline,
      [doc.email, doc.phone, doc.location, doc.linkedinUrl, doc.githubUrl]
        .filter(Boolean)
        .join(' | '),
      '',
    ];

    if (doc.summary) {
      lines.push('SUMMARY', doc.summary, '');
    }

    if (doc.skills.length) {
      lines.push('SKILLS', doc.skills.join(', '), '');
    }

    if (doc.experience.length) {
      lines.push('EXPERIENCE');
      for (const exp of doc.experience) {
        lines.push(`${exp.role} - ${exp.company} (${exp.startDate} to ${exp.endDate})`);
        for (const bullet of exp.bullets) {
          lines.push(`* ${bullet}`);
        }
        lines.push('');
      }
    }

    if (doc.projects.length) {
      lines.push('PROJECTS');
      for (const p of doc.projects) {
        lines.push(`${p.name} [${p.stack.join(', ')}] - ${p.summary}`);
      }
      lines.push('');
    }

    if (doc.education.length) {
      lines.push('EDUCATION');
      for (const ed of doc.education) {
        lines.push(
          `${ed.institution} - ${ed.degree}${ed.fieldOfStudy ? ` (${ed.fieldOfStudy})` : ''} | ${ed.graduationDate}`,
        );
      }
    }

    return lines.join('\n').trim();
  }

  toJsonResumeSchema(doc: ResumeDocumentModel): Record<string, unknown> {
    return {
      $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
      basics: {
        name: doc.fullName,
        label: doc.headline,
        email: doc.email,
        phone: doc.phone,
        url: doc.websiteUrl,
        summary: doc.summary,
        location: doc.location ? { city: doc.location } : undefined,
        profiles: [
          doc.linkedinUrl ? { network: 'LinkedIn', url: doc.linkedinUrl } : null,
          doc.githubUrl ? { network: 'GitHub', url: doc.githubUrl } : null,
        ].filter(Boolean),
      },
      work: doc.experience.map((e) => ({
        name: e.company,
        position: e.role,
        startDate: e.startDate,
        endDate: e.endDate,
        highlights: e.bullets,
      })),
      education: doc.education.map((ed) => ({
        institution: ed.institution,
        studyType: ed.degree,
        area: ed.fieldOfStudy,
        endDate: ed.graduationDate,
        score: ed.gpaLabel,
      })),
      projects: doc.projects.map((p) => ({
        name: p.name,
        description: p.summary,
        highlights: p.highlights,
        keywords: p.stack,
        url: p.url,
      })),
      skills: [{ name: 'Core Stack', keywords: doc.skills }],
    };
  }
}
