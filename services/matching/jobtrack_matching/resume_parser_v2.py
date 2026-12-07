"""Resume Parser v2: multi-pass section segmentation, NER, YoE merging, and ATS scoring."""

from __future__ import annotations

import json
import re
import sys
from dataclasses import asdict, dataclass, field
from typing import Dict, List, Optional, Sequence, Tuple


CANONICAL_SECTION_SYNONYMS: Dict[str, Tuple[str, ...]] = {
    "summary": ("summary", "profile", "about", "objective", "career summary", "executive summary"),
    "experience": ("experience", "work experience", "employment", "professional experience", "career history", "internships"),
    "education": ("education", "academic background", "academics", "qualifications"),
    "projects": ("projects", "key projects", "selected projects", "personal projects", "open source"),
    "skills": ("skills", "technical skills", "core competencies", "technologies", "tech stack"),
    "certifications": ("certifications", "licenses", "certificates"),
    "publications": ("publications", "papers", "talks"),
    "awards": ("awards", "honors", "recognition"),
}

SKILL_CORPUS: Dict[str, Tuple[str, Tuple[str, ...]]] = {
    "TypeScript": ("language", ("typescript",)),
    "JavaScript": ("language", ("javascript", "ecmascript")),
    "Python": ("language", ("python", "python3")),
    "Go": ("language", ("golang", "go")),
    "Rust": ("language", ("rust",)),
    "Java": ("language", ("java",)),
    "C++": ("language", ("c++", "cpp")),
    "SQL": ("language", ("sql", "t-sql")),
    "React": ("framework", ("react", "reactjs", "react.js")),
    "Next.js": ("framework", ("next.js", "nextjs")),
    "Node.js": ("framework", ("node.js", "nodejs")),
    "FastAPI": ("framework", ("fastapi",)),
    "Django": ("framework", ("django",)),
    "PostgreSQL": ("database", ("postgresql", "postgres")),
    "SQLite": ("database", ("sqlite", "sqlite3", "fts5")),
    "Redis": ("database", ("redis",)),
    "MongoDB": ("database", ("mongodb",)),
    "AWS": ("cloud", ("aws", "amazon web services", "eks", "lambda", "s3")),
    "GCP": ("cloud", ("gcp", "google cloud", "bigquery")),
    "Docker": ("cloud", ("docker",)),
    "Kubernetes": ("cloud", ("kubernetes", "k8s")),
    "Terraform": ("tooling", ("terraform",)),
    "Kafka": ("architecture", ("kafka", "apache kafka")),
    "GraphQL": ("architecture", ("graphql",)),
    "gRPC": ("architecture", ("grpc", "protobuf")),
    "Distributed Systems": ("architecture", ("distributed systems", "microservices")),
    "OpenTelemetry": ("tooling", ("opentelemetry", "prometheus", "grafana")),
    "PyTorch": ("ml_ai", ("pytorch",)),
    "LLM / RAG": ("ml_ai", ("llm", "rag", "embeddings", "langchain")),
}

STRONG_VERBS = frozenset({
    "architected", "engineered", "designed", "spearheaded", "launched", "scaled",
    "optimized", "reduced", "accelerated", "eliminated", "automated", "built",
    "migrated", "consolidated", "implemented", "delivered", "mentored", "established",
    "pioneered", "orchestrated", "streamlined", "refactored", "hardened", "led",
})

WEAK_VERBS = frozenset({
    "helped", "assisted", "worked", "handled", "participated", "responsible", "supported",
})

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}")
URL_RE = re.compile(r"https?://[^\s)>]+", re.IGNORECASE)
METRIC_RE = re.compile(
    r"(?:\$\d[\d,.]*[kmb]?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?x|\b\d[\d,.]*\s*(?:ms|sec|s|rps|qps|tps|users|customers|hrs|hours|days|services)\b)",
    re.IGNORECASE,
)
DATE_RANGE_RE = re.compile(
    r"(?P<start>(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\s*\d{4})\s*[-–—to]+\s*"
    r"(?P<end>present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\s*\d{4})",
    re.IGNORECASE,
)


@dataclass
class SectionChunk:
    canonical_type: str
    raw_heading: str
    start_line: int
    end_line: int
    content_text: str
    line_count: int


@dataclass
class ExtractedSkill:
    canonical: str
    category: str
    section_type: str
    confidence: float


@dataclass
class BulletEvaluation:
    section_type: str
    bullet_index: int
    bullet_text: str
    lead_verb: Optional[str]
    verb_strength: str
    has_metric: bool
    extracted_metrics: List[str] = field(default_factory=list)
    impact_score: int = 0
    rewrite_hint: str = ""


