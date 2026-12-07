import { z } from 'zod';

export const ResumeTemplateSchema = z.enum([
  'ats_classic',
  'modern_tech',
  'executive_clean',
  'academic_cv',
]);
export type ResumeTemplate = z.infer<typeof ResumeTemplateSchema>;

export const ResumeDocumentSchema = z.object({
  basics: z.object({
    fullName: z.string().min(1),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    location: z.string().optional(),
    headline: z.string().default(''),
    summary: z.string().default(''),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  }),
  sectionOrder: z
    .array(z.enum(['summary', 'experience', 'projects', 'education', 'skills', 'certifications']))
    .default(['summary', 'experience', 'projects', 'education', 'skills', 'certifications']),
  experience: z
    .array(
      z.object({
        company: z.string(),
        title: z.string(),
        location: z.string().optional(),
        startDate: z.string(),
        endDate: z.string().optional(),
        bullets: z.array(z.string()).default([]),
      })
    )
    .default([]),
  education: z
    .array(
      z.object({
        institution: z.string(),
        degree: z.string(),
        fieldOfStudy: z.string(),
        startDate: z.string(),
        endDate: z.string().optional(),
        gpa: z.string().optional(),
      })
    )
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string(),
        tagline: z.string().optional(),
        url: z.string().optional(),
        bullets: z.array(z.string()).default([]),
        techStack: z.array(z.string()).default([]),
      })
    )
    .default([]),
  skills: z
    .array(
      z.object({
        category: z.string(),
        items: z.array(z.string()),
      })
    )
    .default([]),
  certifications: z
    .array(
      z.object({
        name: z.string(),
        issuer: z.string(),
        issuedAt: z.string(),
      })
    )
    .default([]),
});
export type ResumeDocument = z.infer<typeof ResumeDocumentSchema>;

export const CreateResumeInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  targetRole: z.string().trim().max(120).optional(),
  templateKey: ResumeTemplateSchema.default('ats_classic'),
  isPrimary: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1)).default([]),
  content: ResumeDocumentSchema,
  label: z.string().max(80).default('v1'),
});
export type CreateResumeInput = z.infer<typeof CreateResumeInputSchema>;

export const AddResumeVersionInputSchema = z.object({
  label: z.string().trim().min(1).max(80),
  changeSummary: z.string().max(500).optional(),
  content: ResumeDocumentSchema,
});

export const CoverLetterInputSchema = z.object({
  resumeId: z.string().optional(),
  applicationId: z.string().optional(),
  title: z.string().trim().min(2).max(160),
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(2).max(160),
  tone: z.enum(['professional', 'enthusiastic', 'concise', 'technical']).default('professional'),
  bodyMarkdown: z.string().min(10).max(20000),
});

export interface ResumeRecord {
  id: string;
  userId: string;
  title: string;
  targetRole: string | null;
  templateKey: ResumeTemplate;
  isPrimary: boolean;
  activeVersion: number;
  atsScore: number | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ResumeVersionRecord {
  id: string;
  resumeId: string;
  versionNumber: number;
  label: string;
  content: ResumeDocument;
  plainText: string;
  changeSummary: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface CoverLetterRecord {
  id: string;
  userId: string;
  resumeId: string | null;
  applicationId: string | null;
  title: string;
  companyName: string;
  roleTitle: string;
  tone: 'professional' | 'enthusiastic' | 'concise' | 'technical';
  bodyMarkdown: string;
  createdAt: string;
  updatedAt: string;
}

export function flattenResumeToPlainText(doc: ResumeDocument): string {
  const lines: string[] = [
    doc.basics.fullName,
    doc.basics.headline,
    doc.basics.summary,
  ];
  for (const exp of doc.experience) {
    lines.push(`${exp.title} at ${exp.company}`, ...exp.bullets);
  }
  for (const proj of doc.projects) {
    lines.push(proj.name, proj.tagline ?? '', ...proj.bullets, ...proj.techStack);
  }
  for (const edu of doc.education) {
    lines.push(`${edu.degree} ${edu.fieldOfStudy} ${edu.institution}`);
  }
  for (const grp of doc.skills) {
    lines.push(`${grp.category}: ${grp.items.join(', ')}`);
  }
  for (const cert of doc.certifications) {
    lines.push(`${cert.name} (${cert.issuer})`);
  }
  return lines.filter(Boolean).join('\n');
}
