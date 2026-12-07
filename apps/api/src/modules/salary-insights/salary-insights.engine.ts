import type {
  CompanyTier,
  EquityScenarioRow,
  EquityType,
  SalaryBenchmarkRow,
  SalaryOfferRecord,
} from './salary-insights.types.js';

export interface GeoEconomicProfile {
  city: string;
  countryCode: string;
  currency: string;
  payBandMultiplier: number;
  colaIndex: number;
  housingIndex: number;
  effectiveTaxPct: number;
  fxToUsd: number;
}

export const GEO_ECONOMIC_PROFILES: readonly GeoEconomicProfile[] = [
  { city: 'San Francisco', countryCode: 'US', currency: 'USD', payBandMultiplier: 1.08, colaIndex: 152, housingIndex: 178, effectiveTaxPct: 34.5, fxToUsd: 1.0 },
  { city: 'New York', countryCode: 'US', currency: 'USD', payBandMultiplier: 1.06, colaIndex: 148, housingIndex: 172, effectiveTaxPct: 35.0, fxToUsd: 1.0 },
  { city: 'Seattle', countryCode: 'US', currency: 'USD', payBandMultiplier: 1.02, colaIndex: 131, housingIndex: 144, effectiveTaxPct: 26.5, fxToUsd: 1.0 },
  { city: 'Austin', countryCode: 'US', currency: 'USD', payBandMultiplier: 0.92, colaIndex: 109, housingIndex: 118, effectiveTaxPct: 25.0, fxToUsd: 1.0 },
  { city: 'Remote', countryCode: 'US', currency: 'USD', payBandMultiplier: 0.94, colaIndex: 100, housingIndex: 100, effectiveTaxPct: 28.0, fxToUsd: 1.0 },
  { city: 'London', countryCode: 'GB', currency: 'GBP', payBandMultiplier: 0.78, colaIndex: 128, housingIndex: 155, effectiveTaxPct: 33.0, fxToUsd: 1.27 },
  { city: 'Toronto', countryCode: 'CA', currency: 'CAD', payBandMultiplier: 0.74, colaIndex: 108, housingIndex: 126, effectiveTaxPct: 32.0, fxToUsd: 0.73 },
  { city: 'Berlin', countryCode: 'DE', currency: 'EUR', payBandMultiplier: 0.68, colaIndex: 96, housingIndex: 104, effectiveTaxPct: 39.0, fxToUsd: 1.08 },
  { city: 'Zurich', countryCode: 'CH', currency: 'CHF', payBandMultiplier: 1.04, colaIndex: 162, housingIndex: 174, effectiveTaxPct: 21.0, fxToUsd: 1.13 },
  { city: 'Singapore', countryCode: 'SG', currency: 'SGD', payBandMultiplier: 0.81, colaIndex: 132, housingIndex: 158, effectiveTaxPct: 14.5, fxToUsd: 0.74 },
  { city: 'Bengaluru', countryCode: 'IN', currency: 'INR', payBandMultiplier: 0.34, colaIndex: 38, housingIndex: 34, effectiveTaxPct: 26.0, fxToUsd: 0.012 },
  { city: 'Sydney', countryCode: 'AU', currency: 'AUD', payBandMultiplier: 0.75, colaIndex: 121, housingIndex: 140, effectiveTaxPct: 31.0, fxToUsd: 0.66 },
];

export const CURRENCY_USD_RATES: Record<string, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  INR: 0.012,
  CAD: 0.73,
  AUD: 0.66,
  SGD: 0.74,
  CHF: 1.13,
  JPY: 0.0065,
};

export const ROLE_BASELINE_BANDS: Record<
  string,
  { p25Base: number; p50Base: number; p75Base: number; p90Base: number; equityRatio: number }
