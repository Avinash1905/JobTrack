"""Pure-Python TF-IDF cosine similarity and Okapi BM25 ranking engine."""

import math
from collections import Counter
from typing import Dict, Iterable, List, Tuple

from .tokenizer import normalize_tokens


def compute_tf(tokens: List[str]) -> Dict[str, float]:
    """Compute sublinear term frequency weights."""
    counts = Counter(tokens)
    if not counts:
        return {}
    return {term: 1.0 + math.log(count) for term, count in counts.items()}


def tfidf_cosine_similarity(text_a: str, text_b: str) -> float:
    """Compute TF-IDF weighted cosine similarity in [0.0, 1.0] across two texts."""
    tokens_a = normalize_tokens(text_a)
    tokens_b = normalize_tokens(text_b)
    if not tokens_a or not tokens_b:
        return 0.0

    vocab = set(tokens_a) | set(tokens_b)
    df: Dict[str, int] = {}
    set_a, set_b = set(tokens_a), set(tokens_b)
    for term in vocab:
        df[term] = int(term in set_a) + int(term in set_b)

    idf = {term: math.log((2.0 + 1.0) / (df[term] + 1.0)) + 1.0 for term in vocab}
    tf_a = compute_tf(tokens_a)
    tf_b = compute_tf(tokens_b)

    vec_a = {t: tf_a.get(t, 0.0) * idf[t] for t in vocab}
    vec_b = {t: tf_b.get(t, 0.0) * idf[t] for t in vocab}

    dot = sum(vec_a[t] * vec_b[t] for t in vocab)
    norm_a = math.sqrt(sum(v * v for v in vec_a.values()))
    norm_b = math.sqrt(sum(v * v for v in vec_b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return round(min(1.0, max(0.0, dot / (norm_a * norm_b))), 4)


class BM25Index:
    """In-memory Okapi BM25 document ranker for job-to-resume matching."""

    def __init__(self, documents: Iterable[Tuple[str, str]], k1: float = 1.5, b: float = 0.75) -> None:
        self.k1 = k1
        self.b = b
        self.doc_ids: List[str] = []
        self.doc_tokens: List[List[str]] = []
        self.doc_tfs: List[Counter] = []
        self.df: Counter = Counter()

        for doc_id, text in documents:
            toks = normalize_tokens(text)
            self.doc_ids.append(doc_id)
            self.doc_tokens.append(toks)
            tf = Counter(toks)
            self.doc_tfs.append(tf)
            for term in tf.keys():
                self.df[term] += 1

        self.num_docs = len(self.doc_ids)
        total_len = sum(len(t) for t in self.doc_tokens)
        self.avg_doc_len = (total_len / self.num_docs) if self.num_docs > 0 else 1.0

    def _idf(self, term: str) -> float:
        df = self.df.get(term, 0)
        return math.log(((self.num_docs - df + 0.5) / (df + 0.5)) + 1.0)

    def score_query(self, query_text: str) -> List[Tuple[str, float]]:
        """Score all indexed documents against query_text sorted descending."""
        if self.num_docs == 0:
            return []
        q_tokens = normalize_tokens(query_text)
        if not q_tokens:
            return [(doc_id, 0.0) for doc_id in self.doc_ids]

        scores: List[Tuple[str, float]] = []
        for idx, doc_id in enumerate(self.doc_ids):
            doc_len = len(self.doc_tokens[idx])
            tf_map = self.doc_tfs[idx]
            score = 0.0
            for q_term in q_tokens:
                freq = tf_map.get(q_term, 0)
                if freq == 0:
                    continue
                idf = self._idf(q_term)
                denom = freq + self.k1 * (1.0 - self.b + self.b * (doc_len / self.avg_doc_len))
                score += idf * ((freq * (self.k1 + 1.0)) / denom)
            scores.append((doc_id, round(score, 4)))

        scores.sort(key=lambda item: item[1], reverse=True)
        return scores
