import type { CompanyReviewRow } from './company-reviews.types.js';

export interface SentimentAnalysisOutput {
  sentimentScore: number;
  topics: string[];
  authenticityScore: number;
  brigadingRisk: 'low' | 'medium' | 'high';
  signals: string[];
}

export interface CompanyScorecardSummary {
  companyId: string;
  reviewCount: number;
  rawAverage: number;
  bayesianScore: number;
  recencyWeightedScore: number;
  recommendPct: number;
  ceoApprovalPct: number;
  avgSentiment: number;
  polarizationIndex: number;
  ratingDistribution: Record<'1' | '2' | '3' | '4' | '5', number>;
  dimensionAverages: {
    culture: number;
    compensation: number;
    workLife: number;
    management: number;
    careerGrowth: number;
    dei: number;
  };
  topPositiveTopics: Array<{ topic: string; count: number }>;
  topRiskTopics: Array<{ topic: string; count: number }>;
  compensationStats: {
    sampleCount: number;
    medianBaseUsd: number | null;
    medianTotalCompUsd: number | null;
    p75TotalCompUsd: number | null;
  };
}

interface LexiconRule {
  topic: string;
  polarity: 'positive' | 'negative';
  keywords: readonly string[];
  weight: number;
}

const TOPIC_RULES: readonly LexiconRule[] = [
  {
    topic: 'compensation_transparency',
    polarity: 'positive',
    keywords: ['competitive pay', 'great equity', 'refresher', 'generous benefits', '401k match', 'transparent bands'],
    weight: 0.28,
  },
  {
    topic: 'engineering_autonomy',
    polarity: 'positive',
    keywords: ['autonomous', 'high trust', 'blameless', 'modern stack', 'clean architecture', 'mentorship'],
    weight: 0.25,
  },
  {
    topic: 'work_life_sustainability',
    polarity: 'positive',
    keywords: ['flexible hours', 'unlimited pto', 'respects boundaries', 'no weekend', 'async culture', 'remote friendly'],
    weight: 0.26,
  },
  {
    topic: 'career_velocity',
    polarity: 'positive',
    keywords: ['promoted', 'growth path', 'learning budget', 'great manager', 'supportive leadership'],
    weight: 0.22,
  },
  {
    topic: 'burnout_oncall',
    polarity: 'negative',
    keywords: ['burnout', 'crunch', 'on-call', 'overworked', 'understaffed', 'weekend work', '60 hours'],
    weight: -0.34,
  },
  {
    topic: 'org_churn_layoffs',
    polarity: 'negative',
    keywords: ['layoffs', 'reorg', 'whiplash', 'frozen', 'attrition', 'micromanagement', 'politics'],
    weight: -0.32,
  },
  {
    topic: 'compensation_compression',
    polarity: 'negative',
    keywords: ['underpaid', 'lowball', 'no raises', 'below market', 'frozen equity', 'tiny bonus'],
    weight: -0.29,
  },
  {
    topic: 'interview_disorganization',
    polarity: 'negative',
    keywords: ['ghosted', 'unprepared interviewer', 'delayed feedback', 'moving goalposts'],
    weight: -0.25,
  },
];

export class CompanyReviewsEngine {
  computeOverallRating(dims: {
    culture: number;
    compensation: number;
    workLife: number;
    management: number;
    careerGrowth: number;
    dei: number;
  }): number {
    const score =
      dims.culture * 0.2 +
      dims.compensation * 0.2 +
      dims.workLife * 0.2 +
      dims.management * 0.15 +
      dims.careerGrowth * 0.15 +
      dims.dei * 0.1;
    return Number(score.toFixed(2));
  }

