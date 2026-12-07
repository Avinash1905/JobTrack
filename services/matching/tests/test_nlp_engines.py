"""Unit tests for the expanded JobTrack NLP, parsing, career graph, and analytics modules."""

import unittest

from jobtrack_matching.cohort_analytics import StudentCohortRecord, compute_cohort_analytics
from jobtrack_matching.cola_tax_model import evaluate_net_purchasing_power
from jobtrack_matching.fuzzy_matcher import cluster_duplicate_jobs, jaro_winkler_similarity
from jobtrack_matching.jd_parser import parse_job_description
from jobtrack_matching.prep_recommender import RubricObservation, recommend_interview_prep_plan
from jobtrack_matching.rewrite_advisor import analyze_resume_bullets
from jobtrack_matching.role_classifier import classify_role_profile
from jobtrack_matching.section_parser import parse_resume_text
from jobtrack_matching.skill_graph import compute_upskilling_path


SAMPLE_RESUME = """
Avinash Rayavarapu
avinash@jobtrack.dev | https://github.com/Avinash1905 | https://linkedin.com/in/avinash

Summary
Backend distributed systems engineer focused on TypeScript, Python, and Kubernetes.

Experience
Acme Cloud (2022 - Present)
- Engineered multi-tenant PostgreSQL queue reducing p99 API latency by 42% for 120k users.
- Responsible for deploying Docker services.

Education
B.Tech Computer Science, NIT
"""

SAMPLE_JD = """
Requirements
- 3-5 years of experience in backend systems
- Strong Python, PostgreSQL, and Kubernetes
- Bachelor's degree in Computer Science
- Hybrid role with visa sponsorship available

Nice to have
- Experience with Kafka and Redis
"""


class ExpandedNlpEnginesTests(unittest.TestCase):
    def test_section_parser_and_role_classifier(self) -> None:
        parsed = parse_resume_text(SAMPLE_RESUME)
        self.assertEqual(parsed.contact.email, "avinash@jobtrack.dev")
        self.assertTrue(parsed.contact.github_url.endswith("Avinash1905"))
        self.assertEqual(parsed.estimated_years_experience, 4.0)
        self.assertEqual(len(parsed.bullets), 2)
        self.assertEqual(len(parsed.quantified_bullets), 1)

        role = classify_role_profile("Senior Backend Engineer", SAMPLE_RESUME, parsed.estimated_years_experience)
        self.assertEqual(role.seniority_level, "senior")
        self.assertIn(role.primary_track, ("backend", "cloud_devops"))

    def test_jd_parser_and_rewrite_advisor(self) -> None:
        jd = parse_job_description(SAMPLE_JD)
        self.assertEqual(jd.min_years_experience, 3)
        self.assertEqual(jd.max_years_experience, 5)
        self.assertEqual(jd.work_mode, "hybrid")
        self.assertTrue(jd.visa_sponsorship_mentioned)
        self.assertEqual(jd.degree_requirement, "Bachelors")

        bullets = [
            "Engineered distributed queue reducing p99 latency by 42% across 120k users.",
            "Responsible for maintaining scripts.",
        ]
        report = analyze_resume_bullets(bullets)
        self.assertEqual(report.total_bullets, 2)
        self.assertEqual(report.bullets_with_weak_verbs, 1)
        self.assertGreater(report.items[0].score, report.items[1].score)

    def test_prep_recommender_and_skill_graph(self) -> None:
        plan = recommend_interview_prep_plan(
            [
                RubricObservation("system_design", 2.5, days_since_practiced=14),
                RubricObservation("behavioral", 4.2, days_since_practiced=3),
            ],
            ["system_design"],
            weekly_hours_budget=10.0,
        )
        self.assertEqual(plan[0].category, "system_design")
        self.assertGreater(plan[0].recommended_hours, plan[1].recommended_hours)

        path = compute_upskilling_path(["javascript"], ["next.js", "kubernetes"])
        step_skills = [s.skill for s in path.ordered_steps]
        self.assertIn("react", step_skills)
        self.assertIn("docker", step_skills)
        self.assertIn("kubernetes", step_skills)
        self.assertGreater(path.total_estimated_hours, 40)

    def test_fuzzy_matcher_cohort_analytics_and_cola_tax(self) -> None:
        self.assertGreater(jaro_winkler_similarity("stripe", "stripe"), 0.99)
        clusters = cluster_duplicate_jobs(
            [
                {"id": "j1", "company": "Acme Inc.", "title": "Senior Backend Engineer"},
                {"id": "j2", "company": "Acme", "title": "Senior Backend Engineer"},
                {"id": "j3", "company": "Linear", "title": "Frontend Designer"},
            ]
        )
        self.assertEqual(len(clusters), 2)
        self.assertEqual(clusters[0], ["j1", "j2"])

        report = compute_cohort_analytics(
            [
                StudentCohortRecord("s1", "CSE", 9.1, True, 28.0),
                StudentCohortRecord("s2", "CSE", 8.4, True, 18.0),
                StudentCohortRecord("s3", "ECE", 7.1, False, 0.0),
            ]
        )
        self.assertEqual(report.placed_students, 2)
        self.assertEqual(report.branch_rates["CSE"], 100.0)

        blr = evaluate_net_purchasing_power("Bengaluru", 3_600_000)
        self.assertGreater(blr.cola_adjusted_real_usd, blr.net_usd_annual)


if __name__ == "__main__":
    unittest.main()
