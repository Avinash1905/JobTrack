"""Structured resume plain-text and markdown section parser."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional


SECTION_PATTERNS: Dict[str, tuple[str, ...]] = {
    "summary": ("summary", "profile", "about", "objective", "career summary"),
    "experience": ("experience", "work experience", "employment", "career history", "internships"),
    "education": ("education", "academic background", "academics", "qualifications"),
    "projects": ("projects", "key projects", "selected projects", "personal projects"),
    "skills": ("skills", "technical skills", "core competencies", "technologies", "tech stack"),
    "certifications": ("certifications", "licenses", "certificates", "awards"),
}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}")
URL_RE = re.compile(r"https?://[^\s)>]+")
DATE_RANGE_RE = re.compile(
    r"(?P<start>(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\s*\d{4})\s*[-–—to]+\s*"
    r"(?P<end>present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\s*\d{4})",
    re.IGNORECASE,
)
METRIC_RE = re.compile(r"(\d+(?:\.\d+)?%|\$\d[\d,.]*[km]?|\b\d+(?:\.\d+)?x\b|\b\d+\s*(?:ms|sec|rps|qps|users|requests)\b)", re.IGNORECASE)


@dataclass
class ContactMetadata:
    email: Optional[str] = None
    phone: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    other_urls: List[str] = field(default_factory=list)


@dataclass
class ParsedResumeDocument:
    name_guess: str
    contact: ContactMetadata
    sections: Dict[str, List[str]]
    bullets: List[str]
    quantified_bullets: List[str]
    estimated_years_experience: float
    quantification_ratio: float


def _match_section_heading(line: str) -> Optional[str]:
    cleaned = re.sub(r"^[#*_\-\s]+|[#*:_\-\s]+$", "", line).lower().strip()
    if not cleaned or len(cleaned) > 48:
        return None
    for canonical, aliases in SECTION_PATTERNS.items():
        if cleaned in aliases:
            return canonical
    return None


def _extract_contact(text: str) -> ContactMetadata:
    email_match = EMAIL_RE.search(text)
    phone_match = PHONE_RE.search(text)
    urls = URL_RE.findall(text)

    github_url = next((u for u in urls if "github.com" in u.lower()), None)
    linkedin_url = next((u for u in urls if "linkedin.com" in u.lower()), None)
    other_urls = [u for u in urls if u != github_url and u != linkedin_url]

    return ContactMetadata(
        email=email_match.group(0) if email_match else None,
        phone=phone_match.group(0).strip() if phone_match else None,
        github_url=github_url,
        linkedin_url=linkedin_url,
        other_urls=other_urls,
    )


def _estimate_yoe(experience_lines: List[str], current_year: int = 2026) -> float:
    years: List[int] = []
    for line in experience_lines:
        for match in DATE_RANGE_RE.finditer(line):
            start_digits = re.findall(r"\d{4}", match.group("start"))
            end_raw = match.group("end").lower()
            end_digits = [str(current_year)] if ("present" in end_raw or "current" in end_raw) else re.findall(r"\d{4}", end_raw)
            if start_digits and end_digits:
                years.append(int(start_digits[0]))
                years.append(int(end_digits[0]))
    if len(years) < 2:
        return 0.0
    span = max(years) - min(years)
    return float(max(0, min(40, span)))


def parse_resume_text(raw_text: str) -> ParsedResumeDocument:
    """Parse raw resume text into contact info, canonical sections, and quantified bullets."""
    lines = [line.rstrip() for line in raw_text.splitlines()]
    non_empty = [line.strip() for line in lines if line.strip()]
    name_guess = non_empty[0] if non_empty else "Unknown Candidate"
    name_guess = re.sub(r"^[#\s]+", "", name_guess).strip()

    sections: Dict[str, List[str]] = {k: [] for k in SECTION_PATTERNS}
    sections["header"] = []

    current_section = "header"
    bullets: List[str] = []

    for line in non_empty:
        heading = _match_section_heading(line)
        if heading:
            current_section = heading
            continue
        sections[current_section].append(line)
        stripped_bullet = re.match(r"^(?:[-*•+]|\d+\.)\s+(.*)$", line)
        if stripped_bullet:
            bullets.append(stripped_bullet.group(1).strip())

    quantified_bullets = [b for b in bullets if METRIC_RE.search(b)]
    ratio = round(len(quantified_bullets) / len(bullets), 3) if bullets else 0.0
    exp_lines = sections["experience"] or non_empty
    yoe = _estimate_yoe(exp_lines)

    return ParsedResumeDocument(
        name_guess=name_guess,
        contact=_extract_contact(raw_text),
        sections=sections,
        bullets=bullets,
        quantified_bullets=quantified_bullets,
        estimated_years_experience=yoe,
        quantification_ratio=ratio,
    )
