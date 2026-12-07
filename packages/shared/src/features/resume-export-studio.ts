import { z } from 'zod';

export const EXPORT_THEME_KEYS = [
  'ats_classic',
  'modern_tech',
  'executive_clean',
  'academic_cv',
  'minimal_mono',
  'product_editorial',
  'two_column_compact',
  'swiss_grid',
] as const;
export type ExportThemeKey = (typeof EXPORT_THEME_KEYS)[number];

export const EXPORT_FORMATS = ['html_print', 'markdown', 'latex', 'json_resume', 'plain_ats'] as const;
export type ResumeExportFormat = (typeof EXPORT_FORMATS)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSize = (typeof PAPER_SIZES)[number];

export const FONT_FAMILIES = [
  'inter',
  'georgia',
  'merriweather',
  'jetbrains_mono',
  'source_serif',
  'ibm_plex',
] as const;
export type ExportFontFamily = (typeof FONT_FAMILIES)[number];

export const RESUME_SECTION_KEYS = [
  'summary',
  'experience',
  'projects',
  'skills',
  'education',
  'certifications',
] as const;
export type ResumeSectionKey = (typeof RESUME_SECTION_KEYS)[number];

export interface ExportThemeSpec {
  key: ExportThemeKey;
  label: string;
  description: string;
  atsSafe: boolean;
  defaultFont: ExportFontFamily;
  defaultAccentHex: string;
  columns: 1 | 2;
  recommendedFor: string;
}

export const EXPORT_THEME_CATALOG: readonly ExportThemeSpec[] = [
  {
    key: 'ats_classic',
    label: 'ATS Classic Single-Column',
    description: 'Linear single-column parser-first hierarchy with crisp rules and zero tables.',
    atsSafe: true,
    defaultFont: 'georgia',
    defaultAccentHex: '#0f172a',
    columns: 1,
    recommendedFor: 'Big Tech / Enterprise ATS Portals',
  },
  {
    key: 'modern_tech',
    label: 'Modern Engineering',
    description: 'Clean indigo accent headers, compact skill pills, and high-density bullet rhythm.',
    atsSafe: true,
    defaultFont: 'inter',
    defaultAccentHex: '#4338ca',
    columns: 1,
    recommendedFor: 'Startups & Mid-Stage Product Teams',
  },
  {
    key: 'executive_clean',
    label: 'Executive Clean',
    description: 'Generous whitespace and serif authority tailored for Staff/Principal/EM roles.',
    atsSafe: true,
    defaultFont: 'source_serif',
    defaultAccentHex: '#1e293b',
    columns: 1,
    recommendedFor: 'Staff+ & Engineering Leadership',
  },
  {
    key: 'academic_cv',
    label: 'Academic & Research CV',
    description: 'Structured multi-page format highlighting publications, education, and grants.',
    atsSafe: true,
    defaultFont: 'merriweather',
    defaultAccentHex: '#334155',
    columns: 1,
    recommendedFor: 'Research Labs & PhD Applications',
  },
  {
    key: 'minimal_mono',
    label: 'Minimal Systems Mono',
    description: 'Monospace metadata badges paired with crisp sans-serif impact bullets.',
    atsSafe: true,
    defaultFont: 'ibm_plex',
    defaultAccentHex: '#0f766e',
    columns: 1,
    recommendedFor: 'Infrastructure, Security & CLI Tooling',
  },
  {
    key: 'product_editorial',
    label: 'Product Editorial',
    description: 'Editorial divider accents spotlighting product outcomes and cross-functional impact.',
    atsSafe: true,
    defaultFont: 'inter',
    defaultAccentHex: '#1d4ed8',
    columns: 1,
    recommendedFor: 'Product Management & Design Engineering',
  },
  {
    key: 'two_column_compact',
    label: 'Two-Column Compact',
    description: 'Sidebar skills/education paired with main experience track for 1-page density.',
    atsSafe: false,
    defaultFont: 'inter',
    defaultAccentHex: '#4f46e5',
    columns: 2,
    recommendedFor: 'Direct Email & Recruiter PDF Sharing',
  },
  {
    key: 'swiss_grid',
    label: 'Swiss Typographic Grid',
    description: 'Asymmetric left-rail section labels with high-contrast typographic alignment.',
    atsSafe: false,
    defaultFont: 'ibm_plex',
    defaultAccentHex: '#111827',
    columns: 2,
    recommendedFor: 'Portfolio & Referral Packets',
  },
];

