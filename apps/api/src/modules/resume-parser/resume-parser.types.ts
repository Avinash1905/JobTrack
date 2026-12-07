import { z } from 'zod';

export const ResumeSourceFormatSchema = z.enum([
  'plain_text',
  'markdown',
  'pdf_text',
  'docx_text',
  'json',
]);
export type ResumeSourceFormat = z.infer<typeof ResumeSourceFormatSchema>;

export const CanonicalSectionTypeSchema = z.enum([
  'header',
  'summary',
  'experience',
  'education',
  'projects',
  'skills',
  'certifications',
  'publications',
  'awards',
  'other',
]);
export type CanonicalSectionType = z.infer<typeof CanonicalSectionTypeSchema>;

export const ParsedEntityTypeSchema = z.enum([
  'skill',
  'company',
  'role_title',
  'degree',
  'institution',
  'certification',
  'date_range',
  'metric',
  'url',
]);
export type ParsedEntityType = z.infer<typeof ParsedEntityTypeSchema>;

export const VerbStrengthSchema = z.enum(['strong', 'moderate', 'weak', 'none']);
export type VerbStrength = z.infer<typeof VerbStrengthSchema>;

export const DiagnosticSeveritySchema = z.enum(['info', 'warning', 'critical']);
export type DiagnosticSeverity = z.infer<typeof DiagnosticSeveritySchema>;

export const DiagnosticCategorySchema = z.enum([
  'contact',
  'structure',
  'quantification',
  'length',
  'keywords',
  'formatting',
]);
export type DiagnosticCategory = z.infer<typeof DiagnosticCategorySchema>;

export const ParseResumeBodySchema = z.object({
  resumeId: z.string().trim().max(80).nullable().optional(),
  sourceFilename: z.string().trim().min(1).max(160).default('resume.txt'),
  sourceFormat: ResumeSourceFormatSchema.default('plain_text'),
  rawText: z.string().trim().min(30).max(120_000),
});
export type ParseResumeBody = z.infer<typeof ParseResumeBodySchema>;

export const CompareJdBodySchema = z.object({
  targetJobTitle: z.string().trim().min(2).max(140),
  jobDescriptionText: z.string().trim().min(40).max(60_000),
});
export type CompareJdBody = z.infer<typeof CompareJdBodySchema>;

export const VerifyEntityBodySchema = z.object({
  entityId: z.string().trim().min(4).max(80),
  isVerified: z.boolean(),
  normalizedValue: z.string().trim().min(1).max(160).optional(),
});
export type VerifyEntityBody = z.infer<typeof VerifyEntityBodySchema>;

export const IdParamSchema = z.object({
  id: z.string().trim().min(4).max(80),
});

export const ListParseJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export interface ResumeParseJobRow {
  id: string;
  user_id: string;
  resume_id: string | null;
  source_filename: string;
  source_format: ResumeSourceFormat;
  raw_text_hash: string;
  raw_text: string;
  candidate_name_guess: string;
  email_extracted: string | null;
  phone_extracted: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  estimated_yoe: number;
  overall_ats_score: number;
  quantification_ratio: number;
  word_count: number;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  parser_version: string;
  created_at: string;
  updated_at: string;
}

export interface ParsedSectionRow {
  id: string;
  parse_job_id: string;
  canonical_type: CanonicalSectionType;
  raw_heading: string;
  start_line: number;
  end_line: number;
  content_text: string;
  line_count: number;
  confidence: number;
  sort_order: number;
}

export interface ParsedEntityRow {
  id: string;
  parse_job_id: string;
  entity_type: ParsedEntityType;
  raw_value: string;
  normalized_value: string;
  category: string;
  confidence: number;
  section_type: string;
  is_verified: number;
}

export interface ParsedBulletRow {
  id: string;
  parse_job_id: string;
  section_type: string;
  bullet_index: number;
  bullet_text: string;
  lead_verb: string | null;
  verb_strength: VerbStrength;
  has_metric: number;
  extracted_metrics_json: string;
  impact_score: number;
  rewrite_hint: string;
}

export interface AtsDiagnosticRow {
  id: string;
  parse_job_id: string;
  rule_code: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  message: string;
  remediation: string;
}

export interface JdKeywordDiffRow {
  id: string;
  parse_job_id: string;
  user_id: string;
  target_job_title: string;
  jd_text_hash: string;
  coverage_pct: number;
  matched_keywords_json: string;
  missing_keywords_json: string;
  recommended_insertions_json: string;
  created_at: string;
}

export interface ParsedSectionOutput {
  canonicalType: CanonicalSectionType;
  rawHeading: string;
  startLine: number;
  endLine: number;
  contentText: string;
  lineCount: number;
  confidence: number;
}

export interface ParsedEntityOutput {
  entityType: ParsedEntityType;
  rawValue: string;
  normalizedValue: string;
  category: string;
  confidence: number;
  sectionType: CanonicalSectionType;
}

export interface ParsedBulletOutput {
  sectionType: CanonicalSectionType;
  bulletIndex: number;
  bulletText: string;
  leadVerb: string | null;
  verbStrength: VerbStrength;
  hasMetric: boolean;
  extractedMetrics: string[];
  impactScore: number;
  rewriteHint: string;
}

export interface AtsDiagnosticOutput {
  ruleCode: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  message: string;
  remediation: string;
}

export interface ResumeParseOutput {
  candidateNameGuess: string;
  email: string | null;
  phone: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  estimatedYoe: number;
  overallAtsScore: number;
  quantificationRatio: number;
  wordCount: number;
  sections: ParsedSectionOutput[];
  entities: ParsedEntityOutput[];
  bullets: ParsedBulletOutput[];
  diagnostics: AtsDiagnosticOutput[];
}
