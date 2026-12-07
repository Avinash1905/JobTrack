import { z } from 'zod';

export const EquityInstrumentSchema = z.enum(['rsu', 'iso', 'nso', 'cash_ltip', 'none']);
export type EquityInstrument = z.infer<typeof EquityInstrumentSchema>;

export const OfferStatusSchema = z.enum([
  'evaluating',
  'negotiating',
  'accepted',
  'declined',
  'expired',
]);
export type OfferStatus = z.infer<typeof OfferStatusSchema>;

export const CompanyTierSchema = z.enum([
  'startup_seed',
  'growth_series_b',
  'public_tech',
  'tier_1',
  'enterprise',
  'nonprofit',
]);
export type CompanyTier = z.infer<typeof CompanyTierSchema>;

export interface GlobalCompensationBenchmark {
  roleFamily: string;
  roleTitle: string;
  seniority: string;
  baseP25Usd: number;
  baseP50Usd: number;
  baseP75Usd: number;
  baseP90Usd: number;
  totalCompP25Usd: number;
  totalCompP50Usd: number;
  totalCompP75Usd: number;
  totalCompP90Usd: number;
  equityPctMedian: number;
}

export const GLOBAL_COMP_BENCHMARK_MATRIX: readonly GlobalCompensationBenchmark[] = [
  { roleFamily: 'engineering', roleTitle: 'Software Engineer', seniority: 'entry', baseP25Usd: 112000, baseP50Usd: 128000, baseP75Usd: 146000, baseP90Usd: 165000, totalCompP25Usd: 128000, totalCompP50Usd: 152000, totalCompP75Usd: 182000, totalCompP90Usd: 215000, equityPctMedian: 14 },
  { roleFamily: 'engineering', roleTitle: 'Software Engineer', seniority: 'mid', baseP25Usd: 140000, baseP50Usd: 162000, baseP75Usd: 184000, baseP90Usd: 205000, totalCompP25Usd: 175000, totalCompP50Usd: 215000, totalCompP75Usd: 262000, totalCompP90Usd: 318000, equityPctMedian: 22 },
  { roleFamily: 'engineering', roleTitle: 'Senior Software Engineer', seniority: 'senior', baseP25Usd: 174000, baseP50Usd: 196000, baseP75Usd: 220000, baseP90Usd: 245000, totalCompP25Usd: 248000, totalCompP50Usd: 308000, totalCompP75Usd: 382000, totalCompP90Usd: 455000, equityPctMedian: 32 },
  { roleFamily: 'engineering', roleTitle: 'Staff Software Engineer', seniority: 'staff', baseP25Usd: 208000, baseP50Usd: 235000, baseP75Usd: 265000, baseP90Usd: 295000, totalCompP25Usd: 365000, totalCompP50Usd: 465000, totalCompP75Usd: 580000, totalCompP90Usd: 710000, equityPctMedian: 44 },
  { roleFamily: 'engineering', roleTitle: 'Principal Engineer', seniority: 'principal', baseP25Usd: 240000, baseP50Usd: 272000, baseP75Usd: 308000, baseP90Usd: 345000, totalCompP25Usd: 495000, totalCompP50Usd: 645000, totalCompP75Usd: 820000, totalCompP90Usd: 1020000, equityPctMedian: 52 },
  { roleFamily: 'data_ml', roleTitle: 'ML Engineer', seniority: 'mid', baseP25Usd: 150000, baseP50Usd: 174000, baseP75Usd: 198000, baseP90Usd: 222000, totalCompP25Usd: 192000, totalCompP50Usd: 238000, totalCompP75Usd: 296000, totalCompP90Usd: 360000, equityPctMedian: 25 },
  { roleFamily: 'data_ml', roleTitle: 'Senior ML Engineer', seniority: 'senior', baseP25Usd: 188000, baseP50Usd: 215000, baseP75Usd: 244000, baseP90Usd: 276000, totalCompP25Usd: 278000, totalCompP50Usd: 355000, totalCompP75Usd: 455000, totalCompP90Usd: 560000, equityPctMedian: 36 },
  { roleFamily: 'data_ml', roleTitle: 'Staff Research / ML Engineer', seniority: 'staff', baseP25Usd: 225000, baseP50Usd: 258000, baseP75Usd: 292000, baseP90Usd: 330000, totalCompP25Usd: 420000, totalCompP50Usd: 545000, totalCompP75Usd: 710000, totalCompP90Usd: 920000, equityPctMedian: 48 },
  { roleFamily: 'product', roleTitle: 'Product Manager', seniority: 'mid', baseP25Usd: 138000, baseP50Usd: 158000, baseP75Usd: 178000, baseP90Usd: 198000, totalCompP25Usd: 168000, totalCompP50Usd: 205000, totalCompP75Usd: 248000, totalCompP90Usd: 295000, equityPctMedian: 20 },
  { roleFamily: 'product', roleTitle: 'Senior Product Manager', seniority: 'senior', baseP25Usd: 172000, baseP50Usd: 194000, baseP75Usd: 218000, baseP90Usd: 242000, totalCompP25Usd: 240000, totalCompP50Usd: 298000, totalCompP75Usd: 365000, totalCompP90Usd: 438000, equityPctMedian: 30 },
  { roleFamily: 'design', roleTitle: 'Product Designer', seniority: 'mid', baseP25Usd: 128000, baseP50Usd: 146000, baseP75Usd: 166000, baseP90Usd: 185000, totalCompP25Usd: 152000, totalCompP50Usd: 184000, totalCompP75Usd: 224000, totalCompP90Usd: 265000, equityPctMedian: 18 },
  { roleFamily: 'design', roleTitle: 'Senior Product Designer', seniority: 'senior', baseP25Usd: 160000, baseP50Usd: 182000, baseP75Usd: 205000, baseP90Usd: 228000, totalCompP25Usd: 215000, totalCompP50Usd: 268000, totalCompP75Usd: 332000, totalCompP90Usd: 398000, equityPctMedian: 27 },
];

