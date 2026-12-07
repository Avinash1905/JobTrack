"""Role track and seniority level classification for resumes and job descriptions."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, List


TRACK_KEYWORDS: Dict[str, Dict[str, float]] = {
    "frontend": {
        "react": 2.4,
        "next.js": 2.2,
        "nextjs": 2.2,
        "typescript": 1.8,
        "css": 1.6,
        "tailwind": 1.8,
        "accessibility": 2.0,
        "wcag": 2.0,
        "dom": 1.7,
        "vite": 1.5,
        "webpack": 1.5,
        "redux": 1.6,
        "vue": 2.0,
        "angular": 2.0,
    },
    "backend": {
        "postgresql": 2.1,
        "postgres": 2.1,
        "microservices": 2.2,
        "grpc": 2.0,
        "kafka": 2.2,
        "redis": 1.8,
        "fastapi": 2.0,
        "django": 1.9,
        "spring boot": 2.2,
        "golang": 2.0,
        "node.js": 1.8,
        "distributed systems": 2.4,
        "rest api": 1.6,
        "sql": 1.4,
    },
    "cloud_devops": {
        "kubernetes": 2.6,
        "k8s": 2.6,
        "terraform": 2.5,
        "docker": 2.0,
        "aws": 1.9,
        "gcp": 1.9,
        "azure": 1.9,
        "prometheus": 2.2,
        "grafana": 2.0,
        "ci/cd": 1.8,
        "helm": 2.2,
        "sre": 2.5,
        "linux": 1.5,
    },
    "data_ml": {
        "pytorch": 2.6,
        "tensorflow": 2.5,
        "machine learning": 2.5,
        "llm": 2.4,
        "nlp": 2.3,
        "pandas": 1.9,
        "scikit-learn": 2.2,
        "dbt": 2.2,
        "airflow": 2.1,
        "spark": 2.2,
        "embeddings": 2.1,
        "tf-idf": 2.0,
    },
    "mobile": {
        "swift": 2.5,
        "swiftui": 2.5,
        "kotlin": 2.5,
        "android": 2.2,
        "ios": 2.2,
        "react native": 2.4,
        "flutter": 2.4,
        "jetpack compose": 2.3,
    },
    "security": {
        "owasp": 2.5,
        "appsec": 2.6,
        "oauth2": 2.0,
        "penetration": 2.4,
        "xss": 2.2,
        "ssrf": 2.3,
        "zero trust": 2.3,
        "threat modeling": 2.4,
        "iam": 1.9,
    },
}


@dataclass
class RoleClassification:
    primary_track: str
    secondary_track: str | None
    seniority_level: str
    seniority_confidence: float
    track_scores: Dict[str, float]


def classify_seniority(title: str, years_experience: float = 0.0, text: str = "") -> tuple[str, float]:
    lower_title = title.lower()
    combined = f"{title} {text}".lower()

    if re.search(r"\bintern(ship)?\b", lower_title):
        return ("intern", 0.96)
    if re.search(r"\b(vp|vice president|cto|chief|director|head of)\b", lower_title):
        return ("executive", 0.92)
    if re.search(r"\b(principal|distinguished|fellow)\b", lower_title):
        return ("principal", 0.92)
    if re.search(r"\bstaff\b", lower_title):
        return ("staff", 0.9)
    if re.search(r"\b(senior|sr\.?|lead|iii)\b", lower_title):
        return ("senior", 0.88)
    if re.search(r"\b(junior|jr\.?|entry|new grad|graduate|associate)\b", lower_title):
        return ("entry", 0.86)

    if years_experience >= 9:
        return ("staff", 0.78)
    if years_experience >= 5:
        return ("senior", 0.78)
    if years_experience >= 2:
        return ("mid", 0.76)
    if years_experience > 0 or "student" in combined:
        return ("entry", 0.72)
    return ("mid", 0.6)


def classify_role_profile(title: str, body_text: str, years_experience: float = 0.0) -> RoleClassification:
    """Classify technical role track and calibrated seniority from title + text."""
    combined = f"{title}\n{body_text}".lower()
    raw_scores: Dict[str, float] = {}

    for track, weights in TRACK_KEYWORDS.items():
        score = 0.0
        for keyword, weight in weights.items():
            escaped = re.escape(keyword)
            if re.search(rf"(?:^|[^a-z0-9]){escaped}(?:$|[^a-z0-9])", combined):
                score += weight
        raw_scores[track] = round(score, 2)

    total = sum(raw_scores.values())
    if total <= 0:
        normalized = {k: 0.0 for k in TRACK_KEYWORDS}
        primary = "backend"
        secondary = None
    else:
        normalized = {k: round(v / total, 4) for k, v in raw_scores.items()}
        ranked: List[tuple[str, float]] = sorted(normalized.items(), key=lambda item: item[1], reverse=True)
        primary = ranked[0][0]
        secondary = ranked[1][0] if len(ranked) > 1 and ranked[1][1] >= 0.2 else None

        # Detect fullstack balance when frontend & backend are both strong
        fe_score = raw_scores.get("frontend", 0.0)
        be_score = raw_scores.get("backend", 0.0)
        if fe_score >= 4.0 and be_score >= 4.0 and abs(fe_score - be_score) <= max(fe_score, be_score) * 0.45:
            primary = "fullstack"
            secondary = "frontend" if fe_score >= be_score else "backend"

    seniority, confidence = classify_seniority(title, years_experience, body_text)
    return RoleClassification(
        primary_track=primary,
        secondary_track=secondary,
        seniority_level=seniority,
        seniority_confidence=confidence,
        track_scores=normalized,
    )