export const STRONG_ACTION_VERBS = new Set([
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

export function computePaperDimensionsMm(paperSize: PaperSize): { widthMm: number; heightMm: number } {
  return paperSize === 'a4' ? { widthMm: 210, heightMm: 297 } : { widthMm: 215.9, heightMm: 279.4 };
}

export function estimatePageCountFromMetrics(
  wordCount: number,
  bulletCount: number,
  fontSizePt: number,
  lineHeight: number,
  marginMm: number,
  paperSize: PaperSize
): number {
  const { heightMm } = computePaperDimensionsMm(paperSize);
  const printableHeightMm = Math.max(120, heightMm - marginMm * 2);
  const densityFactor = (10.5 / fontSizePt) * (1.38 / lineHeight) * (printableHeightMm / 250);
  const effectiveWordsPerPage = Math.round(470 * densityFactor);
  const weightedWords = wordCount + bulletCount * 6;
  return Math.max(0.4, Number((weightedWords / Math.max(200, effectiveWordsPerPage)).toFixed(2)));
}

export function analyzeBulletQuality(bullets: readonly string[]): {
  totalBullets: number;
  quantifiedCount: number;
  quantifiedRatio: number;
  actionVerbCount: number;
  actionVerbRatio: number;
} {
  if (bullets.length === 0) {
    return {
      totalBullets: 0,
      quantifiedCount: 0,
      quantifiedRatio: 0,
      actionVerbCount: 0,
      actionVerbRatio: 0,
    };
  }
  let quantifiedCount = 0;
  let actionVerbCount = 0;
  for (const bullet of bullets) {
    const trimmed = bullet.trim();
    if (/\d+(?:\.\d+)?%|\$\d+|\d+x|\b\d{2,}\b|\b\d+\s*(?:ms|s|m|k|users|rps|qps)\b/i.test(trimmed)) {
      quantifiedCount += 1;
    }
    const firstWord = trimmed.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '') ?? '';
    if (STRONG_ACTION_VERBS.has(firstWord)) {
      actionVerbCount += 1;
    }
  }
  return {
    totalBullets: bullets.length,
    quantifiedCount,
    quantifiedRatio: Number((quantifiedCount / bullets.length).toFixed(2)),
    actionVerbCount,
    actionVerbRatio: Number((actionVerbCount / bullets.length).toFixed(2)),
  };
}

export const createExportProfileSchema = z.object({
  resumeId: z.string().min(3).max(80).optional(),
  name: z.string().trim().min(2).max(100),
  themeKey: z.enum(EXPORT_THEME_KEYS).default('ats_classic'),
  paperSize: z.enum(PAPER_SIZES).default('letter'),
  fontFamily: z.enum(FONT_FAMILIES).default('inter'),
  fontSizePt: z.number().min(8.5).max(13.0).default(10.5),
  lineHeight: z.number().min(1.1).max(1.8).default(1.38),
  marginMm: z.number().int().min(8).max(30).default(14),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1e293b'),
  sectionOrder: z.array(z.enum(RESUME_SECTION_KEYS)).min(1).max(6).default([
    'summary',
    'experience',
    'projects',
    'skills',
    'education',
    'certifications',
  ]),
  redactedFields: z.array(z.enum(['email', 'phone', 'location', 'websiteUrl'])).max(4).default([]),
  includeQrPortfolio: z.boolean().default(false),
  targetPageCount: z.number().int().min(1).max(4).default(1),
});

export const compileExportSchema = z.object({
  profileId: z.string().min(3).max(80).optional(),
  resumeId: z.string().min(3).max(80).optional(),
  exportFormat: z.enum(EXPORT_FORMATS),
  themeKey: z.enum(EXPORT_THEME_KEYS).optional(),
  paperSize: z.enum(PAPER_SIZES).optional(),
  redactedFields: z.array(z.enum(['email', 'phone', 'location', 'websiteUrl'])).optional(),
  document: z
    .object({
      fullName: z.string().min(1).max(120),
      headline: z.string().max(180).default(''),
      email: z.string().max(140).default(''),
      phone: z.string().max(50).optional(),
      location: z.string().max(100).optional(),
      websiteUrl: z.string().max(200).optional(),
      linkedinUrl: z.string().max(200).optional(),
      githubUrl: z.string().max(200).optional(),
      summary: z.string().max(3000).default(''),
      skills: z.array(z.string().max(60)).max(60).default([]),
      experience: z
        .array(
          z.object({
            company: z.string().max(120),
            role: z.string().max(120),
            location: z.string().max(100).optional(),
            startDate: z.string().max(30),
            endDate: z.string().max(30),
            bullets: z.array(z.string().max(500)).max(20),
          })
        )
        .max(20)
        .default([]),
      projects: z
        .array(
          z.object({
            name: z.string().max(120),
            summary: z.string().max(600),
            stack: z.array(z.string().max(50)).max(20).default([]),
            highlights: z.array(z.string().max(400)).max(10).default([]),
          })
        )
        .max(15)
        .default([]),
      education: z
        .array(
          z.object({
            institution: z.string().max(140),
            degree: z.string().max(120),
            fieldOfStudy: z.string().max(120).optional(),
            graduationDate: z.string().max(30),
            gpaLabel: z.string().max(30).optional(),
          })
        )
        .max(10)
        .default([]),
    })
    .optional(),
});

export interface ReadabilityDiagnostics {
  wordCount: number;
  avgBulletWords: number;
  passivePhraseCount: number;
  longBulletCount: number;
  keywordDensityPct: number;
  readabilityGrade: 'excellent' | 'good' | 'dense';
}

const PASSIVE_MARKERS = ['was responsible for', 'helped with', 'assisted in', 'worked on', 'tasked with'];

export function evaluateReadabilityAndKeywordDensity(
  bullets: readonly string[],
  summaryText: string,
  targetKeywords: readonly string[]
): ReadabilityDiagnostics {
  const combined = `${summaryText} ${bullets.join(' ')}`.trim();
  const words = combined ? combined.split(/\s+/) : [];
  const wordCount = words.length;
  const bulletWordCounts = bullets.map((b) => (b.trim() ? b.trim().split(/\s+/).length : 0));
  const avgBulletWords =
    bulletWordCounts.length > 0
      ? Number((bulletWordCounts.reduce((a, b) => a + b, 0) / bulletWordCounts.length).toFixed(1))
      : 0;
  const longBulletCount = bulletWordCounts.filter((c) => c > 32).length;

  let passivePhraseCount = 0;
  const lowerCombined = combined.toLowerCase();
  for (const marker of PASSIVE_MARKERS) {
    if (lowerCombined.includes(marker)) passivePhraseCount += 1;
  }

  let matchedKeywords = 0;
  for (const kw of targetKeywords) {
    if (kw.trim() && lowerCombined.includes(kw.trim().toLowerCase())) {
      matchedKeywords += 1;
    }
  }
  const keywordDensityPct =
    targetKeywords.length > 0 ? Number(((matchedKeywords / targetKeywords.length) * 100).toFixed(1)) : 100;

  const readabilityGrade: 'excellent' | 'good' | 'dense' =
    avgBulletWords <= 22 && longBulletCount === 0 && passivePhraseCount === 0
      ? 'excellent'
      : avgBulletWords <= 28 && longBulletCount <= 2
        ? 'good'
        : 'dense';

  return {
    wordCount,
    avgBulletWords,
    passivePhraseCount,
    longBulletCount,
    keywordDensityPct,
    readabilityGrade,
  };
}

export function buildSectionRedactionSummary(redactedFields: readonly string[]): {
  blindReviewActive: boolean;
  hiddenFieldCount: number;
  badgeText: string;
} {
  const unique = [...new Set(redactedFields)];
  return {
    blindReviewActive: unique.length > 0,
    hiddenFieldCount: unique.length,
    badgeText: unique.length > 0 ? `Blind Review (${unique.length} PII fields masked)` : 'Full Contact Visible',
  };
}