@dataclass
class AtsDiagnostic:
    rule_code: str
    severity: str
    category: str
    message: str
    remediation: str


@dataclass
class ResumeParseV2Result:
    candidate_name_guess: str
    email: Optional[str]
    phone: Optional[str]
    github_url: Optional[str]
    linkedin_url: Optional[str]
    portfolio_url: Optional[str]
    estimated_yoe: float
    overall_ats_score: int
    quantification_ratio: float
    word_count: int
    sections: List[SectionChunk]
    skills: List[ExtractedSkill]
    bullets: List[BulletEvaluation]
    diagnostics: List[AtsDiagnostic]


def _classify_heading(line: str) -> Optional[str]:
    cleaned = re.sub(r"^[#*_\-\s]+|[#*:_\-\s]+$", "", line).lower().strip()
    if not cleaned or len(cleaned) > 48:
        return None
    for canonical, aliases in CANONICAL_SECTION_SYNONYMS.items():
        if cleaned in aliases:
            return canonical
    return None


def _estimate_merged_yoe(lines: Sequence[str], current_year: int = 2026) -> float:
    spans: List[Tuple[int, int]] = []
    for line in lines:
        for match in DATE_RANGE_RE.finditer(line):
            start_digits = re.findall(r"\d{4}", match.group("start"))
            end_raw = match.group("end").lower()
            end_digits = (
                [str(current_year)]
                if ("present" in end_raw or "current" in end_raw)
                else re.findall(r"\d{4}", end_raw)
            )
            if start_digits and end_digits:
                s_y = int(start_digits[0])
                e_y = int(end_digits[0])
                if 1985 <= s_y <= e_y <= current_year + 1:
                    spans.append((s_y, e_y))

    if not spans:
        return 0.0

    spans.sort(key=lambda item: item[0])
    merged: List[List[int]] = []
    for s_y, e_y in spans:
        if not merged or s_y > merged[-1][1]:
            merged.append([s_y, e_y])
        elif e_y > merged[-1][1]:
            merged[-1][1] = e_y

    total = sum(max(0.5, float(e - s)) for s, e in merged)
    return round(min(40.0, total), 1)


def _extract_skills(text: str, section_type: str) -> List[ExtractedSkill]:
    lower = text.lower()
    results: List[ExtractedSkill] = []
    seen = set()
    for canonical, (category, aliases) in SKILL_CORPUS.items():
        for alias in aliases:
            pattern = re.compile(rf"(?:^|[^a-z0-9+#.]){re.escape(alias)}(?:$|[^a-z0-9+#.])")
            if pattern.search(lower):
                if canonical not in seen:
                    seen.add(canonical)
                    conf = 0.96 if section_type == "skills" else 0.88
                    results.append(ExtractedSkill(canonical, category, section_type, conf))
                break
    return results


