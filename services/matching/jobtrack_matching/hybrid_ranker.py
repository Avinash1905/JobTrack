"""Hybrid multi-factor job ranker combining Okapi BM25, TF-IDF cosine, skill coverage, and RRF."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence

from .bm25_tfidf import BM25Index, tfidf_cosine_similarity


SKILL_SYNONYMS: Dict[str, str] = {
    "ts": "typescript",
    "js": "javascript",
    "postgres": "postgresql",
    "psql": "postgresql",
    "k8s": "kubernetes",
    "nodejs": "node.js",
    "node": "node.js",
    "reactjs": "react",
    "ml": "machine learning",
}

SENIORITY_ORDER: Dict[str, int] = {
    "intern": 0,
    "entry": 1,
    "associate": 2,
    "mid": 3,
    "senior": 4,
    "staff": 5,
    "principal": 6,
    "executive": 7,
}


def canonical_skill(token: str) -> str:
    cleaned = token.strip().lower()
    return SKILL_SYNONYMS.get(cleaned, cleaned)


@dataclass
class CandidateMatchProfile:
    resume_text: str
    must_have_skills: List[str]
    nice_to_have_skills: List[str] = field(default_factory=list)
    preferred_work_modes: List[str] = field(default_factory=lambda: ["remote", "hybrid"])
    min_base_salary: float = 130000.0
    target_level: str = "senior"
    weight_skills: float = 0.40
    weight_lexical: float = 0.25
    weight_salary: float = 0.15
    weight_location: float = 0.10
    weight_level: float = 0.10


@dataclass
class JobCandidateItem:
    job_id: str
    company_name: str
    title: str
    description: str
    required_skills: List[str] = field(default_factory=list)
    nice_to_have_skills: List[str] = field(default_factory=list)
    work_mode: str = "remote"
    experience_level: str = "senior"
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None


@dataclass
class HybridRankedJob:
    job_id: str
    company_name: str
    title: str
    overall_score: float
    rrf_fusion_score: float
    skill_score: float
    lexical_score: float
    bm25_raw: float
    salary_score: float
    location_score: float
    level_score: float
    matched_skills: List[str] = field(default_factory=list)
    missing_skills: List[str] = field(default_factory=list)
    recommendation_band: str = "tailor_and_apply"


def _compute_salary_fit(
    candidate_min: float,
    salary_min: Optional[float],
    salary_max: Optional[float],
) -> float:
    if salary_max is None and salary_min is None:
        return 72.0
    high = salary_max if salary_max is not None else float(salary_min or candidate_min)
    low = salary_min if salary_min is not None else high * 0.85
    if low >= candidate_min:
        return 100.0
    if high >= candidate_min:
        ratio = (high - candidate_min) / max(1.0, high - low)
        return round(74.0 + min(1.0, ratio) * 26.0, 2)
    shortfall_pct = (candidate_min - high) / max(1.0, candidate_min)
    return round(max(12.0, 70.0 - shortfall_pct * 115.0), 2)


def _compute_level_fit(candidate_level: str, job_level: str) -> float:
    c_idx = SENIORITY_ORDER.get(candidate_level.lower(), 4)
    j_idx = SENIORITY_ORDER.get(job_level.lower(), 4)
    diff = abs(c_idx - j_idx)
    if diff == 0:
        return 100.0
    if diff == 1:
        return 82.0
    return float(max(20, 100 - diff * 24))


def rank_jobs_hybrid(
    profile: CandidateMatchProfile,
    jobs: Sequence[JobCandidateItem],
    rrf_k: int = 60,
) -> List[HybridRankedJob]:
    """Rank jobs using multi-factor hybrid scoring and Reciprocal Rank Fusion."""
    if not jobs:
        return []

    bm25_docs = [(j.job_id, f"{j.title} {j.company_name} {j.description}") for j in jobs]
    bm25_index = BM25Index(bm25_docs)
    query_text = " ".join(
        [profile.resume_text, *profile.must_have_skills, *profile.nice_to_have_skills]
    )
    bm25_scores = dict(bm25_index.score_query(query_text))
    bm25_max = max(bm25_scores.values()) if bm25_scores else 1.0
    bm25_norm_denom = max(1e-6, bm25_max)

    cand_skill_set = {
        canonical_skill(s)
        for s in [*profile.must_have_skills, *profile.nice_to_have_skills]
        if s.strip()
    }
    pref_modes = {m.strip().lower() for m in profile.preferred_work_modes}

    # First pass computes feature vectors
    preliminary: List[HybridRankedJob] = []
    w_total = max(
        1e-6,
        profile.weight_skills
        + profile.weight_lexical
        + profile.weight_salary
        + profile.weight_location
        + profile.weight_level,
    )

    for job in jobs:
        matched: List[str] = []
        missing: List[str] = []
        for req in job.required_skills:
            if canonical_skill(req) in cand_skill_set:
                matched.append(req)
            else:
                missing.append(req)

        if job.required_skills:
            req_cov = ((len(job.required_skills) - len(missing)) / len(job.required_skills)) * 100.0
        else:
            req_cov = 70.0

        nice_hits = sum(
            1 for n in job.nice_to_have_skills if canonical_skill(n) in cand_skill_set
        )
        nice_cov = (
            (nice_hits / len(job.nice_to_have_skills)) * 100.0
            if job.nice_to_have_skills
            else 75.0
        )
        skill_score = round(req_cov * 0.8 + nice_cov * 0.2, 2)

        bm25_raw = bm25_scores.get(job.job_id, 0.0)
        bm25_scaled = (bm25_raw / bm25_norm_denom) * 100.0
        cosine_scaled = tfidf_cosine_similarity(query_text, job.description) * 100.0
        lexical_score = round(bm25_scaled * 0.55 + cosine_scaled * 0.45, 2)

        salary_score = _compute_salary_fit(
            profile.min_base_salary, job.salary_min, job.salary_max
        )
        location_score = 100.0 if job.work_mode.lower() in pref_modes else 58.0
        level_score = _compute_level_fit(profile.target_level, job.experience_level)

        overall = round(
            (
                skill_score * profile.weight_skills
                + lexical_score * profile.weight_lexical
                + salary_score * profile.weight_salary
                + location_score * profile.weight_location
                + level_score * profile.weight_level
            )
            / w_total,
            2,
        )

        if overall >= 78.0 and len(missing) <= 1:
            band = "strong_apply"
        elif overall >= 62.0 and len(missing) <= 3:
            band = "tailor_and_apply"
        elif overall >= 46.0:
            band = "stretch_role"
        else:
            band = "low_fit"

        preliminary.append(
            HybridRankedJob(
                job_id=job.job_id,
                company_name=job.company_name,
                title=job.title,
                overall_score=overall,
                rrf_fusion_score=0.0,
                skill_score=skill_score,
                lexical_score=lexical_score,
                bm25_raw=bm25_raw,
                salary_score=salary_score,
                location_score=location_score,
                level_score=level_score,
                matched_skills=matched,
                missing_skills=missing,
                recommendation_band=band,
            )
        )

    # Reciprocal Rank Fusion over skill rank + lexical rank + overall rank
    skill_ranked = sorted(preliminary, key=lambda r: r.skill_score, reverse=True)
    lex_ranked = sorted(preliminary, key=lambda r: r.lexical_score, reverse=True)
    overall_ranked = sorted(preliminary, key=lambda r: r.overall_score, reverse=True)

    rrf_map: Dict[str, float] = {j.job_id: 0.0 for j in preliminary}
    for rank_idx, item in enumerate(skill_ranked, start=1):
        rrf_map[item.job_id] += 1.0 / (rrf_k + rank_idx)
    for rank_idx, item in enumerate(lex_ranked, start=1):
        rrf_map[item.job_id] += 1.0 / (rrf_k + rank_idx)
    for rank_idx, item in enumerate(overall_ranked, start=1):
        rrf_map[item.job_id] += 1.0 / (rrf_k + rank_idx)

    for item in preliminary:
        item.rrf_fusion_score = round(rrf_map[item.job_id] * 100.0, 4)

    preliminary.sort(key=lambda r: (r.overall_score, r.rrf_fusion_score), reverse=True)
    return preliminary


def compute_ndcg_at_k(relevances: Sequence[float], k: int = 5) -> float:
    """Compute Normalized Discounted Cumulative Gain at rank cutoff k."""
    import math

    top_k = list(relevances[:k])
    if not top_k:
        return 0.0
    dcg = sum(((2.0 ** rel) - 1.0) / math.log2(idx + 2) for idx, rel in enumerate(top_k))
    ideal = sorted(top_k, reverse=True)
    idcg = sum(((2.0 ** rel) - 1.0) / math.log2(idx + 2) for idx, rel in enumerate(ideal))
    if idcg <= 0.0:
        return 0.0
    return round(dcg / idcg, 4)


def ab_compare_profiles_for_job(
    profiles: Sequence[Tuple[str, CandidateMatchProfile]],
    job: JobCandidateItem,
) -> List[Dict[str, object]]:
    """Evaluate multiple resume profiles against one target job to identify best variant."""
    results: List[Dict[str, object]] = []
    for label, prof in profiles:
        ranked = rank_jobs_hybrid(prof, [job])
        if not ranked:
            continue
        top = ranked[0]
        results.append(
            {
                "profile_label": label,
                "overall_score": top.overall_score,
                "skill_score": top.skill_score,
                "lexical_score": top.lexical_score,
                "matched_skills": top.matched_skills,
                "missing_skills": top.missing_skills,
                "recommendation_band": top.recommendation_band,
            }
        )
    results.sort(key=lambda r: float(r["overall_score"]), reverse=True)
    return results


def suggest_resume_keyword_insertions(
    profile: CandidateMatchProfile,
    job: JobCandidateItem,
    limit: int = 8,
) -> List[str]:
    """Identify high-value skills and tokens in the job missing from the candidate profile."""
    cand_set = {
        canonical_skill(s)
        for s in [*profile.must_have_skills, *profile.nice_to_have_skills]
    }
    resume_lower = profile.resume_text.lower()
    suggestions: List[str] = []

    for skill in [*job.required_skills, *job.nice_to_have_skills]:
        norm = canonical_skill(skill)
        if norm not in cand_set and norm not in resume_lower and skill not in suggestions:
            suggestions.append(skill)
        if len(suggestions) >= limit:
            break
    return suggestions
