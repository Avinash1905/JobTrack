"""Job description parser extracting must-have vs preferred requirements and YOE bounds."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import List, Optional

from .tokenizer import canonicalize_skill, normalize_tokens


YOE_RANGE_RE = re.compile(r"(\d{1,2})\s*[-–to]+\s*(\d{1,2})\+?\s*(?:years?|yrs?)", re.IGNORECASE)
YOE_MIN_RE = re.compile(r"(?:at least|minimum|min\.?|with)?\s*(\d{1,2})\+?\s*(?:years?|yrs?)\s*(?:of\s+experience)?", re.IGNORECASE)


@dataclass
class ParsedJobDescription:
    min_years_experience: Optional[int]
    max_years_experience: Optional[int]
    work_mode: str
    degree_requirement: Optional[str]
    visa_sponsorship_mentioned: bool
    must_have_lines: List[str] = field(default_factory=list)
    nice_to_have_lines: List[str] = field(default_factory=list)
    must_have_skills: List[str] = field(default_factory=list)
    nice_to_have_skills: List[str] = field(default_factory=list)


def _extract_canonical_skills(lines: List[str]) -> List[str]:
    joined = " ".join(lines)
    tokens = normalize_tokens(joined, keep_stopwords=False)
    seen = set()
    ordered: List[str] = []
    for tok in tokens:
        canon = canonicalize_skill(tok)
        if len(canon) >= 2 and canon not in seen:
            seen.add(canon)
            ordered.append(canon)
    return ordered[:25]


def parse_job_description(text: str) -> ParsedJobDescription:
    """Split a job description into structured experience bounds, requirements, and skills."""
    lower = text.lower()

    min_yoe: Optional[int] = None
    max_yoe: Optional[int] = None
    range_match = YOE_RANGE_RE.search(text)
    if range_match:
        min_yoe = int(range_match.group(1))
        max_yoe = int(range_match.group(2))
    else:
        min_match = YOE_MIN_RE.search(text)
        if min_match:
            min_yoe = int(min_match.group(1))

    if "hybrid" in lower:
        work_mode = "hybrid"
    elif "remote" in lower or "work from home" in lower:
        work_mode = "remote"
    else:
        work_mode = "onsite"

    degree_requirement: Optional[str] = None
    if re.search(r"\b(ph\.?d|doctorate)\b", lower):
        degree_requirement = "PhD"
    elif re.search(r"\b(master'?s|m\.?s\.?|m\.?tech)\b", lower):
        degree_requirement = "Masters"
    elif re.search(r"\b(bachelor'?s|b\.?s\.?|b\.?tech|b\.?e\.?|degree in computer science)\b", lower):
        degree_requirement = "Bachelors"

    visa_sponsorship_mentioned = bool(
        re.search(r"\b(visa sponsorship|h1b|sponsor work authorization)\b", lower)
    )

    must_have_lines: List[str] = []
    nice_to_have_lines: List[str] = []
    mode = "must"

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        low_line = line.lower()
        if any(marker in low_line for marker in ("nice to have", "preferred", "bonus", "plus if")):
            mode = "nice"
            continue
        if any(marker in low_line for marker in ("requirements", "qualifications", "must have", "what you bring")):
            mode = "must"
            continue

        bullet = re.match(r"^(?:[-*•+]|\d+\.)\s+(.*)$", line)
        cleaned = bullet.group(1).strip() if bullet else line
        if mode == "nice":
            nice_to_have_lines.append(cleaned)
        else:
            must_have_lines.append(cleaned)

    return ParsedJobDescription(
        min_years_experience=min_yoe,
        max_years_experience=max_yoe,
        work_mode=work_mode,
        degree_requirement=degree_requirement,
        visa_sponsorship_mentioned=visa_sponsorship_mentioned,
        must_have_lines=must_have_lines,
        nice_to_have_lines=nice_to_have_lines,
        must_have_skills=_extract_canonical_skills(must_have_lines),
        nice_to_have_skills=_extract_canonical_skills(nice_to_have_lines),
    )
