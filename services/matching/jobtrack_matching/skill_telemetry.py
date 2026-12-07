"""Skill decay telemetry, entropy balancing, and ROI upskilling models."""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Dict, List, Sequence, Tuple


@dataclass
class SkillTelemetryInput:
    skill_name: str
    category: str
    current_level: int
    target_level: int
    days_since_practice: float
    half_life_days: float
    market_demand_index: float
    evidence_count: int = 0


@dataclass
class SkillRetentionForecast:
    skill_name: str
    category: str
    retention_pct: float
    effective_level: float
    decay_risk: str
    recommended_drill_minutes: int
    upskilling_roi_score: float


@dataclass
class SkillPortfolioTelemetryReport:
    overall_retention_pct: float
    portfolio_entropy: float
    dominant_category: str
    stale_skills: List[str] = field(default_factory=list)
    forecasts: List[SkillRetentionForecast] = field(default_factory=list)
    projected_readiness_delta: float = 0.0


def compute_ebbinghaus_retention(
    days_since_practice: float,
    half_life_days: float,
    evidence_count: int = 0,
) -> float:
    """Compute bounded Ebbinghaus retention percentage in [15.0, 100.0]."""
    safe_days = max(0.0, days_since_practice)
    evidence_multiplier = 1.0 + min(0.65, max(0, evidence_count) * 0.12)
    effective_half_life = max(7.0, half_life_days * evidence_multiplier)
    retention = math.pow(0.5, safe_days / effective_half_life)
    bounded = max(0.15, min(1.0, retention))
    return round(bounded * 100.0, 2)


def compute_effective_skill_level(current_level: int, retention_pct: float) -> float:
    """Adjust nominal skill level (1-5) by current retention freshness."""
    freshness = 0.55 + 0.45 * (max(0.0, min(100.0, retention_pct)) / 100.0)
    return round(current_level * freshness, 2)


def compute_portfolio_shannon_entropy(categories: Sequence[str]) -> float:
    """Measure specialization vs breadth across skill categories via normalized Shannon entropy."""
    if not categories:
        return 0.0
    counts: Dict[str, int] = {}
    for cat in categories:
        key = cat.strip().lower() or "general"
        counts[key] = counts.get(key, 0) + 1

    total = len(categories)
    if len(counts) <= 1:
        return 0.0

    entropy = 0.0
    for count in counts.values():
        p = count / total
        entropy -= p * math.log2(p)
    max_entropy = math.log2(len(counts))
    return round(entropy / max_entropy if max_entropy > 0 else 0.0, 4)


def analyze_skill_portfolio(
    items: Sequence[SkillTelemetryInput],
    weekly_practice_hours: float = 6.0,
) -> SkillPortfolioTelemetryReport:
    """Evaluate skill freshness, decay risks, Shannon entropy, and ROI upskilling priorities."""
    if not items:
        return SkillPortfolioTelemetryReport(
            overall_retention_pct=0.0,
            portfolio_entropy=0.0,
            dominant_category="none",
        )

    forecasts: List[SkillRetentionForecast] = []
    stale: List[str] = []
    cat_counts: Dict[str, int] = {}
    retention_sum = 0.0
    readiness_gain_total = 0.0

    for item in items:
        cat_counts[item.category] = cat_counts.get(item.category, 0) + 1
        retention = compute_ebbinghaus_retention(
            item.days_since_practice,
            item.half_life_days,
            item.evidence_count,
        )
        retention_sum += retention
        effective_lvl = compute_effective_skill_level(item.current_level, retention)
        level_gap = max(0.0, float(item.target_level) - effective_lvl)

        if retention < 65.0:
            risk = "critical"
            stale.append(item.skill_name)
            drill_mins = 60
        elif retention < 80.0:
            risk = "warning"
            drill_mins = 35
        else:
            risk = "healthy"
            drill_mins = 20

        roi_score = round(
            ((item.market_demand_index / 100.0) * (1.0 + level_gap) * (120.0 - retention)) / 10.0,
            2,
        )
        readiness_gain_total += min(1.0, weekly_practice_hours / 10.0) * level_gap * 2.5

        forecasts.append(
            SkillRetentionForecast(
                skill_name=item.skill_name,
                category=item.category,
                retention_pct=retention,
                effective_level=effective_lvl,
                decay_risk=risk,
                recommended_drill_minutes=drill_mins,
                upskilling_roi_score=roi_score,
            )
        )

    forecasts.sort(key=lambda f: f.upskilling_roi_score, reverse=True)
    dominant = max(cat_counts.items(), key=lambda kv: kv[1])[0]
    entropy = compute_portfolio_shannon_entropy([i.category for i in items])

    return SkillPortfolioTelemetryReport(
        overall_retention_pct=round(retention_sum / len(items), 2),
        portfolio_entropy=entropy,
        dominant_category=dominant,
        stale_skills=stale,
        forecasts=forecasts,
        projected_readiness_delta=round(min(25.0, readiness_gain_total), 2),
    )


