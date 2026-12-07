import unittest

from jobtrack_matching.ats_analyzer import analyze_resume_ats, match_resume_to_job
from jobtrack_matching.bm25_tfidf import BM25Index, tfidf_cosine_similarity
from jobtrack_matching.http_server import handle_matching_request
from jobtrack_matching.salary_model import estimate_salary_band
from jobtrack_matching.tokenizer import canonicalize_skill, extract_ngrams, normalize_tokens


class TestMatchingEngine(unittest.TestCase):
    def test_tokenizer_and_synonyms(self):
        tokens = normalize_tokens("Building scalable TS and k8s microservices with Postgres!")
        self.assertIn("typescript", tokens)
        self.assertIn("kubernetes", tokens)
        self.assertIn("postgresql", tokens)
        self.assertEqual(canonicalize_skill("JS"), "javascript")
        bigrams = extract_ngrams(["a", "b", "c"], 2)
        self.assertEqual(bigrams, ["a b", "b c"])

    def test_bm25_and_tfidf_ranking(self):
        sim_high = tfidf_cosine_similarity(
            "TypeScript Node.js PostgreSQL distributed systems",
            "Senior TypeScript Node.js PostgreSQL backend engineer",
        )
        sim_low = tfidf_cosine_similarity(
            "TypeScript Node.js PostgreSQL",
            "Graphic designer Adobe Photoshop illustrator",
        )
        self.assertGreater(sim_high, sim_low)

        index = BM25Index([
            ("job_1", "Senior TypeScript backend engineer building distributed systems"),
            ("job_2", "PHP WordPress marketing website developer"),
        ])
        ranked = index.score_query("TypeScript distributed systems")
        self.assertEqual(ranked[0][0], "job_1")
        self.assertGreater(ranked[0][1], ranked[1][1])

    def test_ats_analyzer_and_jd_matcher(self):
        resume = """
        Avinash
        avinash@jobtrack.dev
        Summary
        Experienced software engineer building distributed APIs.
        Experience
        - Architected TypeScript and PostgreSQL services reducing p99 latency by 42%
        - Built Docker CI pipelines cutting deploy duration by 3x
        Education
        B.Tech Computer Science
        Skills
        TypeScript, Python, PostgreSQL, Docker, React
        """
        ats = analyze_resume_ats(resume)
        self.assertGreaterEqual(ats["ats_score"], 75)
        self.assertIn("typescript", ats["skills_detected"])
        self.assertEqual(ats["bullet_analysis"]["with_quantified_metrics"], 2)

        match = match_resume_to_job(
            resume,
            "Seeking Senior Engineer with TypeScript, PostgreSQL, Kubernetes, and Rust",
            required_skills=["TypeScript", "PostgreSQL", "Kubernetes", "Rust"],
        )
        self.assertEqual(match["matched_skills"], ["postgresql", "typescript"])
        self.assertEqual(match["missing_skills"], ["kubernetes", "rust"])
        self.assertGreater(match["overall_match_score"], 30.0)

    def test_salary_model_and_http_router(self):
        est = estimate_salary_band(
            experience_level="senior",
            location="San Francisco",
            skills=["distributed_systems", "typescript", "kubernetes"],
            years_experience=6,
        )
        self.assertGreater(est["median_annual"], 200000)

        status, health = handle_matching_request("GET", "/health", {})
        self.assertEqual(status, 200)
        self.assertEqual(health["service"], "jobtrack-matching")

        status2, ranked = handle_matching_request(
            "POST",
            "/rank-jobs",
            {
                "resumeText": "Python ML engineer",
                "jobs": [
                    {"id": "j1", "title": "Python ML Engineer", "description": "Machine learning"},
                    {"id": "j2", "title": "Sales Rep", "description": "CRM"},
                ],
            },
        )
        self.assertEqual(status2, 200)
        self.assertEqual(ranked["ranked"][0]["jobId"], "j1")


if __name__ == "__main__":
    unittest.main()
