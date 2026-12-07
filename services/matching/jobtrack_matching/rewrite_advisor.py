"""Resume bullet quality analyzer and active-impact rewrite advisor."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Dict, List


WEAK_PHRASE_REPLACEMENTS: Dict[str, str] = {
    "responsible for": "Led / Owned",
    "helped with": "Collaborated to deliver / Accelerated",
    "worked on": "Engineered / Implemented",
    "assisted in": "Contributed to / Streamlined",
    "duties included": "Executed / Delivered",
    "tried to": "Successfully delivered",
    "was involved in": "Spearheaded / Architected",
}

STRONG_ACTION_VERBS = {
    "architected", "automated", "accelerated", "built", "consolidated", "decreased",
    "delivered", "designed", "eliminated", "engineered", "expanded", "improved",
    "increased", "launched", "led", "migrated", "optimized", "orchestrated",
    "reduced", "refactored", "scaled", "shipped", "spearheaded", "streamlined",
}

IMPACT_METRIC_RE = re.compile(
    r"(\d+(?:\.\d+)?%|\$\d[\d,.]*[kmb]?|\b\d+(?:\.\d+)?x\b|\b\d+\s*(?:ms|s|hrs?|hours?|days?|users|customers|req/s|rps|qps)\b)",
    re.IGNORECASE,
)


@dataclass
class BulletFeedback:
    original: str
    score: int
    issues: List[str] = field(default_factory=list)
    suggestions: List[str] = field(default_factory=list)


@dataclass
class ResumeRewriteReport:
    average_score: float
    total_bullets: int
    bullets_needing_metrics: int
    bullets_with_weak_verbs: int
    items: List[BulletFeedback] = field(default_factory=list)


def evaluate_bullet_quality(bullet: str) -> BulletFeedback:
    text = bullet.strip()
    lower = text.lower()
    words = lower.split()
    first_word = re.sub(r"[^a-z]", "", words[0]) if words else ""

    score = 100
    issues: List[str] = []
    suggestions: List[str] = []

    if len(words) < 6:
        score -= 20
        issues.append("Bullet is too short to convey action + context + result.")
        suggestions.append("Expand using the XYZ formula: Accomplished [X] as measured by [Y], by doing [Z].")
    elif len(words) > 38:
        score -= 10
        issues.append("Bullet exceeds 38 words and may reduce recruiter scan speed.")
        suggestions.append("Split into two focused bullets or tighten filler prepositions.")

    for weak, replacement in WEAK_PHRASE_REPLACEMENTS.items():
        if weak in lower:
            score -= 22
            issues.append(f"Passive/weak phrase detected: '{weak}'.")
            suggestions.append(f"Replace '{weak}' with an active ownership verb such as '{replacement}'.")

    if first_word and first_word not in STRONG_ACTION_VERBS and not issues:
        score -= 10
        issues.append(f"Starts with '{first_word}' instead of a high-impact action verb.")
        suggestions.append("Open with verbs like Architected, Engineered, Reduced, Automated, or Scaled.")

    if not IMPACT_METRIC_RE.search(text):
        score -= 28
        issues.append("Missing measurable impact metric (%, $, latency, throughput, scale).")
        suggestions.append("Quantify outcome (e.g., 'reducing p95 latency by 35%' or 'serving 50k daily users').")

    return BulletFeedback(
        original=text,
        score=max(0, min(100, score)),
        issues=issues,
        suggestions=suggestions,
    )


def analyze_resume_bullets(bullets: List[str]) -> ResumeRewriteReport:
    """Analyze a list of resume bullets and return prioritized rewrite advice."""
    evaluated = [evaluate_bullet_quality(b) for b in bullets if b.strip()]
    if not evaluated:
        return ResumeRewriteReport(
            average_score=0.0,
            total_bullets=0,
            bullets_needing_metrics=0,
            bullets_with_weak_verbs=0,
            items=[],
        )

    avg = round(sum(item.score for item in evaluated) / len(evaluated), 1)
    needing_metrics = sum(1 for item in evaluated if any("Missing measurable" in i for i in item.issues))
    weak_verbs = sum(1 for item in evaluated if any("Passive/weak" in i for i in item.issues))

    return ResumeRewriteReport(
        average_score=avg,
        total_bullets=len(evaluated),
        bullets_needing_metrics=needing_metrics,
        bullets_with_weak_verbs=weak_verbs,
        items=evaluated,
    )
