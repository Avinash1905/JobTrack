import { NotFoundError } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import { JobRepository } from '../jobs/job.repository.js';
import type { JobRecord } from '../jobs/job.types.js';
import { ResumeRepository, ResumeVersionRepository } from '../resumes/resume.repository.js';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from',
  'has', 'have', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the',
  'to', 'was', 'were', 'will', 'with', 'you', 'your', 'we', 'our', 'this',
  'they', 'their', 'can', 'could', 'should', 'would', 'using', 'used', 'work',
]);

const SYNONYMS: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  py: 'python',
  postgres: 'postgresql',
  k8s: 'kubernetes',
  node: 'nodejs',
  'node.js': 'nodejs',
  'react.js': 'react',
  reactjs: 'react',
  golang: 'go',
  ml: 'machine_learning',
  ai: 'artificial_intelligence',
  'ci/cd': 'cicd',
};

const ACTION_VERBS = new Set([
  'architected', 'accelerated', 'automated', 'built', 'created', 'decreased',
  'delivered', 'designed', 'developed', 'drove', 'engineered', 'enhanced',
  'established', 'executed', 'implemented', 'improved', 'increased', 'launched',
  'led', 'migrated', 'optimized', 'orchestrated', 'reduced', 'refactored',
  'resolved', 'scaled', 'shipped', 'spearheaded', 'streamlined', 'tested',
]);

const KNOWN_SKILLS = new Set([
  'typescript', 'javascript', 'python', 'java', 'go', 'rust', 'sql',
  'postgresql', 'mysql', 'sqlite', 'redis', 'mongodb', 'react', 'nodejs',
  'express', 'fastapi', 'docker', 'kubernetes', 'terraform', 'aws', 'gcp',
  'graphql', 'cicd', 'git', 'linux', 'microservices', 'distributed_systems',
  'testing', 'vitest', 'pytest', 'machine_learning', 'system_design',
]);

export function tokenizeNormalized(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9][a-z0-9+#.-]*/g) ?? [];
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/^[.-]+|[.-]+$/g, '');
    if (!clean) continue;
    if (SYNONYMS[clean]) {
      out.push(SYNONYMS[clean]!);
      continue;
    }
    if (STOPWORDS.has(clean) || (clean.length === 1 && clean !== 'c' && clean !== 'r')) {
      continue;
    }
    out.push(clean);
  }
  return out;
}

export function extractSkills(text: string): string[] {
  const tokens = tokenizeNormalized(text);
  const found = new Set<string>();
  for (const tok of tokens) {
    const mapped = SYNONYMS[tok] ?? tok;
    if (KNOWN_SKILLS.has(mapped)) found.add(mapped);
  }
  const lower = text.toLowerCase();
  if (lower.includes('distributed systems')) found.add('distributed_systems');
  if (lower.includes('system design')) found.add('system_design');
  if (lower.includes('machine learning')) found.add('machine_learning');
  return [...found].sort();
}