> = {
  'engineering::entry': { p25Base: 112000, p50Base: 128000, p75Base: 146000, p90Base: 165000, equityRatio: 0.16 },
  'engineering::mid': { p25Base: 140000, p50Base: 162000, p75Base: 184000, p90Base: 205000, equityRatio: 0.28 },
  'engineering::senior': { p25Base: 174000, p50Base: 196000, p75Base: 220000, p90Base: 245000, equityRatio: 0.48 },
  'engineering::staff': { p25Base: 208000, p50Base: 235000, p75Base: 265000, p90Base: 295000, equityRatio: 0.85 },
  'engineering::principal': { p25Base: 240000, p50Base: 272000, p75Base: 308000, p90Base: 345000, equityRatio: 1.2 },
  'data_ml::mid': { p25Base: 150000, p50Base: 174000, p75Base: 198000, p90Base: 222000, equityRatio: 0.32 },
  'data_ml::senior': { p25Base: 188000, p50Base: 215000, p75Base: 244000, p90Base: 276000, equityRatio: 0.56 },
  'data_ml::staff': { p25Base: 225000, p50Base: 258000, p75Base: 292000, p90Base: 330000, equityRatio: 0.98 },
  'product::mid': { p25Base: 138000, p50Base: 158000, p75Base: 178000, p90Base: 198000, equityRatio: 0.25 },
  'product::senior': { p25Base: 172000, p50Base: 194000, p75Base: 218000, p90Base: 242000, equityRatio: 0.44 },
  'design::mid': { p25Base: 128000, p50Base: 146000, p75Base: 166000, p90Base: 185000, equityRatio: 0.22 },
  'design::senior': { p25Base: 160000, p50Base: 182000, p75Base: 205000, p90Base: 228000, equityRatio: 0.38 },
};

export const SKILL_PREMIUM_WEIGHTS: Record<string, number> = {
  llm_inference: 0.125,
  distributed_systems: 0.085,
  rust: 0.075,
  security_appsec: 0.08,
  kubernetes: 0.06,
  data_platform: 0.055,
  go: 0.05,
  typescript_react: 0.04,
  python: 0.04,
};

export const TIER_MULTIPLIERS: Record<CompanyTier, { baseMult: number; equityMult: number }> = {
  startup_seed: { baseMult: 0.84, equityMult: 1.35 },
  growth_series_b: { baseMult: 0.96, equityMult: 1.15 },
  public_tech: { baseMult: 1.05, equityMult: 1.25 },
  tier_1: { baseMult: 1.08, equityMult: 1.35 },
  enterprise: { baseMult: 0.94, equityMult: 0.72 },
  nonprofit: { baseMult: 0.78, equityMult: 0.0 },
};

export function resolveGeoProfile(city: string): GeoEconomicProfile {
  const lower = city.trim().toLowerCase();
  const match = GEO_ECONOMIC_PROFILES.find(
    (g) => g.city.toLowerCase() === lower || lower.includes(g.city.toLowerCase())
  );
  return match ?? GEO_ECONOMIC_PROFILES[4]!;
}

export function convertToCurrency(amountUsd: number, targetCurrency: string): number {
  const code = targetCurrency.trim().toUpperCase();
  const usdPerUnit = CURRENCY_USD_RATES[code] ?? 1.0;
  return Math.round(amountUsd / usdPerUnit);
}

export function convertFromCurrencyToUsd(amount: number, sourceCurrency: string): number {
  const code = sourceCurrency.trim().toUpperCase();
  const usdPerUnit = CURRENCY_USD_RATES[code] ?? 1.0;
  return Math.round(amount * usdPerUnit);
}

export interface MarketBenchmarkEstimate {
  roleFamily: string;
  seniority: string;
  locationCity: string;
  companyTier: CompanyTier;
  currency: string;
  skillPremiumPct: number;
  experiencePremiumPct: number;
  geoPayMultiplier: number;
  colaIndex: number;
  effectiveTaxPct: number;
  base: { p25: number; p50: number; p75: number; p90: number };
  totalComp: { p25: number; p50: number; p75: number; p90: number };
  purchasingPowerMedianUsd: number;
  dbSampleCount: number;
}

