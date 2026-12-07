export type PayPeriod = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'annual';

export interface CurrencyMetadata {
  code: string;
  symbol: string;
  name: string;
  usdPerUnit: number; // baseline FX reference rate
  decimals: number;
}

export const CURRENCY_TABLE: Record<string, CurrencyMetadata> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', usdPerUnit: 1.0, decimals: 0 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', usdPerUnit: 1.08, decimals: 0 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', usdPerUnit: 1.27, decimals: 0 },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', usdPerUnit: 0.012, decimals: 0 },
  CAD: { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', usdPerUnit: 0.73, decimals: 0 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', usdPerUnit: 0.66, decimals: 0 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', usdPerUnit: 0.74, decimals: 0 },
  CHF: { code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc', usdPerUnit: 1.13, decimals: 0 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', usdPerUnit: 0.0065, decimals: 0 },
  SEK: { code: 'SEK', symbol: 'kr ', name: 'Swedish Krona', usdPerUnit: 0.095, decimals: 0 },
  NOK: { code: 'NOK', symbol: 'kr ', name: 'Norwegian Krone', usdPerUnit: 0.093, decimals: 0 },
  DKK: { code: 'DKK', symbol: 'kr ', name: 'Danish Krone', usdPerUnit: 0.145, decimals: 0 },
  PLN: { code: 'PLN', symbol: 'zł ', name: 'Polish Zloty', usdPerUnit: 0.25, decimals: 0 },
  AED: { code: 'AED', symbol: 'AED ', name: 'UAE Dirham', usdPerUnit: 0.272, decimals: 0 },
  ILS: { code: 'ILS', symbol: '₪', name: 'Israeli Shekel', usdPerUnit: 0.27, decimals: 0 },
  BRL: { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', usdPerUnit: 0.18, decimals: 0 },
  MXN: { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', usdPerUnit: 0.055, decimals: 0 },
  KRW: { code: 'KRW', symbol: '₩', name: 'South Korean Won', usdPerUnit: 0.00073, decimals: 0 },
  HKD: { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', usdPerUnit: 0.128, decimals: 0 },
  NZD: { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', usdPerUnit: 0.61, decimals: 0 },
  ZAR: { code: 'ZAR', symbol: 'R ', name: 'South African Rand', usdPerUnit: 0.055, decimals: 0 },
};

const PERIOD_MULTIPLIERS: Record<PayPeriod, number> = {
  hourly: 2080,
  daily: 260,
  weekly: 52,
  monthly: 12,
  annual: 1,
};

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  customUsdRates?: Record<string, number>,
): number {
  const fromCode = fromCurrency.trim().toUpperCase();
  const toCode = toCurrency.trim().toUpperCase();
  if (fromCode === toCode) return Math.round(amount * 100) / 100;

  const fromRate = customUsdRates?.[fromCode] ?? CURRENCY_TABLE[fromCode]?.usdPerUnit;
  const toRate = customUsdRates?.[toCode] ?? CURRENCY_TABLE[toCode]?.usdPerUnit;

  if (!fromRate || !toRate) {
    throw new Error(`Unsupported currency pair: ${fromCode} -> ${toCode}`);
  }

  const usdAmount = amount * fromRate;
  return Math.round((usdAmount / toRate) * 100) / 100;
}

export function annualizeCompensation(amount: number, period: PayPeriod): number {
  if (amount < 0) return 0;
  return Math.round(amount * PERIOD_MULTIPLIERS[period]);
}

export interface TotalCompInput {
  baseSalary: number;
  currency?: string;
  targetBonusPct?: number;
  annualBonusFlat?: number;
  totalEquityGrant?: number;
  vestingYears?: number;
  signOnBonus?: number;
  amortizeSignOnYears?: number;
}

export interface TotalCompBreakdown {
  currency: string;
  baseSalary: number;
  annualBonus: number;
  annualEquity: number;
  yearOneTotalComp: number;
  recurringTotalComp: number;
  fourYearTotalValue: number;
  usdEquivalentRecurring: number;
}

export function computeTotalCompBreakdown(input: TotalCompInput): TotalCompBreakdown {
  const currency = (input.currency ?? 'USD').toUpperCase();
  const baseSalary = Math.max(0, Math.round(input.baseSalary));
  const annualBonus = Math.round(
    (input.annualBonusFlat ?? 0) + baseSalary * ((input.targetBonusPct ?? 0) / 100),
  );
  const vestingYears = Math.max(1, input.vestingYears ?? 4);
  const annualEquity = Math.round((input.totalEquityGrant ?? 0) / vestingYears);
  const signOn = Math.max(0, Math.round(input.signOnBonus ?? 0));

  const recurringTotalComp = baseSalary + annualBonus + annualEquity;
  const yearOneTotalComp = recurringTotalComp + signOn;
  const fourYearTotalValue = recurringTotalComp * 4 + signOn;
  const usdEquivalentRecurring = Math.round(convertCurrency(recurringTotalComp, currency, 'USD'));

  return {
    currency,
    baseSalary,
    annualBonus,
    annualEquity,
    yearOneTotalComp,
    recurringTotalComp,
    fourYearTotalValue,
    usdEquivalentRecurring,
  };
}

export function formatCurrencyAmount(amount: number, currency = 'USD', compact = false): string {
  const code = currency.toUpperCase();
  const meta = CURRENCY_TABLE[code];
  const symbol = meta?.symbol ?? `${code} `;

  if (compact) {
    if (code === 'INR' && Math.abs(amount) >= 100000) {
      const lakhs = amount / 100000;
      return `${symbol}${lakhs.toFixed(lakhs >= 10 ? 1 : 2)}L`;
    }
    if (Math.abs(amount) >= 1_000_000) {
      return `${symbol}${(amount / 1_000_000).toFixed(2)}M`;
    }
    if (Math.abs(amount) >= 1_000) {
      return `${symbol}${(amount / 1_000).toFixed(1)}k`;
    }
  }

  return `${symbol}${Math.round(amount).toLocaleString('en-US')}`;
}

export interface ParsedSalaryRange {
  min: number;
  max: number;
  currency: string;
  period: PayPeriod;
}

export function parseSalaryRangeString(raw: string): ParsedSalaryRange | null {
  const text = raw.trim();
  if (!text) return null;

  let currency = 'USD';
  if (/₹|\binr\b|\blpa\b|\blakh/i.test(text)) currency = 'INR';
  else if (/€|\beur\b/i.test(text)) currency = 'EUR';
  else if (/£|\bgbp\b/i.test(text)) currency = 'GBP';
  else if (/\bcad\b|ca\$/i.test(text)) currency = 'CAD';
  else if (/\bsgd\b|s\$/i.test(text)) currency = 'SGD';
  else if (/\baud\b|a\$/i.test(text)) currency = 'AUD';

  let period: PayPeriod = 'annual';
  if (/\/\s*(hr|hour)|per\s*hour/i.test(text)) period = 'hourly';
  else if (/\/\s*(mo|month)|per\s*month/i.test(text)) period = 'monthly';
  else if (/\/\s*(wk|week)|per\s*week/i.test(text)) period = 'weekly';

  const matches = Array.from(text.matchAll(/(\d+(?:[.,]\d+)?)\s*(k|m|lpa|lakhs?|cr)?/gi));
  const rawNums = matches.map((m) => ({
    num: Number(m[1]!.replaceAll(',', '')),
    unit: (m[2] ?? '').toLowerCase(),
  }));

  const sharedTrailingUnit = rawNums.length >= 2 && !rawNums[0]!.unit ? rawNums[rawNums.length - 1]!.unit : '';
  const values: number[] = [];

  for (const entry of rawNums) {
    if (Number.isNaN(entry.num)) continue;
    const unit = entry.unit || sharedTrailingUnit;
    if (unit === 'k') values.push(Math.round(entry.num * 1_000));
    else if (unit === 'm') values.push(Math.round(entry.num * 1_000_000));
    else if (unit.startsWith('l')) values.push(Math.round(entry.num * 100_000));
    else if (unit === 'cr') values.push(Math.round(entry.num * 10_000_000));
    else values.push(Math.round(entry.num));
  }

  if (values.length === 0) return null;
  const min = values[0]!;
  const max = values[1] ?? min;
  return {
    min: Math.min(min, max),
    max: Math.max(min, max),
    currency,
    period,
  };
}
