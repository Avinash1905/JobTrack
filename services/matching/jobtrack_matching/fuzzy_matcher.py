"""Fuzzy string matching and job/company deduplication using Levenshtein and Jaro-Winkler."""

from __future__ import annotations

import re
from typing import Dict, List, Tuple


def normalize_entity_name(name: str) -> str:
    cleaned = re.sub(r"\b(inc|llc|ltd|corp|corporation|technologies|tech|labs|solutions|pvt)\b\.?", "", name.lower())
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def levenshtein_distance(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)

    prev = list(range(len(b) + 1))
    for i, ch_a in enumerate(a, start=1):
        curr = [i]
        for j, ch_b in enumerate(b, start=1):
            cost = 0 if ch_a == ch_b else 1
            curr.append(min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost))
        prev = curr
    return prev[-1]


def jaro_similarity(s1: str, s2: str) -> float:
    if s1 == s2:
        return 1.0
    len1, len2 = len(s1), len(s2)
    if len1 == 0 or len2 == 0:
        return 0.0

    match_dist = max(0, max(len1, len2) // 2 - 1)
    s1_matches = [False] * len1
    s2_matches = [False] * len2
    matches = 0
    transpositions = 0

    for i in range(len1):
        start = max(0, i - match_dist)
        end = min(i + match_dist + 1, len2)
        for j in range(start, end):
            if s2_matches[j] or s1[i] != s2[j]:
                continue
            s1_matches[i] = True
            s2_matches[j] = True
            matches += 1
            break

    if matches == 0:
        return 0.0

    k = 0
    for i in range(len1):
        if not s1_matches[i]:
            continue
        while not s2_matches[k]:
            k += 1
        if s1[i] != s2[k]:
            transpositions += 1
        k += 1

    return (matches / len1 + matches / len2 + (matches - transpositions / 2.0) / matches) / 3.0


def jaro_winkler_similarity(s1: str, s2: str, prefix_scale: float = 0.1) -> float:
    jaro = jaro_similarity(s1, s2)
    prefix = 0
    for ch1, ch2 in zip(s1[:4], s2[:4]):
        if ch1 == ch2:
            prefix += 1
        else:
            break
    return round(jaro + prefix * prefix_scale * (1.0 - jaro), 4)


def cluster_duplicate_jobs(
    postings: List[Dict[str, str]],
    similarity_threshold: float = 0.88,
) -> List[List[str]]:
    """Cluster duplicate job postings based on normalized company + title Jaro-Winkler similarity."""
    clusters: List[List[str]] = []
    representatives: List[str] = []

    for job in postings:
        job_id = str(job.get("id", ""))
        key = f"{normalize_entity_name(job.get('company', ''))}::{normalize_entity_name(job.get('title', ''))}"
        matched_idx = None
        for idx, rep in enumerate(representatives):
            if jaro_winkler_similarity(key, rep) >= similarity_threshold:
                matched_idx = idx
                break
        if matched_idx is not None:
            clusters[matched_idx].append(job_id)
        else:
            representatives.append(key)
            clusters.append([job_id])

    return clusters