export interface GeoCompIndex {
  city: string;
  countryCode: string;
  currency: string;
  payBandMultiplier: number;
  colaIndex: number;
  effectiveTaxPct: number;
  fxToUsd: number;
}

export const GEO_COMP_INDICES: readonly GeoCompIndex[] = [
  { city: 'San Francisco', countryCode: 'US', currency: 'USD', payBandMultiplier: 1.08, colaIndex: 152, effectiveTaxPct: 34.5, fxToUsd: 1.0 },
  { city: 'New York', countryCode: 'US', currency: 'USD', payBandMultiplier: 1.06, colaIndex: 148, effectiveTaxPct: 35.0, fxToUsd: 1.0 },
  { city: 'Seattle', countryCode: 'US', currency: 'USD', payBandMultiplier: 1.02, colaIndex: 131, effectiveTaxPct: 26.5, fxToUsd: 1.0 },
  { city: 'Austin', countryCode: 'US', currency: 'USD', payBandMultiplier: 0.92, colaIndex: 109, effectiveTaxPct: 25.0, fxToUsd: 1.0 },
  { city: 'Remote (US)', countryCode: 'US', currency: 'USD', payBandMultiplier: 0.94, colaIndex: 100, effectiveTaxPct: 28.0, fxToUsd: 1.0 },
  { city: 'London', countryCode: 'GB', currency: 'GBP', payBandMultiplier: 0.78, colaIndex: 128, effectiveTaxPct: 33.0, fxToUsd: 1.27 },
  { city: 'Toronto', countryCode: 'CA', currency: 'CAD', payBandMultiplier: 0.74, colaIndex: 108, effectiveTaxPct: 32.0, fxToUsd: 0.73 },
  { city: 'Berlin', countryCode: 'DE', currency: 'EUR', payBandMultiplier: 0.68, colaIndex: 96, effectiveTaxPct: 39.0, fxToUsd: 1.08 },
  { city: 'Zurich', countryCode: 'CH', currency: 'CHF', payBandMultiplier: 1.04, colaIndex: 162, effectiveTaxPct: 21.0, fxToUsd: 1.13 },
  { city: 'Singapore', countryCode: 'SG', currency: 'SGD', payBandMultiplier: 0.81, colaIndex: 132, effectiveTaxPct: 14.5, fxToUsd: 0.74 },
  { city: 'Bengaluru', countryCode: 'IN', currency: 'INR', payBandMultiplier: 0.34, colaIndex: 38, effectiveTaxPct: 26.0, fxToUsd: 0.012 },
  { city: 'Sydney', countryCode: 'AU', currency: 'AUD', payBandMultiplier: 0.75, colaIndex: 121, effectiveTaxPct: 31.0, fxToUsd: 0.66 },
];

