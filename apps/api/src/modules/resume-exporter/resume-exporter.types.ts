export type ExportThemeKey =
  | 'ats_classic'
  | 'modern_tech'
  | 'executive_clean'
  | 'academic_cv'
  | 'minimal_mono'
  | 'product_editorial'
  | 'two_column_compact'
  | 'swiss_grid';

export type ResumeExportFormat = 'html_print' | 'markdown' | 'latex' | 'json_resume' | 'plain_ats';
export type PaperSize = 'letter' | 'a4';
export type ExportFontFamily =
  | 'inter'
  | 'georgia'
  | 'merriweather'
  | 'jetbrains_mono'
  | 'source_serif'
  | 'ibm_plex';
export type ResumeSectionKey =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'certifications';

export interface ExportProfileRow {
  id: string;
  user_id: string;
  resume_id: string | null;
  name: string;
  theme_key: ExportThemeKey;
  paper_size: PaperSize;
  font_family: ExportFontFamily;
  font_size_pt: number;
  line_height: number;
  margin_mm: number;
  accent_hex: string;
  section_order_json: string;
  redacted_fields_json: string;
  include_qr_portfolio: number;
  target_page_count: number;
  created_at: string;
  updated_at: string;
}

export interface ExportJobRow {
  id: string;
  user_id: string;
  profile_id: string | null;
  resume_id: string | null;
  export_format: ResumeExportFormat;
  status: 'queued' | 'compiling' | 'completed' | 'failed';
  estimated_pages: number;
  word_count: number;
  ats_score: number;
  byte_size: number;
  checksum_sha256: string;
  error_message: string | null;
  created_at: string;
}

export interface ExportArtifactRow {
  id: string;
  job_id: string;
  user_id: string;
  filename: string;
  mime_type: string;
  content_text: string;
  created_at: string;
}

export interface AtsAuditRow {
  id: string;
  user_id: string;
  job_id: string | null;
  resume_id: string | null;
  overall_score: number;
  quantified_bullet_ratio: number;
  action_verb_coverage: number;
  section_completeness: number;
  formatting_safety_score: number;
  findings_json: string;
  created_at: string;
}

export interface ShareLinkRow {
  id: string;
  user_id: string;
  artifact_id: string;
  share_token: string;
  label: string;
  hide_contact_pii: number;
  expires_at: string | null;
  view_count: number;
  revoked_at: string | null;
  created_at: string;
}

export interface StudioResumeDocument {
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
  experience: Array<{
    company: string;
    role: string;
    location?: string;
    startDate: string;
    endDate: string;
    bullets: string[];
  }>;
  projects: Array<{
    name: string;
    summary: string;
    stack: string[];
    highlights: string[];
  }>;
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy?: string;
    graduationDate: string;
    gpaLabel?: string;
  }>;
  certifications?: Array<{
    name: string;
    issuer: string;
    issuedAt: string;
  }>;
}

export interface StudioCompileConfig {
  exportFormat: ResumeExportFormat;
  themeKey: ExportThemeKey;
  paperSize: PaperSize;
  fontFamily: ExportFontFamily;
  fontSizePt: number;
  lineHeight: number;
  marginMm: number;
  accentHex: string;
  sectionOrder: ResumeSectionKey[];
  redactedFields: string[];
}

export interface AtsAuditReport {
  overallScore: number;
  quantifiedBulletRatio: number;
  actionVerbCoverage: number;
  sectionCompleteness: number;
  formattingSafetyScore: number;
  findings: Array<{ severity: 'info' | 'warning' | 'critical'; message: string }>;
}

export interface CompiledExportBundle {
  filename: string;
  mimeType: string;
  contentText: string;
  wordCount: number;
  estimatedPages: number;
  atsAudit: AtsAuditReport;
}
