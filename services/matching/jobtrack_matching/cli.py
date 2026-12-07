"""Batch scoring and CLI runner for the JobTrack Python NLP service."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict

from .ats_analyzer import analyze_resume_ats, match_resume_to_job
from .jd_parser import parse_job_description
from .rewrite_advisor import analyze_resume_bullets
from .role_classifier import classify_role_profile
from .section_parser import parse_resume_text


def score_resume_file(resume_text: str, jd_text: str | None = None) -> Dict[str, Any]:
    parsed_resume = parse_resume_text(resume_text)
    role = classify_role_profile("", resume_text, parsed_resume.estimated_years_experience)
    rewrite_report = analyze_resume_bullets(parsed_resume.bullets)
    ats = analyze_resume_ats(resume_text)

    result: Dict[str, Any] = {
        "candidate": parsed_resume.name_guess,
        "estimated_yoe": parsed_resume.estimated_years_experience,
        "primary_track": role.primary_track,
        "seniority": role.seniority_level,
        "ats_score": ats.overall_score,
        "bullet_quality_avg": rewrite_report.average_score,
        "quantification_ratio": parsed_resume.quantification_ratio,
    }

    if jd_text:
        parsed_jd = parse_job_description(jd_text)
        match = match_resume_to_job(resume_text, jd_text)
        result["job_match"] = {
            "overall_score": match.overall_score,
            "matched_skills": match.matched_skills,
            "missing_skills": match.missing_skills,
            "jd_work_mode": parsed_jd.work_mode,
            "jd_min_yoe": parsed_jd.min_years_experience,
        }

    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="jobtrack-nlp", description="JobTrack resume/JD NLP scorer")
    parser.add_argument("--resume", required=True, help="Path to plain-text or markdown resume file")
    parser.add_argument("--jd", help="Optional path to job description file")
    args = parser.parse_args(argv)

    resume_text = Path(args.resume).read_text(encoding="utf-8")
    jd_text = Path(args.jd).read_text(encoding="utf-8") if args.jd else None
    output = score_resume_file(resume_text, jd_text)
    print(json.dumps(output, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