export const SKILL_COMP_PREMIUMS: ReadonlyArray<{ code: string; label: string; premiumPct: number; demandTrend: 'surging' | 'rising' | 'stable' }> = [
  { code: 'llm_inference', label: 'LLM Inference & CUDA', premiumPct: 12.5, demandTrend: 'surging' },
  { code: 'distributed_systems', label: 'Distributed Systems', premiumPct: 8.5, demandTrend: 'rising' },
  { code: 'rust', label: 'Rust Systems', premiumPct: 7.5, demandTrend: 'rising' },
  { code: 'kubernetes', label: 'Kubernetes & Infra', premiumPct: 6.0, demandTrend: 'stable' },
  { code: 'security_appsec', label: 'AppSec & Cryptography', premiumPct: 8.0, demandTrend: 'rising' },
  { code: 'data_platform', label: 'Streaming Data / Kafka', premiumPct: 5.5, demandTrend: 'rising' },
  { code: 'typescript_react', label: 'TypeScript / React Arch', premiumPct: 4.0, demandTrend: 'stable' },
  { code: 'go', label: 'Go Microservices', premiumPct: 5.0, demandTrend: 'stable' },
];

export const COMPANY_TIER_MULTIPLIERS: Record<CompanyTier, { baseMult: number; equityMult: number }> = {
  startup_seed: { baseMult: 0.84, equityMult: 1.35 },
  growth_series_b: { baseMult: 0.96, equityMult: 1.15 },
  public_tech: { baseMult: 1.05, equityMult: 1.25 },
  tier_1: { baseMult: 1.08, equityMult: 1.35 },
  enterprise: { baseMult: 0.94, equityMult: 0.72 },
  nonprofit: { baseMult: 0.78, equityMult: 0.0 },
};

export function lookupGeoCompIndex(city: string): GeoCompIndex {
  const norm = city.trim().toLowerCase();
  const matched = GEO_COMP_INDICES.find((g) => g.city.toLowerCase() === norm || norm.includes(g.city.toLowerCase()));
  return matched ?? GEO_COMP_INDICES[4]!;
}

export function computeOfferFourYearSchedule(input: {
  baseSalary: number;
  annualBonusTarget: number;
  signOnBonus: number;
  equityGrantTotal: number;
  vestingSchedulePct: readonly number[];
  annualRefresherEst: number;
  relocationStipend: number;
  currency: string;
  locationCity: string;
}): {
  yearlyBreakdown: Array<{
    year: number;
    base: number;
    bonus: number;
    signOn: number;
    equityVest: number;
    refresherVest: number;
    totalComp: number;
  }>;
  year1TotalComp: number;
  recurringTotalComp: number;
  fourYearTotalValue: number;
  colaAdjustedUsd: number;
} {
  const schedule = input.vestingSchedulePct.length === 4 ? input.vestingSchedulePct : [25, 25, 25, 25];
  const geo = lookupGeoCompIndex(input.locationCity);
  const fx = geo.currency === input.currency.toUpperCase() ? geo.fxToUsd : 1.0;

  const yearlyBreakdown = [0, 1, 2, 3].map((idx) => {
    const pct = (schedule[idx] ?? 25) / 100;
    const equityVest = Math.round(input.equityGrantTotal * pct);
    const signOn = idx === 0 ? Math.round(input.signOnBonus + input.relocationStipend) : 0;
    const refresherVest = idx >= 1 ? Math.round(input.annualRefresherEst * idx * 0.25) : 0;
    const totalComp = Math.round(input.baseSalary + input.annualBonusTarget + signOn + equityVest + refresherVest);
    return {
      year: idx + 1,
      base: Math.round(input.baseSalary),
      bonus: Math.round(input.annualBonusTarget),
      signOn,
      equityVest,
      refresherVest,
      totalComp,
    };
  });

  const year1TotalComp = yearlyBreakdown[0]?.totalComp ?? 0;
  const avgEquity = Math.round(input.equityGrantTotal / 4);
  const recurringTotalComp = Math.round(input.baseSalary + input.annualBonusTarget + avgEquity);
  const fourYearTotalValue = yearlyBreakdown.reduce((sum, yr) => sum + yr.totalComp, 0);

  const recurringUsd = recurringTotalComp * fx;
  const postTaxUsd = recurringUsd * (1 - geo.effectiveTaxPct / 100);
  const colaAdjustedUsd = Math.round(postTaxUsd * (100 / Math.max(20, geo.colaIndex)));

  return {
    yearlyBreakdown,
    year1TotalComp,
    recurringTotalComp,
    fourYearTotalValue,
    colaAdjustedUsd,
  };
}

