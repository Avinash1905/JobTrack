# JobTrack

JobTrack is a full-stack job-search, career-management, recruiting, and campus placement preparation platform built for job seekers, students, fresh graduates, recruiters, and placement cells.

## Core Capabilities

- **Authentication & RBAC**: Secure session and JWT authentication, MFA/TOTP support, password reset, API keys, and fine-grained role-based access control across Job Seeker, Student, Recruiter, Placement Officer, Mentor, and Admin roles.
- **Profiles & Portfolios**: Candidate profiles, education/experience history, project showcases, public portfolio pages, and completeness scoring.
- **Resume Builder & ATS Analysis**: Multi-version structured resumes, ATS keyword scoring, job-description matching, version diffing, and Markdown/PDF/JSON export.
- **Job Discovery & Tracking**: Full-text search, saved searches, customizable Kanban application pipeline, SLA reminders, and referral tracking.
- **Interview & Career Prep**: Interview scheduling with ICS export, STAR-method prep builder, question banks, mock rubrics, skill gap analysis, and career roadmaps.
- **Recruiter & Placement Cell Suite**: Company CRM, recruiter outreach logs, campus placement drives, eligibility rules, and cohort readiness tracking.
- **Analytics, Billing & Integrations**: Funnel conversion metrics, salary benchmarks, subscription tiers, CSV/JSON/PDF import-export, webhooks, and immutable audit logs.

## Workspace Layout

- `packages/shared` — Domain schemas, validation, RBAC policy engine, ATS matching algorithms, export formatters, and shared utilities.
- `packages/sdk` — Typed TypeScript API client SDK.
- `apps/api` — Modular REST API server, database migrations, repositories, services, and middleware.
- `apps/web` — Responsive React + TypeScript frontend application.
- `apps/worker` — Background reminder scheduler, alert digest processor, and webhook dispatcher.
- `services/matching` — Python NLP & statistical analytics service for resume/job matching and salary modeling.
- `docs` — Architecture, API, security, and deployment documentation.
