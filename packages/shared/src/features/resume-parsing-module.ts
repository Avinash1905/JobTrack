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

export interface SkillLexiconEntry {
  canonical: string;
  category: 'language' | 'framework' | 'database' | 'cloud' | 'architecture' | 'tooling' | 'ml_ai';
  aliases: readonly string[];
}

export const RESUME_SKILL_LEXICON: readonly SkillLexiconEntry[] = [
  { canonical: 'TypeScript', category: 'language', aliases: ['typescript', 'ts'] },
  { canonical: 'JavaScript', category: 'language', aliases: ['javascript', 'js', 'es2022', 'ecmascript'] },
  { canonical: 'Python', category: 'language', aliases: ['python', 'python3', 'py'] },
  { canonical: 'Go', category: 'language', aliases: ['golang', 'go'] },
  { canonical: 'Rust', category: 'language', aliases: ['rust', 'rustlang'] },
  { canonical: 'Java', category: 'language', aliases: ['java', 'jdk', 'jvm'] },
  { canonical: 'C++', category: 'language', aliases: ['c++', 'cpp'] },
  { canonical: 'SQL', category: 'language', aliases: ['sql', 't-sql', 'pl/sql'] },
  { canonical: 'React', category: 'framework', aliases: ['react', 'reactjs', 'react.js', 'react 18', 'react 19'] },
  { canonical: 'Next.js', category: 'framework', aliases: ['next.js', 'nextjs'] },
  { canonical: 'Node.js', category: 'framework', aliases: ['node.js', 'nodejs', 'node'] },
  { canonical: 'Express', category: 'framework', aliases: ['express', 'expressjs', 'express.js'] },
  { canonical: 'FastAPI', category: 'framework', aliases: ['fastapi'] },
  { canonical: 'Django', category: 'framework', aliases: ['django'] },
  { canonical: 'Spring Boot', category: 'framework', aliases: ['spring boot', 'springboot'] },
  { canonical: 'PostgreSQL', category: 'database', aliases: ['postgresql', 'postgres', 'psql'] },
  { canonical: 'SQLite', category: 'database', aliases: ['sqlite', 'sqlite3', 'fts5'] },
  { canonical: 'MySQL', category: 'database', aliases: ['mysql'] },
  { canonical: 'Redis', category: 'database', aliases: ['redis'] },
  { canonical: 'MongoDB', category: 'database', aliases: ['mongodb', 'mongo'] },
  { canonical: 'DynamoDB', category: 'database', aliases: ['dynamodb'] },
  { canonical: 'Snowflake', category: 'database', aliases: ['snowflake'] },
  { canonical: 'ClickHouse', category: 'database', aliases: ['clickhouse'] },
  { canonical: 'AWS', category: 'cloud', aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda', 'ecs', 'eks'] },
  { canonical: 'GCP', category: 'cloud', aliases: ['gcp', 'google cloud', 'bigquery', 'cloud run'] },
  { canonical: 'Azure', category: 'cloud', aliases: ['azure', 'microsoft azure'] },
  { canonical: 'Docker', category: 'cloud', aliases: ['docker', 'containers', 'dockerfile'] },
  { canonical: 'Kubernetes', category: 'cloud', aliases: ['kubernetes', 'k8s', 'helm'] },
  { canonical: 'Terraform', category: 'tooling', aliases: ['terraform', 'iac', 'opentofu'] },
  { canonical: 'Kafka', category: 'architecture', aliases: ['kafka', 'apache kafka', 'event streaming'] },
  { canonical: 'GraphQL', category: 'architecture', aliases: ['graphql', 'apollo'] },
  { canonical: 'gRPC', category: 'architecture', aliases: ['grpc', 'protobuf'] },
  { canonical: 'Distributed Systems', category: 'architecture', aliases: ['distributed systems', 'microservices', 'consensus', 'raft'] },
  { canonical: 'CI/CD', category: 'tooling', aliases: ['ci/cd', 'github actions', 'jenkins', 'gitlab ci'] },
  { canonical: 'OpenTelemetry', category: 'tooling', aliases: ['opentelemetry', 'otel', 'prometheus', 'grafana'] },
  { canonical: 'Playwright', category: 'tooling', aliases: ['playwright', 'cypress', 'vitest', 'jest'] },
  { canonical: 'PyTorch', category: 'ml_ai', aliases: ['pytorch', 'torch'] },
  { canonical: 'LLM Evaluation', category: 'ml_ai', aliases: ['llm', 'rag', 'embeddings', 'prompt engineering', 'langchain'] },
];

export const STRONG_ACTION_VERBS: readonly string[] = [
  'architected',
  'engineered',
  'designed',
  'spearheaded',
  'launched',
  'scaled',
  'optimized',
  'reduced',
  'accelerated',
  'eliminated',
  'automated',
  'built',
  'migrated',
  'consolidated',
  'implemented',
  'delivered',
  'mentored',
  'established',
  'pioneered',
  'orchestrated',
  'streamlined',
  'refactored',
  'hardened',
];

export const WEAK_ACTION_VERBS: readonly string[] = [
  'helped',
  'assisted',
  'worked',
  'handled',
  'participated',
  'responsible',
  'tasked',
  'did',
  'tried',
  'supported',
];

export const SECTION_HEADING_SYNONYMS: Record<CanonicalSectionType, readonly string[]> = {
  header: ['contact', 'header'],
  summary: ['summary', 'profile', 'objective', 'about', 'executive summary', 'career summary'],
  experience: ['experience', 'work experience', 'employment', 'professional experience', 'career history', 'internships'],
  education: ['education', 'academic background', 'academics', 'degrees'],
  projects: ['projects', 'key projects', 'selected projects', 'open source'],
  skills: ['skills', 'technical skills', 'core competencies', 'tech stack', 'technologies'],
  certifications: ['certifications', 'licenses', 'certificates'],
  publications: ['publications', 'papers', 'talks'],
  awards: ['awards', 'honors', 'recognition'],
  other: ['additional', 'interests', 'volunteering'],
};

export const ParseResumeInputSchema = z.object({
  resumeId: z.string().trim().max(80).nullable().optional(),
  sourceFilename: z.string().trim().min(1).max(160).default('resume.txt'),
  sourceFormat: ResumeSourceFormatSchema.default('plain_text'),
  rawText: z.string().trim().min(30).max(120_000),
});
export type ParseResumeInput = z.infer<typeof ParseResumeInputSchema>;

export const CompareResumeJdInputSchema = z.object({
  targetJobTitle: z.string().trim().min(2).max(140),
  jobDescriptionText: z.string().trim().min(40).max(60_000),
});
export type CompareResumeJdInput = z.infer<typeof CompareResumeJdInputSchema>;

export function classifyActionVerbStrength(firstWord: string): VerbStrength {
  const clean = firstWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 'none';
  if (STRONG_ACTION_VERBS.includes(clean)) return 'strong';
  if (WEAK_ACTION_VERBS.includes(clean)) return 'weak';
  return 'moderate';
}

export function extractMetricsFromBullet(bullet: string): string[] {
  const matches = bullet.match(
    /(?:\$\d[\d,.]*[kmb]?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?x|\b\d[\d,.]*\s*(?:ms|sec|s|rps|qps|tps|users|customers|hrs|hours|days|repos|services|nodes)\b)/gi
  );
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

export function scoreBulletImpact(bulletText: string): {
  leadVerb: string | null;
  verbStrength: VerbStrength;
  metrics: string[];
  impactScore: number;
  rewriteHint: string;
} {
  const trimmed = bulletText.replace(/^[-*•\u2022]\s*/, '').trim();
  const firstToken = trimmed.split(/\s+/)[0] ?? '';
  const leadVerb = firstToken.replace(/[^a-zA-Z-]/g, '') || null;
  const verbStrength = classifyActionVerbStrength(firstToken);
  const metrics = extractMetricsFromBullet(trimmed);

  let score = 25;
  if (verbStrength === 'strong') score += 30;
  else if (verbStrength === 'moderate') score += 18;
  else if (verbStrength === 'weak') score += 5;

  if (metrics.length >= 2) score += 32;
  else if (metrics.length === 1) score += 24;

  if (trimmed.length >= 55 && trimmed.length <= 210) score += 13;
  else if (trimmed.length > 210) score += 6;

  let rewriteHint = 'Strong quantified impact bullet.';
  if (verbStrength === 'weak' || verbStrength === 'none') {
    rewriteHint = 'Replace passive opening with an ownership verb (e.g., Architected, Reduced, Engineered).';
  } else if (metrics.length === 0) {
    rewriteHint = 'Add measurable outcome metrics (%, $, ms latency, or throughput volume).';
  } else if (trimmed.length > 220) {
    rewriteHint = 'Tighten phrasing under 200 characters for faster recruiter scanning.';
  }

  return {
    leadVerb,
    verbStrength,
    metrics,
    impactScore: Math.min(100, score),
    rewriteHint,
  };
}