export function estimateMarketBenchmark(input: {
  roleFamily: string;
  seniority: string;
  locationCity: string;
  companyTier: CompanyTier;
  yearsExperience: number;
  skills: readonly string[];
  targetCurrency: string;
  dbRows: readonly SalaryBenchmarkRow[];
}): MarketBenchmarkEstimate {
  const geo = resolveGeoProfile(input.locationCity);
  const tier = TIER_MULTIPLIERS[input.companyTier];
  const key = `${input.roleFamily.toLowerCase()}::${input.seniority.toLowerCase()}`;
  const baseline = ROLE_BASELINE_BANDS[key] ?? ROLE_BASELINE_BANDS['engineering::senior']!;

  let rawSkillPremium = 0;
  const seen = new Set<string>();
  for (const s of input.skills) {
    const k = s.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (!k || seen.has(k)) continue;
    seen.add(k);
    rawSkillPremium += SKILL_PREMIUM_WEIGHTS[k] ?? 0;
  }
  const skillPremium = Math.min(0.28, rawSkillPremium);
  const expPremium = Math.min(0.18, Math.max(0, input.yearsExperience - 3) * 0.015);

  let p25BaseUsd = baseline.p25Base * geo.payBandMultiplier * tier.baseMult;
  let p50BaseUsd = baseline.p50Base * geo.payBandMultiplier * tier.baseMult;
  let p75BaseUsd = baseline.p75Base * geo.payBandMultiplier * tier.baseMult;
  let p90BaseUsd = baseline.p90Base * geo.payBandMultiplier * tier.baseMult;

  // Blend in matching verified DB benchmark rows if present
  const matchingDb = input.dbRows.filter(
    (r) =>
      r.role_family.toLowerCase() === input.roleFamily.toLowerCase() &&
      r.seniority.toLowerCase() === input.seniority.toLowerCase()
  );
  if (matchingDb.length > 0) {
    const avgDbP50 =
      matchingDb.reduce((s, r) => s + convertFromCurrencyToUsd(r.base_p50, r.currency), 0) / matchingDb.length;
    const blendRatio = Math.min(0.55, matchingDb.length * 0.15);
    const scale = avgDbP50 > 0 ? (p50BaseUsd * (1 - blendRatio) + avgDbP50 * blendRatio) / p50BaseUsd : 1;
    p25BaseUsd *= scale;
    p50BaseUsd *= scale;
    p75BaseUsd *= scale;
    p90BaseUsd *= scale;
  }

  const uplift = 1 + skillPremium + expPremium;
  const tcFactor = 1 + baseline.equityRatio * tier.equityMult + 0.12;

  const baseUsd = {
    p25: Math.round(p25BaseUsd * uplift),
    p50: Math.round(p50BaseUsd * uplift),
    p75: Math.round(p75BaseUsd * uplift),
    p90: Math.round(p90BaseUsd * uplift),
  };

  const tcUsd = {
    p25: Math.round(baseUsd.p25 * tcFactor * 0.94),
    p50: Math.round(baseUsd.p50 * tcFactor),
    p75: Math.round(baseUsd.p75 * tcFactor * 1.07),
    p90: Math.round(baseUsd.p90 * tcFactor * 1.14),
  };

  const purchasingPowerMedianUsd = Math.round(
    tcUsd.p50 * (1 - geo.effectiveTaxPct / 100) * (100 / Math.max(20, geo.colaIndex))
  );

  const ccy = input.targetCurrency.toUpperCase();
  return {
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    locationCity: geo.city,
    companyTier: input.companyTier,
    currency: ccy,
    skillPremiumPct: Math.round(skillPremium * 1000) / 10,
    experiencePremiumPct: Math.round(expPremium * 1000) / 10,
    geoPayMultiplier: geo.payBandMultiplier,
    colaIndex: geo.colaIndex,
    effectiveTaxPct: geo.effectiveTaxPct,
    base: {
      p25: convertToCurrency(baseUsd.p25, ccy),
      p50: convertToCurrency(baseUsd.p50, ccy),
      p75: convertToCurrency(baseUsd.p75, ccy),
      p90: convertToCurrency(baseUsd.p90, ccy),
    },
    totalComp: {
      p25: convertToCurrency(tcUsd.p25, ccy),
      p50: convertToCurrency(tcUsd.p50, ccy),
      p75: convertToCurrency(tcUsd.p75, ccy),
      p90: convertToCurrency(tcUsd.p90, ccy),
    },
    purchasingPowerMedianUsd,
    dbSampleCount: matchingDb.reduce((s, r) => s + r.sample_size, 0),
  };
}