def detect_skill_cluster_synergies(
    user_skills: Sequence[str],
    job_skill_cooccurrence: Sequence[Tuple[str, str, float]],
) -> List[Tuple[str, float]]:
    """Recommend missing adjacent skills weighted by co-occurrence strength with known skills."""
    known = {s.strip().lower() for s in user_skills if s.strip()}
    candidate_scores: Dict[str, float] = {}

    for skill_a, skill_b, weight in job_skill_cooccurrence:
        a_low = skill_a.strip().lower()
        b_low = skill_b.strip().lower()
        if a_low in known and b_low not in known:
            candidate_scores[skill_b] = candidate_scores.get(skill_b, 0.0) + weight
        elif b_low in known and a_low not in known:
            candidate_scores[skill_a] = candidate_scores.get(skill_a, 0.0) + weight

    ranked = sorted(candidate_scores.items(), key=lambda kv: kv[1], reverse=True)
    return [(skill, round(score, 3)) for skill, score in ranked]


def project_retention_curve(
    current_level: int,
    half_life_days: float,
    evidence_count: int = 0,
    horizon_days: Sequence[int] = (0, 7, 14, 30, 45, 60, 90),
) -> List[Dict[str, float]]:
    """Project Ebbinghaus retention and effective proficiency across future day horizons."""
    curve: List[Dict[str, float]] = []
    for day in horizon_days:
        ret = compute_ebbinghaus_retention(float(day), half_life_days, evidence_count)
        eff = compute_effective_skill_level(current_level, ret)
        curve.append(
            {
                "day": float(day),
                "retention_pct": ret,
                "effective_level": eff,
            }
        )
    return curve


def allocate_weekly_study_budget(
    items: Sequence[SkillTelemetryInput],
    weekly_budget_minutes: int = 360,
) -> List[Dict[str, object]]:
    """Allocate weekly study minutes across skills proportional to ROI and decay urgency."""
    if not items or weekly_budget_minutes <= 0:
        return []

    report = analyze_skill_portfolio(items, weekly_practice_hours=weekly_budget_minutes / 60.0)
    total_roi = sum(max(1.0, f.upskilling_roi_score) for f in report.forecasts)
    allocations: List[Dict[str, object]] = []

    for forecast in report.forecasts:
        share = max(1.0, forecast.upskilling_roi_score) / max(1e-6, total_roi)
        minutes = max(15, int(round(share * weekly_budget_minutes)))
        allocations.append(
            {
                "skill_name": forecast.skill_name,
                "category": forecast.category,
                "allocated_minutes": minutes,
                "roi_score": forecast.upskilling_roi_score,
                "decay_risk": forecast.decay_risk,
            }
        )

    allocations.sort(key=lambda a: float(a["roi_score"]), reverse=True)
    return allocations
