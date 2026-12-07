"""ATS resume quality analyzer and job-description matching engine."""

import re
from typing import Any, Dict, List, Set

from .bm25_tfidf import tfidf_cosine_similarity
from .tokenizer import canonicalize_skill, normalize_tokens

ACTION_VERBS: Set[str] = {
    "architected", "accelerated", "automated", "built", "created", "decreased",
    "delivered", "designed", "developed", "drove", "engineered", "enhanced",
    "established", "executed", "expanded", "generated", "implemented", "improved",
    "increased", "launched", "led", "migrated", "optimized", "orchestrated",
    "pioneered", "reduced", "refactored", "resolved", "scaled", "shipped",
    "simplified", "spearheaded", "streamlined", "tested", "transformed",
}

CURATED_TECH_SKILLS: Set[str] = {
    "typescript", "javascript", "python", "java", "go", "rust", "c++", "sql",
    "postgresql", "mysql", "sqlite", "redis", "mongodb", "react", "nodejs",
    "express", "fastapi", "django", "docker", "kubernetes", "terraform",
    "amazon_web_services", "google_cloud", "azure", "graphql", "rest_api",
    "cicd", "git", "linux", "microservices", "distributed_systems", "testing",
    "machine_learning", "vitest", "pytest", "playwright",
}

_METRIC_RE = re.compile(r"(\d+%|\$\d+|\d+x|\d+\s?(ms|s|kb|mb|gb|tb|users|rps|qps))", re.I)


def extract_skills_from_text(text: str) -> List[str]:
    """Identify canonical technical skills present in free-form resume or JD text."""
    tokens = set(normalize_tokens(text, stem=False))
    matched: Set[str] = set()
    for tok in tokens:
        canon = canonicalize_skill(tok)
        if canon in CURATED_TECH_SKILLS:
            matched.add(canon)
    lower = text.lower()
    for multi in ("distributed systems", "machine learning", "system design", "rest api"):
        if multi in lower:
            matched.add(multi.replace(" ", "_"))
    return sorted(matched)


def analyze_resume_ats(resume_text: str, bullets: List[str] | None = None) -> Dict[str, Any]:
    """Evaluate ATS structure, action verbs, quantified metrics, and skill density."""
    lines = [line.strip() for line in resume_text.splitlines() if line.strip()]
    bullet_lines = bullets if bullets is not None else [
        l.lstrip("-*• ").strip() for l in lines if l.startswith(("-", "*", "•"))
    ]

    word_count = len(re.findall(r"\b\w+\b", resume_text))
    skills_detected = extract_skills_from_text(resume_text)

    action_verb_hits = 0
    quantified_hits = 0
    weak_bullets: List[str] = []

    for b in bullet_lines:
        words = b.lower().split()
        has_action = bool(words and words[0].strip(",.") in ACTION_VERBS)
        has_metric = bool(_METRIC_RE.search(b))
        if has_action:
            action_verb_hits += 1
        if has_metric:
            quantified_hits += 1
        if not has_action or not has_metric:
            weak_bullets.append(b)

    total_bullets = max(1, len(bullet_lines))
    action_ratio = action_verb_hits / total_bullets if bullet_lines else 0.0
    metric_ratio = quantified_hits / total_bullets if bullet_lines else 0.0

    has_email = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", resume_text))
    lower = resume_text.lower()
    sections_present = [
        sec for sec in ("experience", "education", "skills", "projects", "summary") if sec in lower
    ]

    score = 0
    score += 20 if 180 <= word_count <= 950 else 10
    score += 15 if has_email else 0
    score += min(20, len(sections_present) * 4)
    score += min(20, round(action_ratio * 20))
    score += min(15, round(metric_ratio * 15))
    score += min(10, len(skills_detected) * 2)

    recommendations: List[str] = []
    if not has_email:
        recommendations.append("Add a clear professional contact email address.")
    if word_count < 180:
        recommendations.append("Expand project and experience descriptions with technical depth.")
    if bullet_lines and metric_ratio < 0.5:
        recommendations.append("Quantify at least 50% of experience bullets with metrics (%, ms, $, scale).")
    if bullet_lines and action_ratio < 0.6:
        recommendations.append("Start experience bullets with strong past-tense engineering action verbs.")
    if len(sections_present) < 3:
        recommendations.append("Include clear Experience, Education, and Skills headings for ATS parsers.")

    return {
        "ats_score": min(100, score),
        "word_count": word_count,
        "sections_detected": sections_present,
        "skills_detected": skills_detected,
        "bullet_analysis": {
            "total_bullets": len(bullet_lines),
            "with_action_verbs": action_verb_hits,
            "with_quantified_metrics": quantified_hits,
            "bullets_to_strengthen": weak_bullets[:5],
        },
        "recommendations": recommendations,
    }


def match_resume_to_job(
    resume_text: str,
    job_description: str,
    required_skills: List[str] | None = None,
) -> Dict[str, Any]:
    """Compute composite resume-to-JD match score with matched & missing keyword breakdown."""
    semantic_sim = tfidf_cosine_similarity(resume_text, job_description)
    resume_skills = set(extract_skills_from_text(resume_text))

    if required_skills:
        jd_skills = {canonicalize_skill(s) for s in required_skills if s.strip()}
    else:
        jd_skills = set(extract_skills_from_text(job_description))

    matched_skills = sorted(resume_skills & jd_skills)
    missing_skills = sorted(jd_skills - resume_skills)
    skill_coverage = (len(matched_skills) / len(jd_skills)) if jd_skills else semantic_sim

    resume_tokens = set(normalize_tokens(resume_text))
    jd_tokens = [t for t in normalize_tokens(job_description) if t not in resume_tokens]
    missing_keywords: List[str] = []
    seen = set()
    for tok in jd_tokens:
        if tok not in seen:
            seen.add(tok)
            missing_keywords.append(tok)
        if len(missing_keywords) >= 10:
            break

    composite = round((0.6 * skill_coverage + 0.4 * semantic_sim) * 100, 1)

    return {
        "overall_match_score": min(100.0, composite),
        "semantic_similarity": semantic_sim,
        "skill_coverage": round(skill_coverage, 4),
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "missing_keywords": missing_keywords,
    }
