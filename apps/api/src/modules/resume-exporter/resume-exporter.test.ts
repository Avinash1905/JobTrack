import assert from 'node:assert/strict';
import test from 'node:test';
import { DocumentExporterService } from './exporter.service.js';
import type { ResumeDocumentModel } from './exporter.types.js';

const SAMPLE_RESUME: ResumeDocumentModel = {
  fullName: 'Avinash Rayavarapu',
  headline: 'Full-Stack Distributed Systems Engineer',
  email: 'avinash@jobtrack.dev',
  location: 'Bengaluru, India',
  githubUrl: 'https://github.com/Avinash1905',
  summary: 'Built high-throughput TypeScript and Python services processing 4M events/day.',
  skills: ['TypeScript', 'Node.js', 'PostgreSQL', 'Kubernetes', 'Python'],
  experience: [
    {
      company: 'Acme Cloud',
      role: 'Senior Software Engineer',
      startDate: '2024-01',
      endDate: 'Present',
      bullets: ['Reduced API p99 latency by 44% using SQLite/Redis read-through caching.'],
    },
  ],
  projects: [
    {
      name: 'JobTrack Platform',
      url: 'https://github.com/Avinash1905/JobTrack',
      summary: 'End-to-end career and ATS tracking monorepo.',
      highlights: ['18 backend domains', 'TF-IDF resume analyzer'],
      stack: ['TypeScript', 'React', 'Python'],
    },
  ],
  education: [
    {
      institution: 'National Institute of Technology',
      degree: 'B.Tech',
      fieldOfStudy: 'Computer Science',
      graduationDate: '2023-05',
      gpaLabel: '9.1 / 10.0',
    },
  ],
};

test('DocumentExporterService exports 4 resume print themes, ATS plain text, JSON-Resume, and portfolio HTML', () => {
  const exporter = new DocumentExporterService();

  for (const theme of ['ats_classic', 'modern_tech', 'executive_clean', 'academic_cv'] as const) {
    const out = exporter.exportResume(SAMPLE_RESUME, theme);
    assert.ok(out.html.includes('Avinash Rayavarapu'));
    assert.ok(out.html.includes(`Resume (${theme})`));
    assert.ok(out.plainText.includes('AVINASH RAYAVARAPU'));
    assert.ok(out.wordCount > 20);
    assert.equal((out.jsonResume.basics as { name: string }).name, 'Avinash Rayavarapu');
  }

  const site = exporter.exportPortfolioSite(SAMPLE_RESUME, 'emerald_grid');
  assert.ok(site.html.includes('application/ld+json'));
  assert.ok(site.html.includes('JobTrack Platform'));
});
