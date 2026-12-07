import type {
  AtsDiagnosticOutput,
  CanonicalSectionType,
  ParsedBulletOutput,
  ParsedEntityOutput,
  ParsedSectionOutput,
  ResumeParseOutput,
  VerbStrength,
} from './resume-parser.types.js';

interface LexiconRule {
  canonical: string;
  category: string;
  aliases: readonly string[];
}

const SKILL_RULES: readonly LexiconRule[] = [
  { canonical: 'TypeScript', category: 'language', aliases: ['typescript'] },
  { canonical: 'JavaScript', category: 'language', aliases: ['javascript', 'ecmascript'] },
  { canonical: 'Python', category: 'language', aliases: ['python', 'python3'] },
  { canonical: 'Go', category: 'language', aliases: ['golang'] },
  { canonical: 'Rust', category: 'language', aliases: ['rust'] },
  { canonical: 'Java', category: 'language', aliases: ['java'] },
  { canonical: 'C++', category: 'language', aliases: ['c++', 'cpp'] },
  { canonical: 'SQL', category: 'language', aliases: ['sql'] },
  { canonical: 'React', category: 'framework', aliases: ['react', 'reactjs', 'react.js'] },
  { canonical: 'Next.js', category: 'framework', aliases: ['next.js', 'nextjs'] },
  { canonical: 'Node.js', category: 'framework', aliases: ['node.js', 'nodejs'] },
  { canonical: 'Express', category: 'framework', aliases: ['express', 'expressjs'] },
  { canonical: 'FastAPI', category: 'framework', aliases: ['fastapi'] },
  { canonical: 'Django', category: 'framework', aliases: ['django'] },
  { canonical: 'PostgreSQL', category: 'database', aliases: ['postgresql', 'postgres'] },
  { canonical: 'SQLite', category: 'database', aliases: ['sqlite', 'sqlite3', 'fts5'] },
  { canonical: 'Redis', category: 'database', aliases: ['redis'] },
  { canonical: 'MongoDB', category: 'database', aliases: ['mongodb'] },
  { canonical: 'Snowflake', category: 'database', aliases: ['snowflake'] },
  { canonical: 'AWS', category: 'cloud', aliases: ['aws', 'amazon web services', 'lambda', 'eks', 's3'] },
  { canonical: 'GCP', category: 'cloud', aliases: ['gcp', 'google cloud', 'bigquery'] },
  { canonical: 'Azure', category: 'cloud', aliases: ['azure'] },
  { canonical: 'Docker', category: 'cloud', aliases: ['docker'] },
  { canonical: 'Kubernetes', category: 'cloud', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'Terraform', category: 'tooling', aliases: ['terraform'] },
  { canonical: 'Kafka', category: 'architecture', aliases: ['kafka', 'apache kafka'] },
  { canonical: 'GraphQL', category: 'architecture', aliases: ['graphql'] },
  { canonical: 'gRPC', category: 'architecture', aliases: ['grpc', 'protobuf'] },
  { canonical: 'Distributed Systems', category: 'architecture', aliases: ['distributed systems', 'microservices'] },
  { canonical: 'OpenTelemetry', category: 'tooling', aliases: ['opentelemetry', 'prometheus', 'grafana'] },
  { canonical: 'Playwright', category: 'tooling', aliases: ['playwright', 'vitest', 'jest'] },
  { canonical: 'PyTorch', category: 'ml_ai', aliases: ['pytorch'] },
  { canonical: 'LLM / RAG', category: 'ml_ai', aliases: ['llm', 'rag', 'embeddings', 'langchain'] },
];