export function evaluateOfferValuation(input: {
  baseSalary: number;
  annualBonusTarget: number;
  signOnBonus: number;
  equityGrantTotal: number;
  vestingSchedulePct: readonly number[];
  annualRefresherEst: number;
  relocationStipend: number;
  currency: string;
  locationCity: string;
  seniority: string;
}): {
  year1TotalComp: number;
  recurringTotalComp: number;
  fourYearTotalValue: number;
  colaAdjustedUsd: number;
  marketPercentile: number;
  yearlySchedule: Array<{
    year: number;
    base: number;
    bonus: number;
    signOn: number;
    equity: number;
    refresher: number;
    total: number;
  }>;
} {
  const schedule = input.vestingSchedulePct.length === 4 ? input.vestingSchedulePct : [25, 25, 25, 25];
  const yearlySchedule = [0, 1, 2, 3].map((idx) => {
    const vestPct = (schedule[idx] ?? 25) / 100;
    const equity = Math.round(input.equityGrantTotal * vestPct);
    const signOn = idx === 0 ? Math.round(input.signOnBonus + input.relocationStipend) : 0;
    const refresher = idx >= 1 ? Math.round(input.annualRefresherEst * idx * 0.25) : 0;
    const total = Math.round(input.baseSalary + input.annualBonusTarget + signOn + equity + refresher);
    return {
      year: idx + 1,
      base: Math.round(input.baseSalary),
      bonus: Math.round(input.annualBonusTarget),
      signOn,
      equity,
      refresher,
      total,
    };
  });

  const year1TotalComp = yearlySchedule[0]?.total ?? 0;
  const recurringTotalComp = Math.round(input.baseSalary + input.annualBonusTarget + input.equityGrantTotal / 4);
  const fourYearTotalValue = yearlySchedule.reduce((s, y) => s + y.total, 0);

  const geo = resolveGeoProfile(input.locationCity);
  const recurringUsd = convertFromCurrencyToUsd(recurringTotalComp, input.currency);
  const postTaxUsd = recurringUsd * (1 - geo.effectiveTaxPct / 100);
  const colaAdjustedUsd = Math.round(postTaxUsd * (100 / Math.max(20, geo.colaIndex)));

  const band = ROLE_BASELINE_BANDS[`engineering::${input.seniority.toLowerCase()}`] ?? ROLE_BASELINE_BANDS['engineering::senior']!;
  const p50MarketUsd = band.p50Base * geo.payBandMultiplier * (1 + band.equityRatio + 0.12);
  const p25MarketUsd = p50MarketUsd * 0.8;
  const p75MarketUsd = p50MarketUsd * 1.24;

  let marketPercentile = 50;
  if (recurringUsd <= p25MarketUsd) {
    marketPercentile = Math.max(5, Math.round((recurringUsd / Math.max(1, p25MarketUsd)) * 25));
  } else if (recurringUsd <= p50MarketUsd) {
    marketPercentile = Math.round(25 + ((recurringUsd - p25MarketUsd) / Math.max(1, p50MarketUsd - p25MarketUsd)) * 25);
  } else if (recurringUsd <= p75MarketUsd) {
    marketPercentile = Math.round(50 + ((recurringUsd - p50MarketUsd) / Math.max(1, p75MarketUsd - p50MarketUsd)) * 25);
  } else {
    marketPercentile = Math.min(99, Math.round(75 + ((recurringUsd - p75MarketUsd) / Math.max(1, p75MarketUsd)) * 55));
  }

  return {
    year1TotalComp,
    recurringTotalComp,
    fourYearTotalValue,
    colaAdjustedUsd,
    marketPercentile,
    yearlySchedule,
  };
}

