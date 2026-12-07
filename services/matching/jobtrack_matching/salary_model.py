"""Statistical salary percentile estimator and skill demand premium model."""

from typing import Any, Dict, List

BASE_ROLE_SALARY_USD: Dict[str, float] = {
    "intern": 55000.0,
    "entry": 95000.0,
    "associate": 115000.0,
    "mid": 145000.0,
    "senior": 185000.0,
    "staff": 235000.0,
    "principal": 275000.0,
    "executive": 320000.0,
}

LOCATION_MULTIPLIER: Dict[str, float] = {
    "san francisco": 1.25,
    "new york": 1.22,
    "seattle": 1.18,
    "austin": 1.04,
    "remote": 1.0,
    "london": 0.92,
    "bangalore": 0.42,
    "hyderabad": 0.40,
}

HIGH_DEMAND_SKILL_PREMIUM: Dict[str, float] = {
    "distributed_systems": 0.08,
    "kubernetes": 0.06,
    "machine_learning": 0.09,
    "rust": 0.07,
    "go": 0.05,
    "typescript": 0.04,
    "python": 0.04,
    "postgresql": 0.03,
    "system_design": 0.06,
}


def compute_skill_demand_premium(skills: List[str]) -> float:
    """Compute bounded additive compensation multiplier from high-demand skills."""
    premium = 0.0
    seen = set()
    for skill in skills:
        key = skill.strip().lower().replace(" ", "_")
        if key in seen:
            continue
        seen.add(key)
        premium += HIGH_DEMAND_SKILL_PREMIUM.get(key, 0.0)
    return round(min(0.25, premium), 4)


def estimate_salary_band(
    experience_level: str,
    location: str = "remote",
    skills: List[str] | None = None,
    years_experience: float = 0.0,
) -> Dict[str, Any]:
    """Estimate P25, P50 (median), and P75 annual compensation in USD."""
    base = BASE_ROLE_SALARY_USD.get(experience_level.lower(), 130000.0)
    loc_key = location.strip().lower()
    loc_mult = 1.0
    for city, mult in LOCATION_MULTIPLIER.items():
        if city in loc_key:
            loc_mult = mult
            break

    skill_premium = compute_skill_demand_premium(skills or [])
    exp_bonus = min(0.18, max(0.0, years_experience) * 0.015)

    p50 = round(base * loc_mult * (1.0 + skill_premium + exp_bonus), -2)
    p25 = round(p50 * 0.86, -2)
    p75 = round(p50 * 1.18, -2)

    return {
        "currency": "USD",
        "experience_level": experience_level,
        "location": location,
        "p25_annual": int(p25),
        "median_annual": int(p50),
        "p75_annual": int(p75),
        "skill_premium_pct": round(skill_premium * 100, 1),
        "location_multiplier": loc_mult,
    }