  analyzeReviewContent(input: {
    prosText: string;
    consText: string;
    employmentStatus: string;
    tenureMonths: number;
    overallRating: number;
    recentReviewsSameCompanyLast24h: number;
  }): SentimentAnalysisOutput {
    const combined = `${input.prosText.toLowerCase()} ${input.consText.toLowerCase()}`;
    let score = 0;
    const topics: string[] = [];

    for (const rule of TOPIC_RULES) {
      if (rule.keywords.some((kw) => combined.includes(kw))) {
        score += rule.weight;
        topics.push(rule.topic);
      }
    }

    const lenTotal = Math.max(100, input.prosText.length + input.consText.length);
    score += ((input.prosText.length - input.consText.length) / lenTotal) * 0.25;
    const sentimentScore = Math.max(-1, Math.min(1, Number(score.toFixed(3))));

    let authenticity = 0.72;
    const signals: string[] = [];

    if (input.employmentStatus === 'verified_current' || input.employmentStatus === 'verified_former') {
      authenticity += 0.15;
    } else {
      signals.push('Unverified employment status lowers baseline trust weight.');
    }

    if (input.tenureMonths >= 6) {
      authenticity += 0.06;
    }

    if (input.prosText.length >= 60 && input.consText.length >= 60) {
      authenticity += 0.05;
    } else {
      signals.push('Short pros/cons commentary provides limited signal depth.');
    }

    const extremePolar = input.overallRating <= 1.2 || input.overallRating >= 4.9;
    let brigadingRisk: 'low' | 'medium' | 'high' = 'low';
    if (input.recentReviewsSameCompanyLast24h >= 8 && extremePolar) {
      brigadingRisk = 'high';
      authenticity -= 0.28;
      signals.push('High 24h review velocity with extreme polarity flagged for anti-brigading.');
    } else if (input.recentReviewsSameCompanyLast24h >= 4) {
      brigadingRisk = 'medium';
      authenticity -= 0.1;
      signals.push('Elevated short-window review volume observed.');
    }

    return {
      sentimentScore,
      topics,
      authenticityScore: Math.max(0.1, Math.min(1, Number(authenticity.toFixed(2)))),
      brigadingRisk,
      signals,
    };
  }

