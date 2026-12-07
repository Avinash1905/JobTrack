"""Statistical compensation benchmarker, equity NPV simulator, COLA normalizer, and negotiation recommender."""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional, Sequence, Tuple


@dataclass(frozen=True)
class RoleCompBand:
    role_family: str
    seniority: str
    base_p25_usd: float
    base_p50_usd: float
    base_p75_usd: float
    base_p90_usd: float
    equity_ratio_p50: float
    bonus_pct_p50: float


ROLE_BENCHMARK_TABLE: Dict[Tuple[str, str], RoleCompBand] = {
    ("engineering", "entry"): RoleCompBand("engineering", "entry", 112000, 128000, 146000, 165000, 0.16, 0.08),
    ("engineering", "mid"): RoleCompBand("engineering", "mid", 140000, 162000, 184000, 205000, 0.28, 0.10),
    ("engineering", "senior"): RoleCompBand("engineering", "senior", 174000, 196000, 220000, 245000, 0.48, 0.14),
    ("engineering", "staff"): RoleCompBand("engineering", "staff", 208000, 235000, 265000, 295000, 0.85, 0.18),
    ("engineering", "principal"): RoleCompBand("engineering", "principal", 240000, 272000, 308000, 345000, 1.20, 0.22),
    ("data_ml", "mid"): RoleCompBand("data_ml", "mid", 150000, 174000, 198000, 222000, 0.32, 0.12),
    ("data_ml", "senior"): RoleCompBand("data_ml", "senior", 188000, 215000, 244000, 276000, 0.56, 0.15),
    ("data_ml", "staff"): RoleCompBand("data_ml", "staff", 225000, 258000, 292000, 330000, 0.98, 0.20),
    ("product", "mid"): RoleCompBand("product", "mid", 138000, 158000, 178000, 198000, 0.25, 0.12),
    ("product", "senior"): RoleCompBand("product", "senior", 172000, 194000, 218000, 242000, 0.44, 0.15),
    ("design", "mid"): RoleCompBand("design", "mid", 128000, 146000, 166000, 185000, 0.22, 0.10),
    ("design", "senior"): RoleCompBand("design", "senior", 160000, 182000, 205000, 228000, 0.38, 0.12),
}


@dataclass(frozen=True)
class GeoPayProfile:
    city: str
    country_code: str
    currency: str
    pay_multiplier: float
    cola_index: float
    effective_tax_pct: float
    fx_to_usd: float


GEO_PAY_PROFILES: Dict[str, GeoPayProfile] = {
    "san francisco": GeoPayProfile("San Francisco", "US", "USD", 1.08, 152.0, 34.5, 1.0),
    "new york": GeoPayProfile("New York", "US", "USD", 1.06, 148.0, 35.0, 1.0),
    "seattle": GeoPayProfile("Seattle", "US", "USD", 1.02, 131.0, 26.5, 1.0),
    "austin": GeoPayProfile("Austin", "US", "USD", 0.92, 109.0, 25.0, 1.0),
    "remote": GeoPayProfile("Remote", "US", "USD", 0.94, 100.0, 28.0, 1.0),
    "london": GeoPayProfile("London", "GB", "GBP", 0.78, 128.0, 33.0, 1.27),
    "toronto": GeoPayProfile("Toronto", "CA", "CAD", 0.74, 108.0, 32.0, 0.73),
    "berlin": GeoPayProfile("Berlin", "DE", "EUR", 0.68, 96.0, 39.0, 1.08),
    "zurich": GeoPayProfile("Zurich", "CH", "CHF", 1.04, 162.0, 21.0, 1.13),
    "singapore": GeoPayProfile("Singapore", "SG", "SGD", 0.81, 132.0, 14.5, 0.74),
    "bengaluru": GeoPayProfile("Bengaluru", "IN", "INR", 0.34, 38.0, 26.0, 0.012),
    "sydney": GeoPayProfile("Sydney", "AU", "AUD", 0.75, 121.0, 31.0, 0.66),
}


COMPANY_TIER_SCALE: Dict[str, Tuple[float, float]] = {
    "startup_seed": (0.84, 1.35),
    "growth_series_b": (0.96, 1.15),
    "public_tech": (1.05, 1.25),
    "tier_1": (1.08, 1.35),
    "enterprise": (0.94, 0.72),
    "nonprofit": (0.78, 0.0),
}


SKILL_SCARCITY_UPLIFT: Dict[str, float] = {
    "llm_inference": 0.125,
    "distributed_systems": 0.085,
    "security_appsec": 0.080,
    "rust": 0.075,
    "kubernetes": 0.060,
    "data_platform": 0.055,
    "go": 0.050,
    "typescript_react": 0.040,
    "python": 0.040,
}


