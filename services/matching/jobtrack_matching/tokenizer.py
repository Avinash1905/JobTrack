"""Text tokenization, stemming, n-gram extraction, and technical synonym normalization."""

import re
from typing import Dict, List, Set

STOPWORDS: Set[str] = {
    "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from",
    "has", "have", "he", "in", "is", "it", "its", "of", "on", "or", "that",
    "the", "to", "was", "were", "will", "with", "you", "your", "we", "our",
    "this", "they", "their", "can", "could", "should", "would", "may", "must",
    "about", "above", "after", "again", "all", "also", "any", "because", "been",
    "before", "being", "between", "both", "during", "each", "few", "more", "most",
    "other", "over", "same", "some", "such", "than", "then", "there", "these",
    "those", "through", "under", "until", "very", "what", "when", "where", "which",
    "while", "who", "whom", "why", "into", "using", "used", "work", "working",
}

TECH_SYNONYMS: Dict[str, str] = {
    "ts": "typescript",
    "js": "javascript",
    "py": "python",
    "postgres": "postgresql",
    "psql": "postgresql",
    "k8s": "kubernetes",
    "node": "nodejs",
    "node.js": "nodejs",
    "reactjs": "react",
    "react.js": "react",
    "nextjs": "nextjs",
    "next.js": "nextjs",
    "vuejs": "vue",
    "vue.js": "vue",
    "golang": "go",
    "csharp": "c#",
    "cpp": "c++",
    "aws": "amazon_web_services",
    "gcp": "google_cloud",
    "ml": "machine_learning",
    "ai": "artificial_intelligence",
    "ci/cd": "cicd",
    "ci-cd": "cicd",
    "rest": "rest_api",
    "restful": "rest_api",
    "graphql": "graphql",
    "sql": "sql",
    "nosql": "nosql",
    "tdd": "test_driven_development",
}

_TOKEN_RE = re.compile(r"[a-z0-9][a-z0-9\+\#\.\-\/]*")


def canonicalize_skill(raw: str) -> str:
    """Normalize a raw skill phrase into a canonical lowercase token."""
    cleaned = raw.strip().lower()
    if cleaned in TECH_SYNONYMS:
        return TECH_SYNONYMS[cleaned]
    collapsed = re.sub(r"\s+", "_", cleaned)
    return TECH_SYNONYMS.get(collapsed, collapsed)


def simple_stem(word: str) -> str:
    """Apply lightweight suffix stripping suitable for English technical prose."""
    if len(word) <= 4 or "_" in word or "#" in word or "+" in word:
        return word
    for suffix in ("izations", "ational", "fulness", "ousness", "iveness", "ements", "ments", "ations", "ities"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            return word[: -len(suffix)]
    for suffix in ("ing", "ed", "ies", "es", "ly", "er", "s"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            if suffix == "ies":
                return word[:-3] + "y"
            return word[: -len(suffix)]
    return word


def normalize_tokens(text: str, stem: bool = True, keep_stopwords: bool = False) -> List[str]:
    """Tokenize, map tech synonyms, filter stopwords, and optionally stem tokens."""
    if not text:
        return []
    raw_tokens = _TOKEN_RE.findall(text.lower())
    out: List[str] = []
    for tok in raw_tokens:
        tok = tok.strip(".-/")
        if not tok:
            continue
        if tok in TECH_SYNONYMS:
            mapped = TECH_SYNONYMS[tok]
            out.append(mapped)
            continue
        if not keep_stopwords and tok in STOPWORDS:
            continue
        if len(tok) == 1 and tok not in {"c", "r"}:
            continue
        out.append(simple_stem(tok) if stem else tok)
    return out


def extract_ngrams(tokens: List[str], n: int = 2) -> List[str]:
    """Generate sliding n-grams from normalized tokens."""
    if n <= 1:
        return list(tokens)
    if len(tokens) < n:
        return []
    return [" ".join(tokens[i : i + n]) for i in range(len(tokens) - n + 1)]