export function simulateEquityExitScenario(
  offer: SalaryOfferRecord,
  params: {
    exitMultiple: number;
    annualDilutionPct: number;
    strikePrice: number;
    fmvPrice: number;
    effectiveTaxRatePct: number;
    discountRatePct: number;
  }
): {
  projectedGrossEquityUsd: number;
  projectedNetEquityUsd: number;
  npvTotalComp4YrUsd: number;
  optionSpreadMultiplier: number;
} {
  const equityUsd = convertFromCurrencyToUsd(offer.equityGrantTotal, offer.currency);
  const dilutionFactor = Math.pow(1 - params.annualDilutionPct / 100, offer.vestingYears);

  let optionSpreadMultiplier = 1.0;
  if (offer.equityType === 'iso' || offer.equityType === 'nso') {
    const fmv = Math.max(0.01, params.fmvPrice);
    const exitFmv = fmv * params.exitMultiple;
    const spread = Math.max(0, exitFmv - params.strikePrice);
    optionSpreadMultiplier = spread / fmv;
  } else if (offer.equityType === 'rsu') {
    optionSpreadMultiplier = params.exitMultiple;
  } else if (offer.equityType === 'none') {
    optionSpreadMultiplier = 0;
  }

  const projectedGrossEquityUsd = Math.round(equityUsd * optionSpreadMultiplier * dilutionFactor);
  const taxMultiplier =
    offer.equityType === 'iso'
      ? 1 - Math.max(0.15, params.effectiveTaxRatePct * 0.65) / 100
      : 1 - params.effectiveTaxRatePct / 100;
  const projectedNetEquityUsd = Math.round(projectedGrossEquityUsd * taxMultiplier);

  const cashPerYearUsd = convertFromCurrencyToUsd(offer.baseSalary + offer.annualBonusTarget, offer.currency);
  const netCashPerYearUsd = cashPerYearUsd * (1 - params.effectiveTaxRatePct / 100);
  const netSignOnUsd = convertFromCurrencyToUsd(offer.signOnBonus, offer.currency) * (1 - params.effectiveTaxRatePct / 100);
  const netEquityPerYearUsd = projectedNetEquityUsd / Math.max(1, offer.vestingYears);

  const r = params.discountRatePct / 100;
  let npv = 0;
  for (let yr = 1; yr <= offer.vestingYears; yr += 1) {
    const yrCashFlow = netCashPerYearUsd + netEquityPerYearUsd + (yr === 1 ? netSignOnUsd : 0);
    npv += yrCashFlow / Math.pow(1 + r, yr);
  }

  return {
    projectedGrossEquityUsd,
    projectedNetEquityUsd,
    npvTotalComp4YrUsd: Math.round(npv),
    optionSpreadMultiplier: Math.round(optionSpreadMultiplier * 1000) / 1000,
  };
}

export function buildNegotiationPlaybook(input: {
  offer: SalaryOfferRecord;
  competingOffersCount: number;
  yearsExperience: number;
  prioritizeComponent: 'balanced' | 'base' | 'equity' | 'sign_on';
  candidateNotes: string;
}): {
  leverageScore: number;
  targetBaseAsk: number;
  targetEquityAsk: number;
  targetSignOnAsk: number;
  walkAwayFloor: number;
  talkingPoints: string[];
  emailDraftMarkdown: string;
} {
  const geo = resolveGeoProfile(input.offer.locationCity);
  const band =
    ROLE_BASELINE_BANDS[`engineering::${input.offer.seniority.toLowerCase()}`] ??
    ROLE_BASELINE_BANDS['engineering::senior']!;
  const marketP75Base = convertToCurrency(
    band.p75Base * geo.payBandMultiplier,
    input.offer.currency
  );

  const marketGap = Math.max(0, (marketP75Base - input.offer.baseSalary) / Math.max(1, marketP75Base));
  const leverageScore = Math.round(
    Math.min(
      100,
      36 +
        Math.min(32, input.competingOffersCount * 16) +
        Math.min(18, input.yearsExperience * 1.8) +
        Math.min(14, marketGap * 45)
    ) * 10
  ) / 10;

  const baseLift =
    input.prioritizeComponent === 'base' ? 0.11 : leverageScore >= 75 ? 0.09 : 0.06;
  const equityLift =
    input.prioritizeComponent === 'equity' ? 0.28 : leverageScore >= 75 ? 0.22 : 0.15;
  const signOnFloor = Math.round((input.offer.baseSalary * (input.prioritizeComponent === 'sign_on' ? 0.16 : 0.1)) / 1000) * 1000;

  const targetBaseAsk = Math.round(Math.max(input.offer.baseSalary * (1 + baseLift), marketP75Base) / 500) * 500;
  const targetEquityAsk = Math.round((input.offer.equityGrantTotal * (1 + equityLift)) / 1000) * 1000;
  const targetSignOnAsk = Math.max(Math.round(input.offer.signOnBonus * 1.4), signOnFloor);
  const walkAwayFloor = Math.round(input.offer.recurringTotalComp * 1.02);

  const talkingPoints: string[] = [
    `Anchor base salary around ${input.offer.currency} ${targetBaseAsk.toLocaleString()} (aligned with ${geo.city} P75 ${input.offer.seniority} band).`,
    `Request 4-year equity refresh/grant uplift to ${input.offer.currency} ${targetEquityAsk.toLocaleString()} to reflect ${input.yearsExperience} years of specialized scope.`,
    input.competingOffersCount > 0
      ? `Reference ${input.competingOffersCount} active competing loop(s) while reiterating ${input.offer.companyName} is top choice.`
      : 'Frame request collaboratively around total-year-1 transition bridge via sign-on bonus.',
    `Keep ${input.offer.currency} ${targetSignOnAsk.toLocaleString()} sign-on as flexible fallback if base band is capped.`,
  ];
  if (input.candidateNotes.trim()) {
    talkingPoints.push(`Candidate context: ${input.candidateNotes.trim()}`);
  }

  const emailDraftMarkdown = [
    `Subject: Offer Discussion — ${input.offer.roleTitle} at ${input.offer.companyName}`,
    '',
    `Hi [Recruiter Name],`,
    '',
    `Thank you again for extending the offer for the ${input.offer.roleTitle} role in ${input.offer.locationCity}. I am genuinely excited about the team's roadmap and would love to make ${input.offer.companyName} my home.`,
    '',
    `Based on current market benchmarks for ${input.offer.seniority} talent in ${geo.city}${input.competingOffersCount > 0 ? ' and competing opportunities I am evaluating' : ''}, would it be possible to adjust the package toward:`,
    `- **Base Salary:** ${input.offer.currency} ${targetBaseAsk.toLocaleString()}`,
    `- **4-Year Equity Grant:** ${input.offer.currency} ${targetEquityAsk.toLocaleString()}`,
    `- **Sign-On Bonus:** ${input.offer.currency} ${targetSignOnAsk.toLocaleString()}`,
    '',
    `If we can bridge closer to these numbers, I am ready to sign promptly and kick off onboarding. Looking forward to your thoughts!`,
  ].join('\n');

  return {
    leverageScore,
    targetBaseAsk,
    targetEquityAsk,
    targetSignOnAsk,
    walkAwayFloor,
    talkingPoints,
    emailDraftMarkdown,
  };
}