@dataclass
class OfferPackageInput:
    company_name: str
    role_title: str
    role_family: str = "engineering"
    seniority: str = "senior"
    location_city: str = "San Francisco"
    currency: str = "USD"
    base_salary: float = 190000.0
    annual_bonus_target: float = 22000.0
    sign_on_bonus: float = 25000.0
    equity_grant_total: float = 240000.0
    equity_type: str = "rsu"
    vesting_schedule_pct: List[float] = field(default_factory=lambda: [25.0, 25.0, 25.0, 25.0])
    annual_refresher_est: float = 20000.0
    company_tier: str = "public_tech"


@dataclass
class EquitySimulationParams:
    exit_multiple: float = 1.5
    annual_dilution_pct: float = 4.0
    strike_price: float = 0.0
    fmv_price: float = 10.0
    effective_tax_rate_pct: Optional[float] = None
    discount_rate_pct: float = 7.0


def resolve_geo_profile(city: str) -> GeoPayProfile:
    key = city.strip().lower()
    if key in GEO_PAY_PROFILES:
        return GEO_PAY_PROFILES[key]
    for name, prof in GEO_PAY_PROFILES.items():
        if name in key:
            return prof
    return GEO_PAY_PROFILES["remote"]


def weighted_quantile(values: Sequence[float], weights: Sequence[float], quantile: float) -> float:
    """Compute weighted quantile over unsorted numeric samples."""
    if not values:
        return 0.0
    paired = sorted(zip(values, weights), key=lambda p: p[0])
    total_w = sum(max(0.0, w) for _, w in paired)
    if total_w <= 0:
        idx = min(len(paired) - 1, max(0, int(round((len(paired) - 1) * quantile))))
        return round(paired[idx][0], 2)

    target = quantile * total_w
    cumulative = 0.0
    for idx, (val, w) in enumerate(paired):
        cumulative += max(0.0, w)
        if cumulative >= target:
            if idx == 0:
                return round(val, 2)
            prev_val = paired[idx - 1][0]
            prev_cum = cumulative - max(0.0, w)
            frac = (target - prev_cum) / max(1e-9, cumulative - prev_cum)
            return round(prev_val + frac * (val - prev_val), 2)
    return round(paired[-1][0], 2)


def compute_skill_uplift(skills: Sequence[str]) -> Tuple[float, Dict[str, float]]:
    seen = set()
    breakdown: Dict[str, float] = {}
    total = 0.0
    for skill in skills:
        norm = skill.strip().lower().replace("-", "_").replace(" ", "_")
        if not norm or norm in seen:
            continue
        seen.add(norm)
        uplift = SKILL_SCARCITY_UPLIFT.get(norm, 0.0)
        if uplift > 0:
            breakdown[norm] = round(uplift * 100, 1)
            total += uplift
    return min(0.28, round(total, 4)), breakdown


