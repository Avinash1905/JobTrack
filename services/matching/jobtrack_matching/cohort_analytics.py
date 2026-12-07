"""Campus placement cohort statistics, compensation quantiles, and readiness correlation."""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Dict, List


@dataclass
class StudentCohortRecord:
    student_id: str
    branch: str
    cgpa: float
    placed: bool
    package_lpa: float = 0.0
    applications_count: int = 0
    interviews_count: int = 0


@dataclass
class CohortAnalyticsReport:
    total_students: int
    placed_students: int
    placement_rate_pct: float
    mean_package_lpa: float
    median_package_lpa: float
    p90_package_lpa: float
    branch_rates: Dict[str, float] = field(default_factory=dict)
    cgpa_offer_correlation: float = 0.0


def _percentile(sorted_vals: List[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = (len(sorted_vals) - 1) * pct
    low = math.floor(idx)
    high = math.ceil(idx)
    if low == high:
        return round(sorted_vals[low], 2)
    weight = idx - low
    return round(sorted_vals[low] * (1 - weight) + sorted_vals[high] * weight, 2)


def pearson_correlation(xs: List[float], ys: List[float]) -> float:
    n = min(len(xs), len(ys))
    if n < 2:
        return 0.0
    mean_x = sum(xs[:n]) / n
    mean_y = sum(ys[:n]) / n
    num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs[:n], ys[:n]))
    den_x = math.sqrt(sum((x - mean_x) ** 2 for x in xs[:n]))
    den_y = math.sqrt(sum((y - mean_y) ** 2 for y in ys[:n]))
    if den_x == 0 or den_y == 0:
        return 0.0
    return round(num / (den_x * den_y), 4)


def compute_cohort_analytics(records: List[StudentCohortRecord]) -> CohortAnalyticsReport:
    """Summarize placement outcomes, package quantiles, branch rates, and CGPA correlation."""
    total = len(records)
    if total == 0:
        return CohortAnalyticsReport(0, 0, 0.0, 0.0, 0.0, 0.0, {}, 0.0)

    placed_records = [r for r in records if r.placed]
    packages = sorted(r.package_lpa for r in placed_records if r.package_lpa > 0)

    mean_pkg = round(sum(packages) / len(packages), 2) if packages else 0.0
    median_pkg = _percentile(packages, 0.5)
    p90_pkg = _percentile(packages, 0.9)

    branch_totals: Dict[str, List[int]] = {}
    for rec in records:
        bucket = branch_totals.setdefault(rec.branch, [0, 0])
        bucket[0] += 1
        if rec.placed:
            bucket[1] += 1

    branch_rates = {
        br: round((placed_cnt / tot_cnt) * 100, 1)
        for br, (tot_cnt, placed_cnt) in branch_totals.items()
    }

    corr = pearson_correlation(
        [r.cgpa for r in records],
        [r.package_lpa if r.placed else 0.0 for r in records],
    )

    return CohortAnalyticsReport(
        total_students=total,
        placed_students=len(placed_records),
        placement_rate_pct=round((len(placed_records) / total) * 100, 1),
        mean_package_lpa=mean_pkg,
        median_package_lpa=median_pkg,
        p90_package_lpa=p90_pkg,
        branch_rates=branch_rates,
        cgpa_offer_correlation=corr,
    )