export function compareOffersMatrix(
  offers: readonly SalaryOfferRecord[],
  scenariosByOffer: ReadonlyMap<string, readonly EquityScenarioRow[]>
): Array<{
  offerId: string;
  companyName: string;
  roleTitle: string;
  locationCity: string;
  currency: string;
  year1TotalComp: number;
  recurringTotalComp: number;
  fourYearTotalValue: number;
  colaAdjustedUsd: number;
  marketPercentile: number;
  bestScenarioNpvUsd: number | null;
  compositeRankScore: number;
}> {
  const maxCola = Math.max(1, ...offers.map((o) => o.colaAdjustedUsd));
  const maxFourYr = Math.max(1, ...offers.map((o) => convertFromCurrencyToUsd(o.fourYearTotalValue, o.currency)));

  return offers
    .map((o) => {
      const fourYrUsd = convertFromCurrencyToUsd(o.fourYearTotalValue, o.currency);
      const scenarios = scenariosByOffer.get(o.id) ?? [];
      const bestScenarioNpvUsd =
        scenarios.length > 0 ? Math.max(...scenarios.map((s) => s.npv_total_comp_4yr_usd)) : null;

      const colaComponent = (o.colaAdjustedUsd / maxCola) * 45;
      const fourYrComponent = (fourYrUsd / maxFourYr) * 35;
      const percentileComponent = (o.marketPercentile / 100) * 20;
      const compositeRankScore = Math.round((colaComponent + fourYrComponent + percentileComponent) * 10) / 10;

      return {
        offerId: o.id,
        companyName: o.companyName,
        roleTitle: o.roleTitle,
        locationCity: o.locationCity,
        currency: o.currency,
        year1TotalComp: o.year1TotalComp,
        recurringTotalComp: o.recurringTotalComp,
        fourYearTotalValue: o.fourYearTotalValue,
        colaAdjustedUsd: o.colaAdjustedUsd,
        marketPercentile: o.marketPercentile,
        bestScenarioNpvUsd,
        compositeRankScore,
      };
    })
    .sort((a, b) => b.compositeRankScore - a.compositeRankScore);
}
