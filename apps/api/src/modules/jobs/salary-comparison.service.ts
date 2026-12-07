import { z } from 'zod';
import { CurrencyCodeSchema, type CurrencyCode } from '@jobtrack/shared';

export const OfferComparisonItemSchema = z.object({
  id: z.string().min(1),
  companyName: z.string().min(1),
  roleTitle: z.string().min(1),
  location: z.string().default('Remote'),
  currency: CurrencyCodeSchema.default('USD'),
  baseSalaryAnnual: z.coerce.number().min(0),
  annualBonus: z.coerce.number().min(0).default(0),
  annualEquityValue: z.coerce.number().min(0).default(0),
  signingBonus: z.coerce.number().min(0).default(0),
  signingVestingYears: z.coerce.number().min(1).max(4).default(1),
  benefitsAnnualValue: z.coerce.number().min(0).default(0),
  costOfLivingIndex: z.coerce.number().min(20).max(300).default(100),
  ptoDays: z.coerce.number().min(0).max(60).default(20),
  remoteStipend: z.coerce.number().min(0).default(0),
});
export type OfferComparisonItem = z.infer<typeof OfferComparisonItemSchema>;

export const CompareOffersInputSchema = z.object({
  targetCurrency: CurrencyCodeSchema.default('USD'),
  offers: z.array(OfferComparisonItemSchema).min(1).max(10),
});

// Approximate static FX rates relative to USD for normalized side-by-side comparison
const USD_PER_UNIT: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.74,
  AUD: 0.65,
  SGD: 0.74,
  INR: 0.012,
};

export interface EvaluatedOffer {
  id: string;
  companyName: string;
  roleTitle: string;
  location: string;
  originalCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  totalAnnualCompOriginal: number;
  totalAnnualCompNormalized: number;
  purchasingPowerAdjustedComp: number;
  fourYearTotalValueNormalized: number;
  breakdownNormalized: {
    base: number;
    bonus: number;
    equity: number;
    signingAmortized: number;
    benefitsAndStipend: number;
  };
  rank: number;
}

export function convertCurrency(amount: number, from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return amount;
  const usd = amount * USD_PER_UNIT[from];
  return usd / USD_PER_UNIT[to];
}

export function compareJobOffers(
  offers: readonly OfferComparisonItem[],
  targetCurrency: CurrencyCode = 'USD'
): {
  offers: EvaluatedOffer[];
  bestTotalCompId: string;
  bestPurchasingPowerId: string;
} {
  const evaluated = offers.map((offer) => {
    const signingAmortized = offer.signingBonus / offer.signingVestingYears;
    const benefitsAndStipend = offer.benefitsAnnualValue + offer.remoteStipend;

    const totalOriginal =
      offer.baseSalaryAnnual +
      offer.annualBonus +
      offer.annualEquityValue +
      signingAmortized +
      benefitsAndStipend;

    const baseNorm = Math.round(convertCurrency(offer.baseSalaryAnnual, offer.currency, targetCurrency));
    const bonusNorm = Math.round(convertCurrency(offer.annualBonus, offer.currency, targetCurrency));
    const equityNorm = Math.round(convertCurrency(offer.annualEquityValue, offer.currency, targetCurrency));
    const signingNorm = Math.round(convertCurrency(signingAmortized, offer.currency, targetCurrency));
    const benefitsNorm = Math.round(convertCurrency(benefitsAndStipend, offer.currency, targetCurrency));

    const totalNorm = baseNorm + bonusNorm + equityNorm + signingNorm + benefitsNorm;
    const purchasingPowerAdjustedComp = Math.round((totalNorm * 100) / offer.costOfLivingIndex);
    const fourYearTotalValueNormalized = Math.round(
      (baseNorm + bonusNorm + equityNorm + benefitsNorm) * 4 +
        convertCurrency(offer.signingBonus, offer.currency, targetCurrency)
    );

    return {
      id: offer.id,
      companyName: offer.companyName,
      roleTitle: offer.roleTitle,
      location: offer.location,
      originalCurrency: offer.currency,
      targetCurrency,
      totalAnnualCompOriginal: Math.round(totalOriginal),
      totalAnnualCompNormalized: totalNorm,
      purchasingPowerAdjustedComp,
      fourYearTotalValueNormalized,
      breakdownNormalized: {
        base: baseNorm,
        bonus: bonusNorm,
        equity: equityNorm,
        signingAmortized: signingNorm,
        benefitsAndStipend: benefitsNorm,
      },
      rank: 0,
    };
  });

  evaluated.sort((a, b) => b.purchasingPowerAdjustedComp - a.purchasingPowerAdjustedComp);
  evaluated.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  const bestTotalComp = [...evaluated].sort(
    (a, b) => b.totalAnnualCompNormalized - a.totalAnnualCompNormalized
  )[0]!;
  const bestPpp = evaluated[0]!;

  return {
    offers: evaluated,
    bestTotalCompId: bestTotalComp.id,
    bestPurchasingPowerId: bestPpp.id,
  };
}
