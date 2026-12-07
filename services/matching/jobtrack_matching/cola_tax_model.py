"""Cost-of-living index and effective take-home tax compensator across global tech hubs."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict


# (currency, cola_index_vs_100, effective_tax_pct_at_median_tech_comp, usd_per_unit)
HUB_ECONOMIC_PROFILES: Dict[str, tuple[str, float, float, float]] = {
    "san francisco": ("USD", 152.0, 34.0, 1.0),
    "new york": ("USD", 148.0, 35.0, 1.0),
    "seattle": ("USD", 131.0, 26.0, 1.0),
    "austin": ("USD", 109.0, 25.0, 1.0),
    "london": ("GBP", 128.0, 33.0, 1.27),
    "berlin": ("EUR", 96.0, 39.0, 1.08),
    "amsterdam": ("EUR", 111.0, 37.0, 1.08),
    "zurich": ("CHF", 162.0, 21.0, 1.13),
    "singapore": ("SGD", 132.0, 14.0, 0.74),
    "bengaluru": ("INR", 38.0, 26.0, 0.012),
    "hyderabad": ("INR", 34.0, 25.0, 0.012),
    "toronto": ("CAD", 108.0, 32.0, 0.73),
    "sydney": ("AUD", 121.0, 31.0, 0.66),
    "dubai": ("AED", 98.0, 0.0, 0.272),
}


@dataclass
class TakeHomePurchasingComparison:
    city: str
    currency: str
    gross_annual: float
    net_after_tax_annual: float
    net_usd_annual: float
    cola_adjusted_real_usd: float


def evaluate_net_purchasing_power(
    city: str,
    gross_annual: float,
    override_tax_pct: float | None = None,
) -> TakeHomePurchasingComparison:
    """Compute post-tax net salary, USD equivalent, and COLA-normalized real purchasing power."""
    key = city.strip().lower()
    profile = HUB_ECONOMIC_PROFILES.get(key, ("USD", 100.0, 28.0, 1.0))
    currency, cola_idx, default_tax, fx_usd = profile

    tax_rate = max(0.0, min(65.0, override_tax_pct if override_tax_pct is not None else default_tax)) / 100.0
    net_local = max(0.0, gross_annual * (1.0 - tax_rate))
    net_usd = net_local * fx_usd
    cola_adjusted_usd = net_usd * (100.0 / cola_idx)

    return TakeHomePurchasingComparison(
        city=city,
        currency=currency,
        gross_annual=round(gross_annual, 2),
        net_after_tax_annual=round(net_local, 2),
        net_usd_annual=round(net_usd, 2),
        cola_adjusted_real_usd=round(cola_adjusted_usd, 2),
    )
