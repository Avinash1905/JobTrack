import { z } from 'zod';

export const EquityTypeSchema = z.enum(['rsu', 'iso', 'nso', 'cash_ltip', 'none']);
export type EquityType = z.infer<typeof EquityTypeSchema>;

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

export const BenchmarkQuerySchema = z.object({
  roleFamily: z.string().default('engineering'),
  seniority: z.string().default('senior'),
  locationCity: z.string().default('San Francisco'),
  companyTier: CompanyTierSchema.default('public_tech'),
  yearsExperience: z.coerce.number().min(0).max(40).default(5),
  skills: z.string().optional(),
  targetCurrency: z.string().trim().length(3).default('USD'),
});
export type BenchmarkQuery = z.infer<typeof BenchmarkQuerySchema>;

export const CreateBenchmarkInputSchema = z.object({
  roleFamily: z.string().trim().min(2).max(80),
  roleTitle: z.string().trim().min(2).max(160),
  seniority: z.enum(['intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive']),
  companyTier: CompanyTierSchema.default('tier_1'),
  locationCity: z.string().trim().min(2).max(100),
  countryCode: z.string().trim().length(2).default('US'),
  currency: z.string().trim().length(3).default('USD'),
  baseP25: z.coerce.number().positive(),
  baseP50: z.coerce.number().positive(),
  baseP75: z.coerce.number().positive(),
  baseP90: z.coerce.number().positive(),
  totalCompP25: z.coerce.number().positive(),
  totalCompP50: z.coerce.number().positive(),
  totalCompP75: z.coerce.number().positive(),
  totalCompP90: z.coerce.number().positive(),
  equityPctMedian: z.coerce.number().min(0).max(90).default(20),
  sampleSize: z.coerce.number().int().min(1).max(100000).default(1),
});
export type CreateBenchmarkInput = z.infer<typeof CreateBenchmarkInputSchema>;

export const CreateOfferInputSchema = z.object({
  applicationId: z.string().optional(),
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(2).max(160),
  seniority: z.string().trim().min(2).max(40).default('senior'),
  locationCity: z.string().trim().min(2).max(100).default('Remote'),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).default('remote'),
  currency: z.string().trim().length(3).default('USD'),
  baseSalary: z.coerce.number().min(0),
  annualBonusTarget: z.coerce.number().min(0).default(0),
  signOnBonus: z.coerce.number().min(0).default(0),
  equityGrantTotal: z.coerce.number().min(0).default(0),
  equityType: EquityTypeSchema.default('rsu'),
  vestingYears: z.coerce.number().int().min(1).max(6).default(4),
  vestingSchedulePct: z.array(z.coerce.number().min(0).max(100)).length(4).default([25, 25, 25, 25]),
  cliffMonths: z.coerce.number().int().min(0).max(24).default(12),
  annualRefresherEst: z.coerce.number().min(0).default(0),
  relocationStipend: z.coerce.number().min(0).default(0),
  ptoDays: z.coerce.number().int().min(0).max(60).default(20),
  offerStatus: OfferStatusSchema.default('evaluating'),
  expirationDate: z.string().optional(),
  notes: z.string().max(4000).default(''),
});
export type CreateOfferInput = z.infer<typeof CreateOfferInputSchema>;

export const UpdateOfferInputSchema = CreateOfferInputSchema.partial();
export type UpdateOfferInput = z.infer<typeof UpdateOfferInputSchema>;

export const EquityScenarioInputSchema = z.object({
  scenarioName: z.string().trim().min(2).max(120),
  exitMultiple: z.coerce.number().min(0.1).max(25).default(1.5),
  annualDilutionPct: z.coerce.number().min(0).max(30).default(4.0),
  strikePrice: z.coerce.number().min(0).default(0),
  fmvPrice: z.coerce.number().min(0).default(10),
  effectiveTaxRatePct: z.coerce.number().min(0).max(65).default(32),
  discountRatePct: z.coerce.number().min(0).max(25).default(7),
});
export type EquityScenarioInput = z.infer<typeof EquityScenarioInputSchema>;

export const GeneratePlaybookInputSchema = z.object({
  competingOffersCount: z.coerce.number().int().min(0).max(20).default(1),
  yearsExperience: z.coerce.number().min(0).max(40).default(5),
  prioritizeComponent: z.enum(['balanced', 'base', 'equity', 'sign_on']).default('balanced'),
  candidateNotes: z.string().max(2000).default(''),
});
export type GeneratePlaybookInput = z.infer<typeof GeneratePlaybookInputSchema>;

export interface SalaryBenchmarkRow {
  id: string;
  submitted_by_user_id: string | null;
  role_family: string;
  role_title: string;
  seniority: string;
  company_tier: CompanyTier;
  location_city: string;
  country_code: string;
  currency: string;
  base_p25: number;
  base_p50: number;
  base_p75: number;
  base_p90: number;
  total_comp_p25: number;
  total_comp_p50: number;
  total_comp_p75: number;
  total_comp_p90: number;
  equity_pct_median: number;
  sample_size: number;
  effective_year: number;
  verified: number;
  created_at: string;
  updated_at: string;
}

export interface SalaryOfferRow {
  id: string;
  user_id: string;
  application_id: string | null;
  company_name: string;
  role_title: string;
  seniority: string;
  location_city: string;
  work_mode: 'remote' | 'hybrid' | 'onsite';
  currency: string;
  base_salary: number;
  annual_bonus_target: number;
  sign_on_bonus: number;
  equity_grant_total: number;
  equity_type: EquityType;
  vesting_years: number;
  vesting_schedule_json: string;
  cliff_months: number;
  annual_refresher_est: number;
  relocation_stipend: number;
  pto_days: number;
  offer_status: OfferStatus;
  expiration_date: string | null;
  year1_total_comp: number;
  recurring_total_comp: number;
  four_year_total_value: number;
  cola_adjusted_usd: number;
  market_percentile: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface EquityScenarioRow {
  id: string;
  offer_id: string;
  user_id: string;
  scenario_name: string;
  exit_multiple: number;
  annual_dilution_pct: number;
  strike_price: number;
  fmv_price: number;
  effective_tax_rate_pct: number;
  discount_rate_pct: number;
  projected_gross_equity_usd: number;
  projected_net_equity_usd: number;
  npv_total_comp_4yr_usd: number;
  created_at: string;
}

export interface NegotiationPlaybookRow {
  id: string;
  offer_id: string;
  user_id: string;
  leverage_score: number;
  competing_offers_count: number;
  target_base_ask: number;
  target_equity_ask: number;
  target_sign_on_ask: number;
  walk_away_floor: number;
  talking_points_json: string;
  email_draft_markdown: string;
  outcome_status: 'draft' | 'sent' | 'counter_received' | 'closed_won' | 'closed_flat';
  created_at: string;
  updated_at: string;
}

export interface SalaryOfferRecord {
  id: string;
  userId: string;
  applicationId: string | null;
  companyName: string;
  roleTitle: string;
  seniority: string;
  locationCity: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  currency: string;
  baseSalary: number;
  annualBonusTarget: number;
  signOnBonus: number;
  equityGrantTotal: number;
  equityType: EquityType;
  vestingYears: number;
  vestingSchedulePct: number[];
  cliffMonths: number;
  annualRefresherEst: number;
  relocationStipend: number;
  ptoDays: number;
  offerStatus: OfferStatus;
  expirationDate: string | null;
  year1TotalComp: number;
  recurringTotalComp: number;
  fourYearTotalValue: number;
  colaAdjustedUsd: number;
  marketPercentile: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}
