"""Skill dependency graph and career upskilling ROI recommender."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Set


# skill -> (prerequisites, estimated_learning_hours, market_roi_weight)
SKILL_GRAPH: Dict[str, tuple[List[str], int, float]] = {
    "javascript": ([], 25, 1.3),
    "typescript": (["javascript"], 16, 1.45),
    "react": (["javascript"], 24, 1.45),
    "next.js": (["react", "typescript"], 14, 1.3),
    "node.js": (["javascript"], 22, 1.35),
    "sql": ([], 18, 1.45),
    "postgresql": (["sql"], 16, 1.4),
    "redis": (["sql"], 10, 1.25),
    "docker": ([], 14, 1.4),
    "kubernetes": (["docker"], 28, 1.45),
    "terraform": (["docker"], 18, 1.3),
    "aws": (["docker"], 30, 1.45),
    "python": ([], 22, 1.45),
    "fastapi": (["python"], 12, 1.25),
    "pytorch": (["python"], 32, 1.4),
    "graphql": (["typescript"], 12, 1.15),
    "kafka": (["postgresql", "docker"], 20, 1.25),
}


@dataclass
class UpskillingStep:
    skill: str
    missing_prerequisites: List[str]
    estimated_hours: int
    roi_score: float


@dataclass
class UpskillingPathReport:
    target_skills_covered: List[str]
    ordered_steps: List[UpskillingStep] = field(default_factory=list)
    total_estimated_hours: int = 0


def compute_upskilling_path(
    known_skills: List[str],
    target_skills: List[str],
) -> UpskillingPathReport:
    """Compute prerequisite-ordered upskilling steps sorted by ROI score."""
    known: Set[str] = {s.strip().lower() for s in known_skills if s.strip()}
    required: Set[str] = set()
    covered: List[str] = []

    def add_with_prereqs(skill_key: str, visiting: Set[str]) -> None:
        if skill_key in known or skill_key in visiting:
            return
        visiting.add(skill_key)
        meta = SKILL_GRAPH.get(skill_key)
        if meta:
            for pre in meta[0]:
                add_with_prereqs(pre, visiting)
        visiting.remove(skill_key)
        required.add(skill_key)

    for raw_target in target_skills:
        t_key = raw_target.strip().lower()
        if t_key in known:
            covered.append(raw_target)
        elif t_key:
            add_with_prereqs(t_key, set())

    steps: List[UpskillingStep] = []
    for skill in required:
        meta = SKILL_GRAPH.get(skill)
        prereqs = [p for p in (meta[0] if meta else []) if p not in known]
        hours = meta[1] if meta else 15
        roi = round(((meta[2] if meta else 1.0) / max(1, hours)) * 100, 2)
        steps.append(
            UpskillingStep(
                skill=skill,
                missing_prerequisites=prereqs,
                estimated_hours=hours,
                roi_score=roi,
            )
        )

    # Topological priority: fewest missing prerequisites first, then highest ROI
    steps.sort(key=lambda s: (len(s.missing_prerequisites), -s.roi_score, s.skill))
    total_hours = sum(s.estimated_hours for s in steps)

    return UpskillingPathReport(
        target_skills_covered=covered,
        ordered_steps=steps,
        total_estimated_hours=total_hours,
    )