const SECTION_HEADINGS: Record<CanonicalSectionType, readonly string[]> = {
  header: ['contact'],
  summary: ['summary', 'profile', 'objective', 'about', 'career summary', 'executive summary'],
  experience: ['experience', 'work experience', 'employment', 'professional experience', 'career history', 'internships'],
  education: ['education', 'academic background', 'academics', 'qualifications'],
  projects: ['projects', 'key projects', 'selected projects', 'personal projects'],
  skills: ['skills', 'technical skills', 'core competencies', 'technologies', 'tech stack'],
  certifications: ['certifications', 'licenses', 'certificates'],
  publications: ['publications', 'papers', 'talks'],
  awards: ['awards', 'honors', 'achievements'],
  other: ['additional', 'interests'],
};

const STRONG_VERBS = new Set([
  'architected', 'engineered', 'designed', 'spearheaded', 'launched', 'scaled',
  'optimized', 'reduced', 'accelerated', 'eliminated', 'automated', 'built',
  'migrated', 'consolidated', 'implemented', 'delivered', 'mentored', 'established',
  'pioneered', 'orchestrated', 'streamlined', 'refactored', 'hardened', 'drove', 'led',
]);

const WEAK_VERBS = new Set([
  'helped', 'assisted', 'worked', 'handled', 'participated', 'responsible', 'supported', 'did',
]);

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}/;
const URL_RE = /https?:\/\/[^\s)>]+/gi;
const METRIC_RE = /(?:\$\d[\d,.]*[kmb]?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?x|\b\d[\d,.]*\s*(?:ms|sec|s|rps|qps|tps|users|customers|hrs|hours|days|services)\b)/gi;
const DATE_RANGE_RE = /(?<start>(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\s*\d{4})\s*[-–—to]+\s*(?<end>present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\s*\d{4})/gi;
const DEGREE_RE = /\b(B\.?S\.?|M\.?S\.?|B\.?Tech|M\.?Tech|Ph\.?D\.?|Bachelor(?:'s)?|Master(?:'s)?|MBA)\b[^,\n]*/gi;

export function stableTextHash(text: string): string {
  let h1 = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h1 ^= text.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

function matchSectionHeading(line: string): CanonicalSectionType | null {
  const cleaned = line.replace(/^[#*_\-\s]+|[#*:_\-\s]+$/g, '').toLowerCase().trim();
  if (!cleaned || cleaned.length > 48) return null;
  for (const [canonical, aliases] of Object.entries(SECTION_HEADINGS)) {
    if (aliases.includes(cleaned)) {
      return canonical as CanonicalSectionType;
    }
  }
  return null;
}

function classifyVerb(token: string): VerbStrength {
  const clean = token.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 'none';
  if (STRONG_VERBS.has(clean)) return 'strong';
  if (WEAK_VERBS.has(clean)) return 'weak';
  return 'moderate';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findSkillsInText(text: string): Array<{ canonical: string; category: string; aliasMatched: string }> {
  const lower = text.toLowerCase();
  const found: Array<{ canonical: string; category: string; aliasMatched: string }> = [];
  const seen = new Set<string>();

  for (const rule of SKILL_RULES) {
    for (const alias of rule.aliases) {
      const pattern = new RegExp(`(?:^|[^a-z0-9+#.])${escapeRegex(alias)}(?:$|[^a-z0-9+#.])`, 'i');
      if (pattern.test(lower)) {
        if (!seen.has(rule.canonical)) {
          seen.add(rule.canonical);
          found.push({ canonical: rule.canonical, category: rule.category, aliasMatched: alias });
        }
        break;
      }
    }
  }

  return found;
}

function estimateYearsExperience(lines: readonly string[]): { yoe: number; ranges: string[] } {
  const spans: Array<[number, number]> = [];
  const rangeStrings: string[] = [];
  const currentYear = 2026;

  for (const line of lines) {
    DATE_RANGE_RE.lastIndex = 0;
    let match = DATE_RANGE_RE.exec(line);
    while (match !== null) {
      const startRaw = match.groups?.start ?? '';
      const endRaw = match.groups?.end ?? '';
      const startYearMatch = startRaw.match(/\d{4}/);
      const endYear = /present|current/i.test(endRaw)
        ? currentYear
        : Number(endRaw.match(/\d{4}/)?.[0] ?? 0);
      const startYear = Number(startYearMatch?.[0] ?? 0);

      if (startYear >= 1985 && endYear >= startYear && endYear <= currentYear + 1) {
        spans.push([startYear, endYear]);
        rangeStrings.push(match[0].trim());
      }
      match = DATE_RANGE_RE.exec(line);
    }
  }

  if (spans.length === 0) return { yoe: 0, ranges: [] };

  spans.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (!last || span[0] > last[1]) {
      merged.push([span[0], span[1]]);
    } else if (span[1] > last[1]) {
      last[1] = span[1];
    }
  }

  const totalYears = merged.reduce((sum, [s, e]) => sum + Math.max(0.5, e - s), 0);
  return { yoe: Math.round(Math.min(40, totalYears) * 10) / 10, ranges: rangeStrings };
}

export class ResumeParserEngine {
  parse(rawText: string): ResumeParseOutput {
    const lines = rawText.split(/\r?\n/);
    const nonEmptyLines = lines.map((l) => l.trim()).filter(Boolean);
    const candidateNameGuess = (nonEmptyLines[0] ?? 'Unknown Candidate')
      .replace(/^[#\s]+/, '')
      .slice(0, 100);

    const emailMatch = rawText.match(EMAIL_RE);
    const phoneMatch = rawText.match(PHONE_RE);
    const urls = rawText.match(URL_RE) ?? [];
    const githubUrl = urls.find((u) => u.toLowerCase().includes('github.com')) ?? null;
    const linkedinUrl = urls.find((u) => u.toLowerCase().includes('linkedin.com')) ?? null;
    const portfolioUrl =
      urls.find((u) => u !== githubUrl && u !== linkedinUrl) ?? null;

    const sections: ParsedSectionOutput[] = [];
    let currentType: CanonicalSectionType = 'header';
    let currentHeading = 'Header';
    let currentStart = 1;
    let buffer: string[] = [];

    const flushSection = (endLine: number) => {
      const contentText = buffer.join('\n').trim();
      if (!contentText && sections.length === 0) return;
      if (contentText) {
        sections.push({
          canonicalType: currentType,
          rawHeading: currentHeading,
          startLine: currentStart,
          endLine,
          contentText,
          lineCount: buffer.length,
          confidence: currentType === 'header' ? 0.85 : 0.94,
        });
      }
    };

    for (let idx = 0; idx < lines.length; idx += 1) {
      const rawLine = lines[idx] ?? '';
      const headingType = matchSectionHeading(rawLine);
      if (headingType) {
        flushSection(idx);
        currentType = headingType;
        currentHeading = rawLine.replace(/^[#*\s]+|[:\s]+$/g, '') || headingType;
        currentStart = idx + 1;
        buffer = [];
      } else {
        buffer.push(rawLine);
      }
    }
    flushSection(lines.length);

    const entities: ParsedEntityOutput[] = [];
    for (const url of urls) {
      entities.push({
        entityType: 'url',
        rawValue: url,
        normalizedValue: url.toLowerCase(),
        category: 'contact',
        confidence: 0.98,
        sectionType: 'header',
      });
    }

    for (const sec of sections) {
      const secSkills = findSkillsInText(sec.contentText);
      for (const sk of secSkills) {
        entities.push({
          entityType: 'skill',
          rawValue: sk.aliasMatched,
          normalizedValue: sk.canonical,
          category: sk.category,
          confidence: sec.canonicalType === 'skills' ? 0.96 : 0.88,
          sectionType: sec.canonicalType,
        });
      }

      if (sec.canonicalType === 'education' || sec.canonicalType === 'other') {
        const degMatches = sec.contentText.match(DEGREE_RE) ?? [];
        for (const deg of degMatches) {
          entities.push({
            entityType: 'degree',
            rawValue: deg.trim(),
            normalizedValue: deg.trim(),
            category: 'education',
            confidence: 0.87,
            sectionType: sec.canonicalType,
          });
        }
      }
    }

    const expLines = sections
      .filter((s) => s.canonicalType === 'experience')
      .flatMap((s) => s.contentText.split(/\r?\n/));
    const yoeResult = estimateYearsExperience(expLines.length > 0 ? expLines : lines);
    for (const rng of yoeResult.ranges) {
      entities.push({
        entityType: 'date_range',
        rawValue: rng,
        normalizedValue: rng,
        category: 'timeline',
        confidence: 0.9,
        sectionType: 'experience',
      });
    }

    const bullets: ParsedBulletOutput[] = [];
    let bulletCounter = 0;

    for (const sec of sections) {
      if (sec.canonicalType !== 'experience' && sec.canonicalType !== 'projects') continue;
      for (const rawLine of sec.contentText.split(/\r?\n/)) {
        const trimmed = rawLine.trim();
        if (!/^[-*•\u2022]\s+/.test(trimmed)) continue;
        const cleanBullet = trimmed.replace(/^[-*•\u2022]\s+/, '').trim();
        if (cleanBullet.length < 8) continue;

        bulletCounter += 1;
        const firstWord = cleanBullet.split(/\s+/)[0] ?? '';
        const leadVerb = firstWord.replace(/[^a-zA-Z-]/g, '') || null;
        const verbStrength = classifyVerb(firstWord);
        const metricMatches = cleanBullet.match(METRIC_RE) ?? [];
        const extractedMetrics = Array.from(new Set(metricMatches.map((m) => m.trim())));
        const hasMetric = extractedMetrics.length > 0;

        let impactScore = 25;
        if (verbStrength === 'strong') impactScore += 30;
        else if (verbStrength === 'moderate') impactScore += 18;
        else if (verbStrength === 'weak') impactScore += 5;
        if (extractedMetrics.length >= 2) impactScore += 32;
        else if (extractedMetrics.length === 1) impactScore += 24;
        if (cleanBullet.length >= 50 && cleanBullet.length <= 210) impactScore += 13;
        else if (cleanBullet.length > 210) impactScore += 6;

        let rewriteHint = 'Strong quantified impact bullet.';
        if (verbStrength === 'weak' || verbStrength === 'none') {
          rewriteHint = 'Lead with a strong engineering verb (Architected, Engineered, Reduced).';
        } else if (!hasMetric) {
          rewriteHint = 'Add concrete metrics (%, $, latency ms, or scale volume).';
        } else if (cleanBullet.length > 210) {
          rewriteHint = 'Trim bullet below 200 characters for crisp ATS & recruiter scanning.';
        }

        bullets.push({
          sectionType: sec.canonicalType,
          bulletIndex: bulletCounter,
          bulletText: cleanBullet,
          leadVerb,
          verbStrength,
          hasMetric,
          extractedMetrics,
          impactScore: Math.min(100, impactScore),
          rewriteHint,
        });
      }
    }

    const wordCount = rawText.trim().split(/\s+/).filter(Boolean).length;
    const quantifiedCount = bullets.filter((b) => b.hasMetric).length;
    const quantificationRatio =
      bullets.length > 0 ? Math.round((quantifiedCount / bullets.length) * 1000) / 1000 : 0;

    const diagnostics: AtsDiagnosticOutput[] = [];
    if (!emailMatch) {
      diagnostics.push({
        ruleCode: 'MISSING_EMAIL',
        severity: 'critical',
        category: 'contact',
        message: 'No email address detected in header.',
        remediation: 'Add a plain-text professional email in the top 3 lines.',
      });
    }
    if (!githubUrl && !linkedinUrl) {
      diagnostics.push({
        ruleCode: 'MISSING_SOCIAL_LINKS',
        severity: 'warning',
        category: 'contact',
        message: 'Neither GitHub nor LinkedIn URL found.',
        remediation: 'Include full https:// links to GitHub or LinkedIn.',
      });
    }
    const sectionTypes = new Set(sections.map((s) => s.canonicalType));
    if (!sectionTypes.has('experience')) {
      diagnostics.push({
        ruleCode: 'MISSING_EXPERIENCE_SECTION',
        severity: 'critical',
        category: 'structure',
        message: 'Standard Experience section heading not detected.',
        remediation: 'Use a standard heading like "Experience" or "Work Experience".',
      });
    }
    if (!sectionTypes.has('skills')) {
      diagnostics.push({
        ruleCode: 'MISSING_SKILLS_SECTION',
        severity: 'warning',
        category: 'structure',
        message: 'Dedicated Skills section not detected.',
        remediation: 'Add a "Technical Skills" section for deterministic ATS keyword matching.',
      });
    }
    if (bullets.length > 0 && quantificationRatio < 0.4) {
      diagnostics.push({
        ruleCode: 'LOW_QUANTIFICATION_RATIO',
        severity: 'warning',
        category: 'quantification',
        message: `Only ${Math.round(quantificationRatio * 100)}% of bullets contain measurable metrics.`,
        remediation: 'Aim for at least 50% quantified bullets with percentages, latency, or dollar impact.',
      });
    }
    if (wordCount < 180) {
      diagnostics.push({
        ruleCode: 'RESUME_TOO_SPARSE',
        severity: 'warning',
        category: 'length',
        message: `Resume contains ${wordCount} words, which may lack signal for senior screening.`,
        remediation: 'Target 380–750 words for a rich single-page or concise two-page technical resume.',
      });
    } else if (wordCount > 1100) {
      diagnostics.push({
        ruleCode: 'RESUME_TOO_VERBOSE',
        severity: 'info',
        category: 'length',
        message: `Resume contains ${wordCount} words; consider tightening older roles.`,
        remediation: 'Keep total word count under 950 words unless targeting academic/staff CV roles.',
      });
    }

    let atsScore = 40;
    if (emailMatch) atsScore += 12;
    if (phoneMatch) atsScore += 5;
    if (sectionTypes.has('experience')) atsScore += 12;
    if (sectionTypes.has('skills')) atsScore += 8;
    if (sectionTypes.has('education')) atsScore += 5;
    atsScore += Math.round(quantificationRatio * 18);
    if (wordCount >= 220 && wordCount <= 950) atsScore += 8;
    const criticalPenalty = diagnostics.filter((d) => d.severity === 'critical').length * 10;
    const overallAtsScore = Math.max(0, Math.min(100, atsScore - criticalPenalty));

    return {
      candidateNameGuess,
      email: emailMatch ? emailMatch[0] : null,
      phone: phoneMatch ? phoneMatch[0].trim() : null,
      githubUrl,
      linkedinUrl,
      portfolioUrl,
      estimatedYoe: yoeResult.yoe,
      overallAtsScore,
      quantificationRatio,
      wordCount,
      sections,
      entities,
      bullets,
      diagnostics,
    };
  }

  compareAgainstJd(
    parseEntities: readonly { entity_type: string; normalized_value: string }[],
    rawResumeText: string,
    jdText: string
  ): {
    coveragePct: number;
    matchedKeywords: string[];
    missingKeywords: string[];
    recommendedInsertions: string[];
  } {
    const jdSkills = findSkillsInText(jdText).map((s) => s.canonical);
    const resumeSkillSet = new Set(
      parseEntities
        .filter((e) => e.entity_type === 'skill')
        .map((e) => e.normalized_value.toLowerCase())
    );
    const resumeLower = rawResumeText.toLowerCase();

    const matchedKeywords: string[] = [];
    const missingKeywords: string[] = [];

    for (const kw of jdSkills) {
      if (resumeSkillSet.has(kw.toLowerCase()) || resumeLower.includes(kw.toLowerCase())) {
        matchedKeywords.push(kw);
      } else {
        missingKeywords.push(kw);
      }
    }

    const total = jdSkills.length;
    const coveragePct = total > 0 ? Math.round((matchedKeywords.length / total) * 1000) / 10 : 100;
    const recommendedInsertions = missingKeywords.slice(0, 6).map(
      (kw) => `Incorporate "${kw}" into your Technical Skills or relevant project impact bullet.`
    );

    return {
      coveragePct,
      matchedKeywords,
      missingKeywords,
      recommendedInsertions,
    };
  }

  analyzeExperienceTimeline(rawText: string): {
    totalSpans: number;
    mergedYears: number;
    hasConcurrentOverlap: boolean;
    longestTenureYears: number;
    spans: Array<{ label: string; startYear: number; endYear: number; durationYears: number }>;
  } {
    const currentYear = 2026;
    const spans: Array<{ label: string; startYear: number; endYear: number; durationYears: number }> = [];
    for (const line of rawText.split(/\r?\n/)) {
      DATE_RANGE_RE.lastIndex = 0;
      let match = DATE_RANGE_RE.exec(line);
      while (match !== null) {
        const startRaw = match.groups?.start ?? '';
        const endRaw = match.groups?.end ?? '';
        const startYear = Number(startRaw.match(/\d{4}/)?.[0] ?? 0);
        const endYear = /present|current/i.test(endRaw)
          ? currentYear
          : Number(endRaw.match(/\d{4}/)?.[0] ?? 0);
        if (startYear >= 1985 && endYear >= startYear && endYear <= currentYear + 1) {
          spans.push({
            label: match[0].trim(),
            startYear,
            endYear,
            durationYears: Math.max(0.5, endYear - startYear),
          });
        }
        match = DATE_RANGE_RE.exec(line);
      }
    }

    spans.sort((a, b) => a.startYear - b.startYear);
    let hasConcurrentOverlap = false;
    for (let i = 1; i < spans.length; i += 1) {
      const prev = spans[i - 1];
      const curr = spans[i];
      if (prev && curr && curr.startYear < prev.endYear) {
        hasConcurrentOverlap = true;
      }
    }

    const longestTenureYears = spans.reduce((max, s) => Math.max(max, s.durationYears), 0);
    const merged = estimateYearsExperience(rawText.split(/\r?\n/));

    return {
      totalSpans: spans.length,
      mergedYears: merged.yoe,
      hasConcurrentOverlap,
      longestTenureYears,
      spans,
    };
  }

  detectBuzzwordAndLayoutRisks(rawText: string): Array<{
    ruleCode: string;
    severity: 'info' | 'warning';
    detail: string;
  }> {
    const risks: Array<{ ruleCode: string; severity: 'info' | 'warning'; detail: string }> = [];
    const buzzwords = ['synergy', 'rockstar', 'ninja', 'guru', 'passionate', 'hardworking', 'self-starter'];
    const lower = rawText.toLowerCase();
    const hitBuzz = buzzwords.filter((bw) => lower.includes(bw));
    if (hitBuzz.length > 0) {
      risks.push({
        ruleCode: 'BUZZWORD_CLUTTER',
        severity: 'warning',
        detail: `Avoid subjective buzzwords (${hitBuzz.join(', ')}); replace with concrete technical deliverables.`,
      });
    }
    if (/\t|\|\s*[^|]+\s*\|/.test(rawText)) {
      risks.push({
        ruleCode: 'TABLE_OR_TAB_LAYOUT',
        severity: 'info',
        detail: 'Detected tab/pipe table formatting which some legacy ATS parsers flatten out of order.',
      });
    }
    const pronounMatches = rawText.match(/\b(?:I|my|me)\b/g) ?? [];
    if (pronounMatches.length >= 4) {
      risks.push({
        ruleCode: 'FIRST_PERSON_PRONOUNS',
        severity: 'info',
        detail: `Found ${pronounMatches.length} first-person pronouns; omit "I/my" in bullet points.`,
      });
    }
    return risks;
  }
}
