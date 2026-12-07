import {
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildNegotiationPlaybook,
  compareOffersMatrix,
  estimateMarketBenchmark,
  evaluateOfferValuation,
  GEO_ECONOMIC_PROFILES,
  simulateEquityExitScenario,
  SKILL_PREMIUM_WEIGHTS,
} from './salary-insights.engine.js';
import type {
  BenchmarkQuery,
  CreateBenchmarkInput,
  CreateOfferInput,
  EquityScenarioInput,
  EquityScenarioRow,
  GeneratePlaybookInput,
  NegotiationPlaybookRow,
  SalaryBenchmarkRow,
  SalaryOfferRecord,
  SalaryOfferRow,
  UpdateOfferInput,
} from './salary-insights.types.js';

function mapOfferRow(row: SalaryOfferRow): SalaryOfferRecord {
  return {
    id: row.id,
    userId: row.user_id,
    applicationId: row.application_id,
    companyName: row.company_name,
    roleTitle: row.role_title,
    seniority: row.seniority,
    locationCity: row.location_city,
    workMode: row.work_mode,
    currency: row.currency,
    baseSalary: row.base_salary,
    annualBonusTarget: row.annual_bonus_target,
    signOnBonus: row.sign_on_bonus,
    equityGrantTotal: row.equity_grant_total,
    equityType: row.equity_type,
    vestingYears: row.vesting_years,
    vestingSchedulePct: JSON.parse(row.vesting_schedule_json || '[25,25,25,25]') as number[],
    cliffMonths: row.cliff_months,
    annualRefresherEst: row.annual_refresher_est,
    relocationStipend: row.relocation_stipend,
    ptoDays: row.pto_days,
    offerStatus: row.offer_status,
    expirationDate: row.expiration_date,
    year1TotalComp: row.year1_total_comp,
    recurringTotalComp: row.recurring_total_comp,
    fourYearTotalValue: row.four_year_total_value,
    colaAdjustedUsd: row.cola_adjusted_usd,
    marketPercentile: row.market_percentile,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SalaryInsightsService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  private requireOfferRow(principal: AuthPrincipal, id: string): SalaryOfferRow {
    const row = this.db.get<SalaryOfferRow>(
      'SELECT * FROM salary_user_offers_v2 WHERE id = ?;',
      [id]
    );
    if (!row || (principal.role !== 'admin' && row.user_id !== principal.userId)) {
      throw new NotFoundError('SalaryOffer', id);
    }
    return row;
  }

  queryMarketBenchmark(query: BenchmarkQuery) {
    const dbRows = this.db.all<SalaryBenchmarkRow>(
      'SELECT * FROM salary_benchmark_datasets_v2 WHERE LOWER(role_family) = LOWER(?) AND LOWER(seniority) = LOWER(?);',
      [query.roleFamily, query.seniority]
    );
    const skills = (query.skills ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const estimate = estimateMarketBenchmark({
      roleFamily: query.roleFamily,
      seniority: query.seniority,
      locationCity: query.locationCity,
      companyTier: query.companyTier,
      yearsExperience: query.yearsExperience,
      skills,
      targetCurrency: query.targetCurrency,
      dbRows,
    });

    return {
      estimate,
      geoProfiles: GEO_ECONOMIC_PROFILES,
      skillPremiumCatalog: Object.entries(SKILL_PREMIUM_WEIGHTS).map(([code, weight]) => ({
        code,
        premiumPct: Math.round(weight * 1000) / 10,
      })),
    };
  }

  submitBenchmarkDataPoint(principal: AuthPrincipal, input: CreateBenchmarkInput) {
    if (input.baseP25 > input.baseP50 || input.baseP50 > input.baseP75 || input.baseP75 > input.baseP90) {
      throw new ValidationError('Base salary percentiles must be non-decreasing (P25 <= P50 <= P75 <= P90)');
    }
    const now = nowIso();
    const id = generateSortableId('cmp');
    this.db.run(
      `INSERT INTO salary_benchmark_datasets_v2 (
        id, submitted_by_user_id, role_family, role_title, seniority, company_tier,
        location_city, country_code, currency, base_p25, base_p50, base_p75, base_p90,
        total_comp_p25, total_comp_p50, total_comp_p75, total_comp_p90,
        equity_pct_median, sample_size, effective_year, verified, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 2026, 1, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.roleFamily, 80),
        sanitizePlainTextField(input.roleTitle, 160),
        input.seniority,
        input.companyTier,
        sanitizePlainTextField(input.locationCity, 100),
        input.countryCode.toUpperCase(),
        input.currency.toUpperCase(),
        input.baseP25,
        input.baseP50,
        input.baseP75,
        input.baseP90,
        input.totalCompP25,
        input.totalCompP50,
        input.totalCompP75,
        input.totalCompP90,
        input.equityPctMedian,
        input.sampleSize,
        now,
        now,
      ]
    );
    return this.db.get<SalaryBenchmarkRow>(
      'SELECT * FROM salary_benchmark_datasets_v2 WHERE id = ?;',
      [id]
    );
  }

  createOffer(principal: AuthPrincipal, input: CreateOfferInput): SalaryOfferRecord {
    const vestSum = input.vestingSchedulePct.reduce((s, v) => s + v, 0);
    if (Math.abs(vestSum - 100) > 1) {
      throw new ValidationError('vestingSchedulePct must sum to 100%');
    }

    const now = nowIso();
    const id = generateSortableId('cmp');
    const valuation = evaluateOfferValuation({
      baseSalary: input.baseSalary,
      annualBonusTarget: input.annualBonusTarget,
      signOnBonus: input.signOnBonus,
      equityGrantTotal: input.equityGrantTotal,
      vestingSchedulePct: input.vestingSchedulePct,
      annualRefresherEst: input.annualRefresherEst,
      relocationStipend: input.relocationStipend,
      currency: input.currency,
      locationCity: input.locationCity,
      seniority: input.seniority,
    });

    this.db.run(
      `INSERT INTO salary_user_offers_v2 (
        id, user_id, application_id, company_name, role_title, seniority,
        location_city, work_mode, currency, base_salary, annual_bonus_target,
        sign_on_bonus, equity_grant_total, equity_type, vesting_years,
        vesting_schedule_json, cliff_months, annual_refresher_est, relocation_stipend,
        pto_days, offer_status, expiration_date, year1_total_comp, recurring_total_comp,
        four_year_total_value, cola_adjusted_usd, market_percentile, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        input.applicationId ?? null,
        sanitizePlainTextField(input.companyName, 160),
        sanitizePlainTextField(input.roleTitle, 160),
        sanitizePlainTextField(input.seniority, 40),
        sanitizePlainTextField(input.locationCity, 100),
        input.workMode,
        input.currency.toUpperCase(),
        input.baseSalary,
        input.annualBonusTarget,
        input.signOnBonus,
        input.equityGrantTotal,
        input.equityType,
        input.vestingYears,
        JSON.stringify(input.vestingSchedulePct),
        input.cliffMonths,
        input.annualRefresherEst,
        input.relocationStipend,
        input.ptoDays,
        input.offerStatus,
        input.expirationDate ?? null,
        valuation.year1TotalComp,
        valuation.recurringTotalComp,
        valuation.fourYearTotalValue,
        valuation.colaAdjustedUsd,
        valuation.marketPercentile,
        sanitizePlainTextField(input.notes, 4000),
        now,
        now,
      ]
    );

    return mapOfferRow(this.requireOfferRow(principal, id));
  }

  listOffers(principal: AuthPrincipal): SalaryOfferRecord[] {
    const rows =
      principal.role === 'admin'
        ? this.db.all<SalaryOfferRow>('SELECT * FROM salary_user_offers_v2 ORDER BY updated_at DESC;')
        : this.db.all<SalaryOfferRow>(
            'SELECT * FROM salary_user_offers_v2 WHERE user_id = ? ORDER BY updated_at DESC;',
            [principal.userId]
          );
    return rows.map(mapOfferRow);
  }

  updateOffer(principal: AuthPrincipal, id: string, input: UpdateOfferInput): SalaryOfferRecord {
    const existing = mapOfferRow(this.requireOfferRow(principal, id));
    const merged: CreateOfferInput = {
      applicationId: input.applicationId ?? existing.applicationId ?? undefined,
      companyName: input.companyName ?? existing.companyName,
      roleTitle: input.roleTitle ?? existing.roleTitle,
      seniority: input.seniority ?? existing.seniority,
      locationCity: input.locationCity ?? existing.locationCity,
      workMode: input.workMode ?? existing.workMode,
      currency: input.currency ?? existing.currency,
      baseSalary: input.baseSalary ?? existing.baseSalary,
      annualBonusTarget: input.annualBonusTarget ?? existing.annualBonusTarget,
      signOnBonus: input.signOnBonus ?? existing.signOnBonus,
      equityGrantTotal: input.equityGrantTotal ?? existing.equityGrantTotal,
      equityType: input.equityType ?? existing.equityType,
      vestingYears: input.vestingYears ?? existing.vestingYears,
      vestingSchedulePct: input.vestingSchedulePct ?? existing.vestingSchedulePct,
      cliffMonths: input.cliffMonths ?? existing.cliffMonths,
      annualRefresherEst: input.annualRefresherEst ?? existing.annualRefresherEst,
      relocationStipend: input.relocationStipend ?? existing.relocationStipend,
      ptoDays: input.ptoDays ?? existing.ptoDays,
      offerStatus: input.offerStatus ?? existing.offerStatus,
      expirationDate: input.expirationDate ?? existing.expirationDate ?? undefined,
      notes: input.notes ?? existing.notes,
    };

    const valuation = evaluateOfferValuation({
      baseSalary: merged.baseSalary,
      annualBonusTarget: merged.annualBonusTarget,
      signOnBonus: merged.signOnBonus,
      equityGrantTotal: merged.equityGrantTotal,
      vestingSchedulePct: merged.vestingSchedulePct,
      annualRefresherEst: merged.annualRefresherEst,
      relocationStipend: merged.relocationStipend,
      currency: merged.currency,
      locationCity: merged.locationCity,
      seniority: merged.seniority,
    });

    const now = nowIso();
    this.db.run(
      `UPDATE salary_user_offers_v2 SET
        company_name = ?, role_title = ?, seniority = ?, location_city = ?,
        work_mode = ?, currency = ?, base_salary = ?, annual_bonus_target = ?,
        sign_on_bonus = ?, equity_grant_total = ?, equity_type = ?, vesting_years = ?,
        vesting_schedule_json = ?, cliff_months = ?, annual_refresher_est = ?,
        relocation_stipend = ?, pto_days = ?, offer_status = ?, expiration_date = ?,
        year1_total_comp = ?, recurring_total_comp = ?, four_year_total_value = ?,
        cola_adjusted_usd = ?, market_percentile = ?, notes = ?, updated_at = ?
      WHERE id = ?;`,
      [
        sanitizePlainTextField(merged.companyName, 160),
        sanitizePlainTextField(merged.roleTitle, 160),
        sanitizePlainTextField(merged.seniority, 40),
        sanitizePlainTextField(merged.locationCity, 100),
        merged.workMode,
        merged.currency.toUpperCase(),
        merged.baseSalary,
        merged.annualBonusTarget,
        merged.signOnBonus,
        merged.equityGrantTotal,
        merged.equityType,
        merged.vestingYears,
        JSON.stringify(merged.vestingSchedulePct),
        merged.cliffMonths,
        merged.annualRefresherEst,
        merged.relocationStipend,
        merged.ptoDays,
        merged.offerStatus,
        merged.expirationDate ?? null,
        valuation.year1TotalComp,
        valuation.recurringTotalComp,
        valuation.fourYearTotalValue,
        valuation.colaAdjustedUsd,
        valuation.marketPercentile,
        sanitizePlainTextField(merged.notes, 4000),
        now,
        id,
      ]
    );

    return mapOfferRow(this.requireOfferRow(principal, id));
  }

  deleteOffer(principal: AuthPrincipal, id: string): void {
    this.requireOfferRow(principal, id);
    this.db.run('DELETE FROM salary_user_offers_v2 WHERE id = ?;', [id]);
  }

  runEquityScenario(principal: AuthPrincipal, offerId: string, input: EquityScenarioInput) {
    const offer = mapOfferRow(this.requireOfferRow(principal, offerId));
    const sim = simulateEquityExitScenario(offer, input);
    const id = generateSortableId('evt');
    const now = nowIso();

    this.db.run(
      `INSERT INTO salary_equity_scenarios_v2 (
        id, offer_id, user_id, scenario_name, exit_multiple, annual_dilution_pct,
        strike_price, fmv_price, effective_tax_rate_pct, discount_rate_pct,
        projected_gross_equity_usd, projected_net_equity_usd, npv_total_comp_4yr_usd, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        offerId,
        principal.userId,
        sanitizePlainTextField(input.scenarioName, 120),
        input.exitMultiple,
        input.annualDilutionPct,
        input.strikePrice,
        input.fmvPrice,
        input.effectiveTaxRatePct,
        input.discountRatePct,
        sim.projectedGrossEquityUsd,
        sim.projectedNetEquityUsd,
        sim.npvTotalComp4YrUsd,
        now,
      ]
    );

    return {
      scenario: this.db.get<EquityScenarioRow>(
        'SELECT * FROM salary_equity_scenarios_v2 WHERE id = ?;',
        [id]
      ),
      optionSpreadMultiplier: sim.optionSpreadMultiplier,
    };
  }

  generateNegotiationPlaybook(
    principal: AuthPrincipal,
    offerId: string,
    input: GeneratePlaybookInput
  ) {
    const offer = mapOfferRow(this.requireOfferRow(principal, offerId));
    const plan = buildNegotiationPlaybook({
      offer,
      competingOffersCount: input.competingOffersCount,
      yearsExperience: input.yearsExperience,
      prioritizeComponent: input.prioritizeComponent,
      candidateNotes: sanitizePlainTextField(input.candidateNotes, 2000),
    });

    const id = generateSortableId('nte');
    const now = nowIso();
    this.db.run(
      `INSERT INTO salary_negotiation_playbooks_v2 (
        id, offer_id, user_id, leverage_score, competing_offers_count,
        target_base_ask, target_equity_ask, target_sign_on_ask, walk_away_floor,
        talking_points_json, email_draft_markdown, outcome_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?);`,
      [
        id,
        offerId,
        principal.userId,
        plan.leverageScore,
        input.competingOffersCount,
        plan.targetBaseAsk,
        plan.targetEquityAsk,
        plan.targetSignOnAsk,
        plan.walkAwayFloor,
        JSON.stringify(plan.talkingPoints),
        plan.emailDraftMarkdown,
        now,
        now,
      ]
    );

    return {
      playbook: this.db.get<NegotiationPlaybookRow>(
        'SELECT * FROM salary_negotiation_playbooks_v2 WHERE id = ?;',
        [id]
      ),
      talkingPoints: plan.talkingPoints,
    };
  }

  compareUserOffers(principal: AuthPrincipal) {
    const offers = this.listOffers(principal);
    const scenariosByOffer = new Map<string, EquityScenarioRow[]>();
    if (offers.length > 0) {
      const placeholders = offers.map(() => '?').join(', ');
      const scenarioRows = this.db.all<EquityScenarioRow>(
        `SELECT * FROM salary_equity_scenarios_v2 WHERE offer_id IN (${placeholders});`,
        offers.map((o) => o.id)
      );
      for (const s of scenarioRows) {
        const list = scenariosByOffer.get(s.offer_id) ?? [];
        list.push(s);
        scenariosByOffer.set(s.offer_id, list);
      }
    }

    const ranking = compareOffersMatrix(offers, scenariosByOffer);
    return {
      offersCount: offers.length,
      ranking,
      geoProfiles: GEO_ECONOMIC_PROFILES,
    };
  }

  exportOffersCsv(principal: AuthPrincipal): string {
    const offers = this.listOffers(principal);
    const header =
      'offer_id,company_name,role_title,seniority,location_city,currency,base_salary,annual_bonus,sign_on_bonus,equity_total,year1_tc,recurring_tc,four_year_total,cola_adjusted_usd,market_percentile,status';
    const esc = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') ? `"${s.replaceAll('"', '""')}"` : s;
    };
    const lines = offers.map((o) =>
      [
        o.id,
        o.companyName,
        o.roleTitle,
        o.seniority,
        o.locationCity,
        o.currency,
        o.baseSalary,
        o.annualBonusTarget,
        o.signOnBonus,
        o.equityGrantTotal,
        o.year1TotalComp,
        o.recurringTotalComp,
        o.fourYearTotalValue,
        o.colaAdjustedUsd,
        o.marketPercentile,
        o.offerStatus,
      ]
        .map(esc)
        .join(',')
    );
    return [header, ...lines].join('\n');
  }
}