export function computeTfidfCosine(textA: string, textB: string): number {
  const tokA = tokenizeNormalized(textA);
  const tokB = tokenizeNormalized(textB);
  if (tokA.length === 0 || tokB.length === 0) return 0;

  const setA = new Set(tokA);
  const setB = new Set(tokB);
  const vocab = new Set([...tokA, ...tokB]);

  const countA = new Map<string, number>();
  const countB = new Map<string, number>();
  for (const t of tokA) countA.set(t, (countA.get(t) ?? 0) + 1);
  for (const t of tokB) countB.set(t, (countB.get(t) ?? 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const term of vocab) {
    const df = (setA.has(term) ? 1 : 0) + (setB.has(term) ? 1 : 0);
    const idf = Math.log(3 / (df + 1)) + 1;
    const wA = countA.has(term) ? (1 + Math.log(countA.get(term)!)) * idf : 0;
    const wB = countB.has(term) ? (1 + Math.log(countB.get(term)!)) * idf : 0;
    dot += wA * wB;
    normA += wA * wA;
    normB += wB * wB;
  }

  if (normA === 0 || normB === 0) return 0;
  return Number((dot / (Math.sqrt(normA) * Math.sqrt(normB))).toFixed(4));
}

export interface AtsAnalysisReport {
  atsScore: number;
  wordCount: number;
  skillsDetected: string[];
  sectionsDetected: string[];
  bulletsTotal: number;
  bulletsWithActionVerbs: number;
  bulletsWithMetrics: number;
  recommendations: string[];
}

export interface JobMatchReport {
  overallMatchScore: number;
  semanticSimilarity: number;
  skillCoverage: number;
  matchedSkills: string[];
  missingSkills: string[];
  missingKeywords: string[];
}

export class MatchingEngineService {
  private readonly jobs: JobRepository;
  private readonly resumes: ResumeRepository;
  private readonly versions: ResumeVersionRepository;
  private readonly pythonUrl?: string;

  constructor(deps: { db: DatabaseConnection; pythonMatchingUrl?: string }) {
    this.jobs = new JobRepository(deps.db);
    this.resumes = new ResumeRepository(deps.db);
    this.versions = new ResumeVersionRepository(deps.db);
    this.pythonUrl = deps.pythonMatchingUrl;
  }

  async analyzeResume(resumeText: string): Promise<AtsAnalysisReport> {
    if (this.pythonUrl) {
      try {
        const res = await fetch(`${this.pythonUrl}/analyze-resume`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ resumeText }),
        });
        if (res.ok) {
          const data = (await res.json()) as Record<string, unknown>;
          const bulletInfo = (data.bullet_analysis ?? {}) as Record<string, unknown>;
          return {
            atsScore: Number(data.ats_score ?? 0),
            wordCount: Number(data.word_count ?? 0),
            skillsDetected: (data.skills_detected as string[]) ?? [],
            sectionsDetected: (data.sections_detected as string[]) ?? [],
            bulletsTotal: Number(bulletInfo.total_bullets ?? 0),
            bulletsWithActionVerbs: Number(bulletInfo.with_action_verbs ?? 0),
            bulletsWithMetrics: Number(bulletInfo.with_quantified_metrics ?? 0),
            recommendations: (data.recommendations as string[]) ?? [],
          };
        }
      } catch {
        // Fallback seamlessly to local TS analyzer
      }
    }

    const lines = resumeText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const bullets = lines.filter((l) => /^[-*•]/.test(l)).map((l) => l.replace(/^[-*•]\s*/, ''));
    const words = resumeText.match(/\b\w+\b/g) ?? [];
    const skillsDetected = extractSkills(resumeText);
    const lower = resumeText.toLowerCase();
    const sectionsDetected = ['summary', 'experience', 'projects', 'education', 'skills'].filter((s) =>
      lower.includes(s)
    );

    let actionHits = 0;
    let metricHits = 0;
    for (const b of bullets) {
      const first = b.toLowerCase().split(/\s+/)[0]?.replace(/[,.]/g, '') ?? '';
      if (ACTION_VERBS.has(first)) actionHits += 1;
      if (/(\d+%|\$\d+|\d+x|\d+\s?(ms|s|gb|users|rps))/i.test(b)) metricHits += 1;
    }

    const totalBullets = Math.max(1, bullets.length);
    let score = 0;
    score += words.length >= 150 && words.length <= 950 ? 20 : 10;
    score += /[\w.+-]+@[\w-]+\.[\w.-]+/.test(resumeText) ? 15 : 0;
    score += Math.min(20, sectionsDetected.length * 4);
    score += bullets.length > 0 ? Math.min(20, Math.round((actionHits / totalBullets) * 20)) : 0;
    score += bullets.length > 0 ? Math.min(15, Math.round((metricHits / totalBullets) * 15)) : 0;
    score += Math.min(10, skillsDetected.length * 2);

    const recommendations: string[] = [];
    if (words.length < 150) recommendations.push('Add more technical detail across experience and projects.');
    if (bullets.length > 0 && metricHits / totalBullets < 0.5) {
      recommendations.push('Quantify at least 50% of bullet points with concrete metrics.');
    }
    if (sectionsDetected.length < 3) {
      recommendations.push('Ensure standard headings (Experience, Education, Skills) are clearly labeled.');
    }

    return {
      atsScore: Math.min(100, score),
      wordCount: words.length,
      skillsDetected,
      sectionsDetected,
      bulletsTotal: bullets.length,
      bulletsWithActionVerbs: actionHits,
      bulletsWithMetrics: metricHits,
      recommendations,
    };
  }

  matchResumeToJob(
    resumeText: string,
    jobDescription: string,
    requiredSkills?: string[]
  ): JobMatchReport {
    const semanticSimilarity = computeTfidfCosine(resumeText, jobDescription);
    const resumeSkills = new Set(extractSkills(resumeText));
    const jdSkills = new Set(
      requiredSkills && requiredSkills.length > 0
        ? requiredSkills.map((s) => SYNONYMS[s.trim().toLowerCase()] ?? s.trim().toLowerCase().replace(/\s+/g, '_'))
        : extractSkills(jobDescription)
    );

    const matchedSkills = [...jdSkills].filter((s) => resumeSkills.has(s)).sort();
    const missingSkills = [...jdSkills].filter((s) => !resumeSkills.has(s)).sort();
    const skillCoverage =
      jdSkills.size > 0 ? Number((matchedSkills.length / jdSkills.size).toFixed(4)) : semanticSimilarity;

    const resumeTokSet = new Set(tokenizeNormalized(resumeText));
    const missingKeywords: string[] = [];
    const seen = new Set<string>();
    for (const tok of tokenizeNormalized(jobDescription)) {
      if (!resumeTokSet.has(tok) && !seen.has(tok)) {
        seen.add(tok);
        missingKeywords.push(tok);
      }
      if (missingKeywords.length >= 10) break;
    }

    const overallMatchScore = Number(
      Math.min(100, (0.6 * skillCoverage + 0.4 * semanticSimilarity) * 100).toFixed(1)
    );

    return {
      overallMatchScore,
      semanticSimilarity,
      skillCoverage,
      matchedSkills,
      missingSkills,
      missingKeywords,
    };
  }

  recommendJobsForResume(
    principal: AuthPrincipal,
    resumeId: string,
    limit = 10
  ): Array<{ job: JobRecord; match: JobMatchReport }> {
    const resume = this.resumes.requireById(resumeId);
    if (resume.userId !== principal.userId && principal.role !== 'admin') {
      throw new NotFoundError('Resume', resumeId);
    }

    const version =
      this.versions.findByVersion(resume.id, resume.activeVersion) ??
      this.versions.listByResume(resume.id)[0];
    if (!version) {
      throw new NotFoundError('ResumeVersion', resumeId);
    }

    const openJobs = this.jobs.list({
      where: [{ column: 'status', op: 'eq', value: 'open' }],
      page: 1,
      pageSize: 200,
    });

    const scored = openJobs.items.map((job) => ({
      job,
      match: this.matchResumeToJob(
        version.plainText,
        `${job.title} ${job.description}`,
        job.skills
      ),
    }));

    scored.sort((a, b) => b.match.overallMatchScore - a.match.overallMatchScore);
    return scored.slice(0, Math.min(50, Math.max(1, limit)));
  }
}