def estimate_market_compensation_band(
    role_family: str,
    seniority: str,
    location_city: str = "San Francisco",
    company_tier: str = "public_tech",
    years_experience: float = 5.0,
    skills: Optional[Sequence[str]] = None,
    target_currency: Optional[str] = None,
) -> Dict[str, Any]:
    """Estimate P10/P25/P50/P75/P90 base and total compensation in local or target currency."""
    band = ROLE_BENCHMARK_TABLE.get(
        (role_family.strip().lower(), seniority.strip().lower()),
        ROLE_BENCHMARK_TABLE[("engineering", "senior")],
    )
    geo = resolve_geo_profile(location_city)
    base_mult, eq_mult = COMPANY_TIER_SCALE.get(company_tier.lower(), (1.0, 1.0))

    skill_uplift, skill_breakdown = compute_skill_uplift(skills or [])
    exp_uplift = min(0.18, max(0.0, years_experience - 3.0) * 0.015)
    total_uplift = 1.0 + skill_uplift + exp_uplift

    base_p25_usd = band.base_p25_usd * geo.pay_multiplier * base_mult * total_uplift
    base_p50_usd = band.base_p50_usd * geo.pay_multiplier * base_mult * total_uplift
    base_p75_usd = band.base_p75_usd * geo.pay_multiplier * base_mult * total_uplift
    base_p90_usd = band.base_p90_usd * geo.pay_multiplier * base_mult * total_uplift
    base_p10_usd = base_p25_usd * 0.88

    tc_ratio = 1.0 + band.equity_ratio_p50 * eq_mult + band.bonus_pct_p50
    tc_p10_usd = base_p10_usd * tc_ratio * 0.90
    tc_p25_usd = base_p25_usd * tc_ratio * 0.94
    tc_p50_usd = base_p50_usd * tc_ratio
    tc_p75_usd = base_p75_usd * tc_ratio * 1.07
    tc_p90_usd = base_p90_usd * tc_ratio * 1.14

    out_currency = (target_currency or geo.currency).upper()
    fx_out = geo.fx_to_usd if out_currency == geo.currency else 1.0
    if out_currency != geo.currency:
        for prof in GEO_PAY_PROFILES.values():
            if prof.currency == out_currency:
                fx_out = prof.fx_to_usd
                break

    def convert(usd_val: float) -> int:
        return int(round(usd_val / max(1e-6, fx_out), -2))

    real_purchasing_power_usd = round(
        tc_p50_usd * (1.0 - geo.effective_tax_pct / 100.0) * (100.0 / max(20.0, geo.cola_index)),
        2,
    )

    return {
        "role_family": band.role_family,
        "seniority": band.seniority,
        "location_city": geo.city,
        "company_tier": company_tier,
        "currency": out_currency,
        "cola_index": geo.cola_index,
        "effective_tax_pct": geo.effective_tax_pct,
        "skill_uplift_pct": round(skill_uplift * 100, 1),
        "skill_breakdown_pct": skill_breakdown,
        "experience_uplift_pct": round(exp_uplift * 100, 1),
        "base": {
            "p10": convert(base_p10_usd),
            "p25": convert(base_p25_usd),
            "p50": convert(base_p50_usd),
            "p75": convert(base_p75_usd),
            "p90": convert(base_p90_usd),
        },
        "total_comp": {
            "p10": convert(tc_p10_usd),
            "p25": convert(tc_p25_usd),
            "p50": convert(tc_p50_usd),
            "p75": convert(tc_p75_usd),
            "p90": convert(tc_p90_usd),
        },
        "purchasing_power_median_usd": real_purchasing_power_usd,
    }


def compute_offer_npv_and_schedule(
    offer: OfferPackageInput,
    sim: Optional[EquitySimulationParams] = None,
) -> Dict[str, Any]:
    """Compute 4-year cashflow, dilution-adjusted equity payoff, tax drag, and NPV."""
    params = sim or EquitySimulationParams()
    geo = resolve_geo_profile(offer.location_city)
    tax_pct = params.effective_tax_rate_pct if params.effective_tax_rate_pct is not None else geo.effective_tax_pct
    tax_rate = max(0.0, min(0.65, tax_pct / 100.0))

    schedule = offer.vesting_schedule_pct if len(offer.vesting_schedule_pct) == 4 else [25.0, 25.0, 25.0, 25.0]
    fx_usd = geo.fx_to_usd if offer.currency.upper() == geo.currency else 1.0

    spread_mult = 1.0
    if offer.equity_type in ("iso", "nso"):
        fmv = max(0.01, params.fmv_price)
        exit_fmv = fmv * params.exit_multiple
        spread_mult = max(0.0, exit_fmv - params.strike_price) / fmv
    elif offer.equity_type == "rsu":
        spread_mult = params.exit_multiple
    elif offer.equity_type == "none":
        spread_mult = 0.0

    yearly: List[Dict[str, Any]] = []
    npv_usd = 0.0
    gross_four_year = 0.0
    net_four_year_usd = 0.0
    discount_r = max(0.0, params.discount_rate_pct / 100.0)

    for idx in range(4):
        yr = idx + 1
        vest_frac = schedule[idx] / 100.0
        dilution = math.pow(max(0.0, 1.0 - params.annual_dilution_pct / 100.0), yr)
        gross_equity = offer.equity_grant_total * vest_frac * spread_mult * dilution
        refresher = offer.annual_refresher_est * idx * 0.25 if idx >= 1 else 0.0
        sign_on = offer.sign_on_bonus if idx == 0 else 0.0
        gross_total = offer.base_salary + offer.annual_bonus_target + sign_on + gross_equity + refresher

        equity_tax = tax_rate * 0.65 if offer.equity_type == "iso" else tax_rate
        net_cash_usd = (offer.base_salary + offer.annual_bonus_target + sign_on + refresher) * fx_usd * (1.0 - tax_rate)
        net_eq_usd = gross_equity * fx_usd * (1.0 - equity_tax)
        net_yr_usd = net_cash_usd + net_eq_usd

        npv_usd += net_yr_usd / math.pow(1.0 + discount_r, yr)
        gross_four_year += gross_total
        net_four_year_usd += net_yr_usd

        yearly.append({
            "year": yr,
            "base": round(offer.base_salary, 2),
            "bonus": round(offer.annual_bonus_target, 2),
            "sign_on": round(sign_on, 2),
            "equity_gross": round(gross_equity, 2),
            "refresher": round(refresher, 2),
            "gross_total": round(gross_total, 2),
            "net_usd": round(net_yr_usd, 2),
        })

    recurring_tc = offer.base_salary + offer.annual_bonus_target + (offer.equity_grant_total / 4.0)
    cola_adjusted_recurring_usd = (recurring_tc * fx_usd * (1.0 - tax_rate)) * (100.0 / max(20.0, geo.cola_index))

    market = estimate_market_compensation_band(
        role_family=offer.role_family,
        seniority=offer.seniority,
        location_city=offer.location_city,
        company_tier=offer.company_tier,
        target_currency=offer.currency,
    )
    p50_tc = max(1.0, float(market["total_comp"]["p50"]))
    compa_ratio = round(recurring_tc / p50_tc, 3)

    return {
        "company_name": offer.company_name,
        "role_title": offer.role_title,
        "currency": offer.currency,
        "year1_gross_tc": yearly[0]["gross_total"],
        "recurring_gross_tc": round(recurring_tc, 2),
        "four_year_gross_total": round(gross_four_year, 2),
        "four_year_net_usd": round(net_four_year_usd, 2),
        "four_year_npv_usd": round(npv_usd, 2),
        "cola_adjusted_real_usd": round(cola_adjusted_recurring_usd, 2),
        "compa_ratio_vs_p50": compa_ratio,
        "yearly_schedule": yearly,
    }


