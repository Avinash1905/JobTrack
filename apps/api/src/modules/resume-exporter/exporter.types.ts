export type ResumePrintTheme = 'ats_classic' | 'modern_tech' | 'executive_clean' | 'academic_cv';
export type PortfolioSiteTheme = 'dark_slate' | 'light_editorial' | 'emerald_grid' | 'warm_studio';

export interface ResumeExperienceEntry {
  company: string;
  role: string;
  location?: string;
  startDate: string;
  endDate: string;
  bullets: string[];
  technologies?: string[];
}

export interface ResumeEducationEntry {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  graduationDate: string;
  gpaLabel?: string;
  highlights?: string[];
}

export interface ResumeProjectEntry {
  name: string;
  url?: string;
  summary: string;
  highlights: string[];
  stack: string[];
}

export interface ResumeDocumentModel {
  fullName: string;
  headline: string;
  email: string;
  phone?: string;
  location?: string;
  websiteUrl?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  summary: string;
  skills: string[];
  experience: ResumeExperienceEntry[];
  education: ResumeEducationEntry[];
  projects: ResumeProjectEntry[];
  certifications?: string[];
  awards?: string[];
}

export interface ExportedResumeArtifact {
  theme: ResumePrintTheme;
  html: string;
  plainText: string;
  jsonResume: Record<string, unknown>;
  wordCount: number;
}
