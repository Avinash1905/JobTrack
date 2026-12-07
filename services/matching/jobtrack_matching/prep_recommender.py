"""Adaptive interview preparation recommender based on rubric scores and upcoming rounds."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List


TOPIC_PLAYBOOK: Dict[str, List[str]] = {
    "algorithms": [
        "Sliding Window & Two Pointers (8 timed problems)",
        "Graph BFS/DFS & Shortest Path (6 medium problems)",
        "Dynamic Programming state compression patterns",
    ],
    "system_design": [
        "Rate limiter, idempotency keys & distributed caching",
        "Event-driven queues, dead-letter retries & backpressure",
        "Database sharding, read replicas & CAP trade-off justification",
    ],
    "behavioral": [
        "Refine 5 STAR stories with measurable business outcomes",
        "Practice conflict-resolution & cross-team ownership prompts",
        "Prepare concise 'Why this company / Why now' narratives",
    ],
    "communication": [
        "Think-aloud structured framing before writing code",
        "Explicitly validate constraints, edge cases, and Big-O early",
    ],
}


@dataclass
class RubricObservation:
    category: str
    score_out_of_5: float
    days_since_practiced: int = 7


@dataclass
class PrepRecommendation:
    category: str
    urgency_score: float
    recommended_hours: float
    drills: List[str] = field(default_factory=list)


def recommend_interview_prep_plan(
    observations: List[RubricObservation],
    upcoming_round_types: List[str],
    weekly_hours_budget: float = 10.0,
) -> List[PrepRecommendation]:
    """Rank weakest and highest-leverage prep areas within the candidate's weekly hour budget."""
    if not observations and not upcoming_round_types:
        return []

    upcoming_set = {r.lower() for r in upcoming_round_types}
    scored: List[tuple[str, float]] = []
    seen = set()

    for obs in observations:
        cat = obs.category.lower()
        seen.add(cat)
        gap = max(0.2, 5.0 - max(1.0, min(5.0, obs.score_out_of_5)))
        recency_factor = 1.0 + min(0.6, max(0, obs.days_since_practiced) * 0.03)
        upcoming_boost = 1.45 if cat in upcoming_set else 1.0
        scored.append((cat, round(gap * recency_factor * upcoming_boost, 3)))

    for upcoming in upcoming_set:
        if upcoming not in seen:
            scored.append((upcoming, 2.5))

    total_urgency = sum(u for _, u in scored) or 1.0
    plan: List[PrepRecommendation] = []
    for cat, urgency in sorted(scored, key=lambda pair: pair[1], reverse=True):
        hours = round(max(1.0, (urgency / total_urgency) * max(2.0, weekly_hours_budget)), 1)
        drills = TOPIC_PLAYBOOK.get(
            cat,
            [f"Complete 3 timed practice drills and post-mortem notes for {cat}."],
        )
        plan.append(
            PrepRecommendation(
                category=cat,
                urgency_score=urgency,
                recommended_hours=hours,
                drills=drills,
            )
        )

    return plan
