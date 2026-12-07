"""Stdlib HTTP JSON server exposing the JobTrack NLP matching & salary service."""

import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any, Dict, Tuple

from .ats_analyzer import analyze_resume_ats, match_resume_to_job
from .bm25_tfidf import BM25Index
from .salary_model import estimate_salary_band


def handle_matching_request(method: str, path: str, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
    """Pure request router used by both HTTPServer and unit tests."""
    if method == "GET" and path == "/health":
        return 200, {"status": "ok", "service": "jobtrack-matching"}

    if method == "POST" and path == "/analyze-resume":
        resume_text = str(body.get("resumeText", ""))
        bullets = body.get("bullets")
        return 200, analyze_resume_ats(resume_text, bullets if isinstance(bullets, list) else None)

    if method == "POST" and path == "/match-job":
        resume_text = str(body.get("resumeText", ""))
        jd = str(body.get("jobDescription", ""))
        req_skills = body.get("requiredSkills")
        return 200, match_resume_to_job(
            resume_text, jd, req_skills if isinstance(req_skills, list) else None
        )

    if method == "POST" and path == "/rank-jobs":
        resume_text = str(body.get("resumeText", ""))
        jobs = body.get("jobs", [])
        docs = [(str(j["id"]), f"{j.get('title', '')} {j.get('description', '')}") for j in jobs]
        index = BM25Index(docs)
        ranked = index.score_query(resume_text)
        return 200, {"ranked": [{"jobId": jid, "bm25Score": score} for jid, score in ranked]}

    if method == "POST" and path == "/estimate-salary":
        return 200, estimate_salary_band(
            experience_level=str(body.get("experienceLevel", "mid")),
            location=str(body.get("location", "remote")),
            skills=body.get("skills") if isinstance(body.get("skills"), list) else [],
            years_experience=float(body.get("yearsExperience", 0)),
        )

    return 404, {"error": f"Route not found: {method} {path}"}


class MatchingRequestHandler(BaseHTTPRequestHandler):
    """HTTP handler delegating JSON payloads to handle_matching_request."""

    def do_GET(self) -> None:
        status, payload = handle_matching_request("GET", self.path, {})
        self._send_json(status, payload)

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON body"})
            return
        status, payload = handle_matching_request("POST", self.path, body)
        self._send_json(status, payload)

    def _send_json(self, status: int, payload: Dict[str, Any]) -> None:
        encoded = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)


def run_server(host: str = "0.0.0.0", port: int = 8001) -> None:
    server = HTTPServer((host, port), MatchingRequestHandler)
    server.serve_forever()


if __name__ == "__main__":
    run_server()