def parse_resume_v2(raw_text: str) -> ResumeParseV2Result:
    """Parse resume text/markdown into sections, skills, quantified bullets, and ATS diagnostics."""
    lines = raw_text.splitlines()
    non_empty = [ln.strip() for ln in lines if ln.strip()]
    name_guess = re.sub(r"^[#\s]+", "", non_empty[0]).strip()[:100] if non_empty else "Unknown Candidate"

    email_m = EMAIL_RE.search(raw_text)
    phone_m = PHONE_RE.search(raw_text)
    urls = URL_RE.findall(raw_text)
    github_url = next((u for u in urls if "github.com" in u.lower()), None)
    linkedin_url = next((u for u in urls if "linkedin.com" in u.lower()), None)
    portfolio_url = next((u for u in urls if u != github_url and u != linkedin_url), None)

    sections: List[SectionChunk] = []
    cur_type = "header"
    cur_heading = "Header"
    cur_start = 1
    buf: List[str] = []

    def flush(end_line: int) -> None:
        content = "\n".join(buf).strip()
        if content:
            sections.append(
                SectionChunk(
                    canonical_type=cur_type,
                    raw_heading=cur_heading,
                    start_line=cur_start,
                    end_line=end_line,
                    content_text=content,
                    line_count=len(buf),
                )
            )

    for idx, line in enumerate(lines):
        heading = _classify_heading(line)
        if heading:
            flush(idx)
            cur_type = heading
            cur_heading = re.sub(r"^[#*\s]+|[:\s]+$", "", line).strip() or heading
            cur_start = idx + 1
            buf = []
        else:
            buf.append(line)
    flush(len(lines))

    skills: List[ExtractedSkill] = []
    seen_skills = set()
    for sec in sections:
        for sk in _extract_skills(sec.content_text, sec.canonical_type):
            if sk.canonical not in seen_skills:
                seen_skills.add(sk.canonical)
                skills.append(sk)

    exp_lines = [
        ln
        for sec in sections
        if sec.canonical_type == "experience"
        for ln in sec.content_text.splitlines()
    ]
    estimated_yoe = _estimate_merged_yoe(exp_lines if exp_lines else lines)

    bullets: List[BulletEvaluation] = []
    bullet_idx = 0
    for sec in sections:
        if sec.canonical_type not in ("experience", "projects"):
            continue
        for line in sec.content_text.splitlines():
            stripped = line.strip()
            if not re.match(r"^[-*•\u2022]\s+", stripped):
                continue
            clean = re.sub(r"^[-*•\u2022]\s+", "", stripped).strip()
            if len(clean) < 8:
                continue
            bullet_idx += 1
            first_tok = clean.split()[0] if clean.split() else ""
            lead_verb = re.sub(r"[^a-zA-Z-]", "", first_tok) or None
            verb_lc = (lead_verb or "").lower()
            if not verb_lc:
                strength = "none"
            elif verb_lc in STRONG_VERBS:
                strength = "strong"
            elif verb_lc in WEAK_VERBS:
                strength = "weak"
            else:
                strength = "moderate"

            metrics = list(dict.fromkeys(m.strip() for m in METRIC_RE.findall(clean)))
            has_metric = len(metrics) > 0
            score = 25
            score += 30 if strength == "strong" else (18 if strength == "moderate" else 5)
            score += 32 if len(metrics) >= 2 else (24 if len(metrics) == 1 else 0)
            score += 13 if 50 <= len(clean) <= 210 else (6 if len(clean) > 210 else 0)

            hint = "Strong quantified impact bullet."
            if strength in ("weak", "none"):
                hint = "Lead with a strong engineering verb (Architected, Engineered, Reduced)."
            elif not has_metric:
                hint = "Add measurable outcome metrics (%, $, ms latency, or throughput)."

            bullets.append(
                BulletEvaluation(
                    section_type=sec.canonical_type,
                    bullet_index=bullet_idx,
                    bullet_text=clean,
                    lead_verb=lead_verb,
                    verb_strength=strength,
                    has_metric=has_metric,
                    extracted_metrics=metrics,
                    impact_score=min(100, score),
                    rewrite_hint=hint,
                )
            )

    word_count = len(re.findall(r"\S+", raw_text))
    quant_ratio = round(sum(1 for b in bullets if b.has_metric) / len(bullets), 3) if bullets else 0.0

    diagnostics: List[AtsDiagnostic] = []
    sec_types = {s.canonical_type for s in sections}
    if not email_m:
        diagnostics.append(
            AtsDiagnostic("MISSING_EMAIL", "critical", "contact", "No email address detected.", "Add an email in the header.")
        )
    if "experience" not in sec_types:
        diagnostics.append(
            AtsDiagnostic("MISSING_EXPERIENCE", "critical", "structure", "Missing Experience heading.", "Use a clear Experience heading.")
        )
    if bullets and quant_ratio < 0.4:
        diagnostics.append(
            AtsDiagnostic("LOW_QUANTIFICATION", "warning", "quantification", "Under 40% of bullets include metrics.", "Quantify outcomes across roles.")
        )

    ats = 40
    if email_m:
        ats += 12
    if phone_m:
        ats += 5
    if "experience" in sec_types:
        ats += 12
    if "skills" in sec_types:
        ats += 8
    if "education" in sec_types:
        ats += 5
    ats += round(quant_ratio * 18)
    if 220 <= word_count <= 950:
        ats += 8
    crit_penalty = sum(10 for d in diagnostics if d.severity == "critical")
    overall_ats = max(0, min(100, ats - crit_penalty))

    return ResumeParseV2Result(
        candidate_name_guess=name_guess,
        email=email_m.group(0) if email_m else None,
        phone=phone_m.group(0).strip() if phone_m else None,
        github_url=github_url,
        linkedin_url=linkedin_url,
        portfolio_url=portfolio_url,
        estimated_yoe=estimated_yoe,
        overall_ats_score=overall_ats,
        quantification_ratio=quant_ratio,
        word_count=word_count,
        sections=sections,
        skills=skills,
        bullets=bullets,
        diagnostics=diagnostics,
    )


def main() -> None:
    raw = sys.stdin.read()
    result = parse_resume_v2(raw)
    print(json.dumps(asdict(result), indent=2))


if __name__ == "__main__":
    main()