export function estimateMarketPercentilePosition(
  totalCompUsd: number,
  benchmark: { totalCompP25Usd: number; totalCompP50Usd: number; totalCompP75Usd: number; totalCompP90Usd: number }
): number {
  const p10 = benchmark.totalCompP25Usd * 0.84;
  const points: Array<[number, number]> = [
    [p10, 10],
    [benchmark.totalCompP25Usd, 25],
    [benchmark.totalCompP50Usd, 50],
    [benchmark.totalCompP75Usd, 75],
    [benchmark.totalCompP90Usd, 90],
  ];

  if (totalCompUsd <= p10) {
    return Math.max(1, Math.round((totalCompUsd / Math.max(1, p10)) * 10));
  }

  for (let i = 0; i < points.length - 1; i += 1) {
    const lo = points[i]!;
    const hi = points[i + 1]!;
    if (totalCompUsd <= hi[0]) {
      const span = Math.max(1, hi[0] - lo[0]);
      const ratio = (totalCompUsd - lo[0]) / span;
      return Math.round((lo[1] + ratio * (hi[1] - lo[1])) * 10) / 10;
    }
  }

  const p90 = benchmark.totalCompP90Usd;
  const extra = Math.min(9, ((totalCompUsd - p90) / Math.max(1, p90)) * 35);
  return Math.round(Math.min(99, 90 + extra) * 10) / 10;
}

export function computeNegotiationTargets(input: {
  currentBase: number;
  currentEquity: number;
  currentSignOn: number;
  marketP50Tc: number;
  marketP75Tc: number;
  competingOffersCount: number;
  yearsExperience: number;
}): {
  leverageScore: number;
  targetBaseAsk: number;
  targetEquityAsk: number;
  targetSignOnAsk: number;
  walkAwayFloor: number;
  recommendedStrategy: 'anchor_p75' | 'sign_on_bridge' | 'equity_upside' | 'standard_nudge';
} {
  const currentAnnualTc = input.currentBase + input.currentEquity / 4;
  const marketGapRatio = Math.max(0, (input.marketP75Tc - currentAnnualTc) / Math.max(1, input.marketP75Tc));
  const leverageScore = Math.round(
    Math.min(
      100,
      35 +
        Math.min(30, input.competingOffersCount * 15) +
        Math.min(20, input.yearsExperience * 2) +
        Math.min(15, marketGapRatio * 40)
    ) * 10
  ) / 10;

  const baseBump = leverageScore >= 75 ? 0.11 : leverageScore >= 55 ? 0.08 : 0.05;
  const equityBump = leverageScore >= 75 ? 0.25 : leverageScore >= 55 ? 0.18 : 0.12;
  const targetBaseAsk = Math.round((input.currentBase * (1 + baseBump)) / 500) * 500;
  const targetEquityAsk = Math.round((input.currentEquity * (1 + equityBump)) / 1000) * 1000;
  const targetSignOnAsk = Math.max(
    Math.round(input.currentSignOn * 1.4),
    Math.round(input.currentBase * (leverageScore >= 70 ? 0.15 : 0.1) / 1000) * 1000
  );
  const walkAwayFloor = Math.round(Math.max(currentAnnualTc * 1.02, input.marketP50Tc * 0.94));

  const recommendedStrategy: 'anchor_p75' | 'sign_on_bridge' | 'equity_upside' | 'standard_nudge' =
    input.competingOffersCount >= 2 || leverageScore >= 78
      ? 'anchor_p75'
      : currentAnnualTc < input.marketP50Tc * 0.92
        ? 'sign_on_bridge'
        : input.currentEquity > 0
          ? 'equity_upside'
          : 'standard_nudge';

  return {
    leverageScore,
    targetBaseAsk,
    targetEquityAsk,
    targetSignOnAsk,
    walkAwayFloor,
    recommendedStrategy,
  };
}