def compare_and_rank_offers(
    offers: Sequence[OfferPackageInput],
    sim: Optional[EquitySimulationParams] = None,
) -> Dict[str, Any]:
    """Compare competing offers on COLA real income, NPV, and market compa-ratio."""
    if not offers:
        return {"ranked_offers": [], "winner": None}

    evaluated = [compute_offer_npv_and_schedule(o, sim) for o in offers]
    max_cola = max(1.0, max(float(e["cola_adjusted_real_usd"]) for e in evaluated))
    max_npv = max(1.0, max(float(e["four_year_npv_usd"]) for e in evaluated))

    for item in evaluated:
        cola_score = (float(item["cola_adjusted_real_usd"]) / max_cola) * 50.0
        npv_score = (float(item["four_year_npv_usd"]) / max_npv) * 35.0
        compa_score = min(15.0, float(item["compa_ratio_vs_p50"]) * 12.0)
        item["composite_score"] = round(cola_score + npv_score + compa_score, 1)

    ranked = sorted(evaluated, key=lambda x: x["composite_score"], reverse=True)
    return {
        "ranked_offers": ranked,
        "winner": ranked[0]["company_name"] if ranked else None,
        "evaluated_count": len(ranked),
    }


def recommend_negotiation_band(
    offer: OfferPackageInput,
    competing_offers_count: int = 1,
    years_experience: float = 5.0,
) -> Dict[str, Any]:
    """Compute negotiation leverage score and target base/equity/sign-on counter-offer ask."""
    market = estimate_market_compensation_band(
        role_family=offer.role_family,
        seniority=offer.seniority,
        location_city=offer.location_city,
        company_tier=offer.company_tier,
        years_experience=years_experience,
        target_currency=offer.currency,
    )
    p50_tc = float(market["total_comp"]["p50"])
    p75_tc = float(market["total_comp"]["p75"])
    current_tc = offer.base_salary + offer.annual_bonus_target + offer.equity_grant_total / 4.0
    gap_ratio = max(0.0, (p75_tc - current_tc) / max(1.0, p75_tc))

    leverage = min(
        100.0,
        36.0
        + min(32.0, competing_offers_count * 16.0)
        + min(18.0, years_experience * 1.8)
        + min(14.0, gap_ratio * 45.0),
    )

    base_bump = 0.10 if leverage >= 75 else 0.07
    eq_bump = 0.24 if leverage >= 75 else 0.16
    target_base = round(max(offer.base_salary * (1.0 + base_bump), float(market["base"]["p75"])), -2)
    target_equity = round(offer.equity_grant_total * (1.0 + eq_bump), -3)
    target_sign_on = max(round(offer.sign_on_bonus * 1.4, -3), round(offer.base_salary * 0.12, -3))

    return {
        "offer_company": offer.company_name,
        "leverage_score": round(leverage, 1),
        "market_p50_tc": p50_tc,
        "market_p75_tc": p75_tc,
        "target_base_ask": int(target_base),
        "target_equity_ask": int(target_equity),
        "target_sign_on_ask": int(target_sign_on),
        "walk_away_floor_tc": int(round(max(current_tc * 1.02, p50_tc * 0.94), -2)),
    }
