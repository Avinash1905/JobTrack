import type { ResumeDocument, ResumeTemplate } from './resume.types.js';

export function renderResumeMarkdown(doc: ResumeDocument): string {
  const lines: string[] = [];
  lines.push(`# ${doc.basics.fullName}`);
  if (doc.basics.headline) lines.push(`**${doc.basics.headline}**`);

  const contact = [doc.basics.email, doc.basics.phone, doc.basics.location]
    .filter(Boolean)
    .join(' | ');
  if (contact) lines.push(contact);
  if (doc.basics.links.length > 0) {
    lines.push(doc.basics.links.map((l) => `[${l.label}](${l.url})`).join(' | '));
  }
  lines.push('');

  for (const section of doc.sectionOrder) {
    switch (section) {
      case 'summary':
        if (doc.basics.summary) {
          lines.push('## Summary', doc.basics.summary, '');
        }
        break;
      case 'experience':
        if (doc.experience.length > 0) {
          lines.push('## Experience');
          for (const exp of doc.experience) {
            lines.push(`### ${exp.title} — ${exp.company} (${exp.startDate} – ${exp.endDate ?? 'Present'})`);
            for (const b of exp.bullets) lines.push(`- ${b}`);
            lines.push('');
          }
        }
        break;
      case 'projects':
        if (doc.projects.length > 0) {
          lines.push('## Projects');
          for (const p of doc.projects) {
            lines.push(`### ${p.name}${p.tagline ? ` — ${p.tagline}` : ''}`);
            for (const b of p.bullets) lines.push(`- ${b}`);
            if (p.techStack.length > 0) lines.push(`Tech: ${p.techStack.join(', ')}`);
            lines.push('');
          }
        }
        break;
      case 'education':
        if (doc.education.length > 0) {
          lines.push('## Education');
          for (const edu of doc.education) {
            lines.push(
              `- **${edu.degree} in ${edu.fieldOfStudy}**, ${edu.institution} (${edu.startDate} – ${edu.endDate ?? 'Present'})${edu.gpa ? ` | GPA: ${edu.gpa}` : ''}`
            );
          }
          lines.push('');
        }
        break;
      case 'skills':
        if (doc.skills.length > 0) {
          lines.push('## Skills');
          for (const grp of doc.skills) {
            lines.push(`- **${grp.category}**: ${grp.items.join(', ')}`);
          }
          lines.push('');
        }
        break;
      case 'certifications':
        if (doc.certifications.length > 0) {
          lines.push('## Certifications');
          for (const cert of doc.certifications) {
            lines.push(`- ${cert.name} — ${cert.issuer} (${cert.issuedAt})`);
          }
          lines.push('');
        }
        break;
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function renderJsonResumeStandard(doc: ResumeDocument): Record<string, unknown> {
  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics: {
      name: doc.basics.fullName,
      label: doc.basics.headline,
      email: doc.basics.email,
      phone: doc.basics.phone,
      summary: doc.basics.summary,
      location: doc.basics.location ? { city: doc.basics.location } : undefined,
      profiles: doc.basics.links.map((l) => ({ network: l.label, url: l.url })),
    },
    work: doc.experience.map((e) => ({
      name: e.company,
      position: e.title,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      highlights: e.bullets,
    })),
    education: doc.education.map((e) => ({
      institution: e.institution,
      studyType: e.degree,
      area: e.fieldOfStudy,
      startDate: e.startDate,
      endDate: e.endDate,
      score: e.gpa,
    })),
    projects: doc.projects.map((p) => ({
      name: p.name,
      description: p.tagline,
      url: p.url,
      highlights: p.bullets,
      keywords: p.techStack,
    })),
    skills: doc.skills.map((s) => ({
      name: s.category,
      keywords: s.items,
    })),
    certificates: doc.certifications.map((c) => ({
      name: c.name,
      issuer: c.issuer,
      date: c.issuedAt,
    })),
  };
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 88): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function renderResumePdfBuffer(
  doc: ResumeDocument,
  template: ResumeTemplate = 'ats_classic'
): Buffer {
  const md = renderResumeMarkdown(doc).replace(/[#*`]/g, '');
  const rawLines = md.split('\n');
  const wrapped: string[] = [];
  for (const l of rawLines) {
    wrapped.push(...wrapLine(l, 88));
  }

  const pageLines = wrapped.slice(0, 52);
  const contentOps: string[] = ['BT', '/F1 10 Tf', '50 760 Td', '14 TL'];
  contentOps.push(`(${escapePdfText(`[${template.toUpperCase()}]`)}) Tj T*`);
  for (const line of pageLines) {
    contentOps.push(`(${escapePdfText(line)}) Tj T*`);
  }
  contentOps.push('ET');
  const streamData = contentOps.join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamData, 'utf8')} >> stream\n${streamData}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}