  buildScorecard(companyId: string, rows: readonly CompanyReviewRow[], nowMs = Date.now()): CompanyScorecardSummary {
    const dist: Record<'1' | '2' | '3' | '4' | '5', number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
    if (rows.length === 0) {
      return {
        companyId,
        reviewCount: 0,
        rawAverage: 0,
        bayesianScore: 3.6,
        recencyWeightedScore: 0,
        recommendPct: 0,
        ceoApprovalPct: 0,
        avgSentiment: 0,
        polarizationIndex: 0,
        ratingDistribution: dist,
        dimensionAverages: {
          culture: 0,
          compensation: 0,
          workLife: 0,
          management: 0,
          careerGrowth: 0,
          dei: 0,
        },
        topPositiveTopics: [],
        topRiskTopics: [],
        compensationStats: {
          sampleCount: 0,
          medianBaseUsd: null,
          medianTotalCompUsd: null,
          p75TotalCompUsd: null,
        },
      };
    }

    let sumOverall = 0;
    let sumCulture = 0;
    let sumComp = 0;
    let sumWlb = 0;
    let sumMgmt = 0;
    let sumGrowth = 0;
    let sumDei = 0;
    let recommendCount = 0;
    let ceoPos = 0;
    let ceoVotes = 0;
    let sumSentiment = 0;

    let recencyWeightedSum = 0;
    let recencyTotalWeight = 0;
    const lambda = Math.LN2 / 180;

    const topicCounts = new Map<string, number>();
    const baseSalaries: number[] = [];
    const totalComps: number[] = [];

    for (const r of rows) {
      sumOverall += r.overall_rating;
      sumCulture += r.culture_rating;
      sumComp += r.compensation_rating;
      sumWlb += r.work_life_rating;
      sumMgmt += r.management_rating;
      sumGrowth += r.career_growth_rating;
      sumDei += r.dei_rating;
      if (r.recommend_to_friend === 1) recommendCount += 1;
      if (r.ceo_approval !== 0) {
        ceoVotes += 1;
        if (r.ceo_approval === 1) ceoPos += 1;
      }
      sumSentiment += r.sentiment_score;

      const bucket = String(Math.max(1, Math.min(5, Math.round(r.overall_rating)))) as '1' | '2' | '3' | '4' | '5';
      dist[bucket] += 1;

      const ageDays = Math.max(0, (nowMs - new Date(r.created_at).getTime()) / 86400000);
      const verifiedBoost =
        r.employment_status === 'verified_current' || r.employment_status === 'verified_former' ? 1.25 : 0.85;
      const weight = Math.exp(-lambda * ageDays) * verifiedBoost * Math.max(0.25, r.authenticity_score);
      recencyWeightedSum += r.overall_rating * weight;
      recencyTotalWeight += weight;

      const topics = this.safeParseStringArray(r.sentiment_topics_json);
      for (const t of topics) {
        topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
      }

      if (typeof r.base_salary_usd === 'number' && r.base_salary_usd > 0) {
        baseSalaries.push(r.base_salary_usd);
      }
      if (typeof r.total_comp_usd === 'number' && r.total_comp_usd > 0) {
        totalComps.push(r.total_comp_usd);
      }
    }

    const n = rows.length;
    const rawAverage = Number((sumOverall / n).toFixed(2));
    const priorMean = 3.6;
    const priorWeight = 5;
    const bayesianScore = Number(
      (((n / (n + priorWeight)) * rawAverage) + ((priorWeight / (n + priorWeight)) * priorMean)).toFixed(2)
    );
    const recencyWeightedScore =
      recencyTotalWeight > 0 ? Number((recencyWeightedSum / recencyTotalWeight).toFixed(2)) : rawAverage;

    let varianceSum = 0;
    for (const r of rows) {
      const diff = r.overall_rating - rawAverage;
      varianceSum += diff * diff;
    }
    const stdDev = Math.sqrt(varianceSum / n);
    const polarizationIndex = Number(Math.min(1, stdDev / 2).toFixed(2));

    const negativeTopicsSet = new Set(
      TOPIC_RULES.filter((rule) => rule.polarity === 'negative').map((rule) => rule.topic)
    );

    const topPositiveTopics: Array<{ topic: string; count: number }> = [];
    const topRiskTopics: Array<{ topic: string; count: number }> = [];
    for (const [topic, count] of topicCounts.entries()) {
      if (negativeTopicsSet.has(topic)) {
        topRiskTopics.push({ topic, count });
      } else {
        topPositiveTopics.push({ topic, count });
      }
    }
    topPositiveTopics.sort((a, b) => b.count - a.count);
    topRiskTopics.sort((a, b) => b.count - a.count);

    return {
      companyId,
      reviewCount: n,
      rawAverage,
      bayesianScore,
      recencyWeightedScore,
      recommendPct: Number(((recommendCount / n) * 100).toFixed(1)),
      ceoApprovalPct: ceoVotes > 0 ? Number(((ceoPos / ceoVotes) * 100).toFixed(1)) : 0,
      avgSentiment: Number((sumSentiment / n).toFixed(3)),
      polarizationIndex,
      ratingDistribution: dist,
      dimensionAverages: {
        culture: Number((sumCulture / n).toFixed(2)),
        compensation: Number((sumComp / n).toFixed(2)),
        workLife: Number((sumWlb / n).toFixed(2)),
        management: Number((sumMgmt / n).toFixed(2)),
        careerGrowth: Number((sumGrowth / n).toFixed(2)),
        dei: Number((sumDei / n).toFixed(2)),
      },
      topPositiveTopics: topPositiveTopics.slice(0, 5),
      topRiskTopics: topRiskTopics.slice(0, 5),
      compensationStats: {
        sampleCount: totalComps.length || baseSalaries.length,
        medianBaseUsd: this.percentile(baseSalaries, 0.5),
        medianTotalCompUsd: this.percentile(totalComps, 0.5),
        p75TotalCompUsd: this.percentile(totalComps, 0.75),
      },
    };
  }

  computeCultureFit(
    averages: CompanyScorecardSummary['dimensionAverages'],
    weights: {
      culture: number;
      compensation: number;
      workLife: number;
      management: number;
      careerGrowth: number;
      dei: number;
    }
  ): number {
    const totalW =
      weights.culture +
      weights.compensation +
      weights.workLife +
      weights.management +
      weights.careerGrowth +
      weights.dei;
    if (totalW <= 0) return 0;
    const weighted =
      averages.culture * weights.culture +
      averages.compensation * weights.compensation +
      averages.workLife * weights.workLife +
      averages.management * weights.management +
      averages.careerGrowth * weights.careerGrowth +
      averages.dei * weights.dei;
    return Number(((weighted / totalW / 5) * 100).toFixed(1));
  }

  private percentile(values: number[], p: number): number | null {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
    const picked = sorted[idx];
    return picked !== undefined ? Math.round(picked) : null;
  }

  private safeParseStringArray(raw: string): string[] {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
}
