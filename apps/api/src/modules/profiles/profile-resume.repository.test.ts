import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from '../../db/index.js';
import {
  CandidateProfileRepository,
  CertificationRepository,
  EducationRepository,
  ExperienceRepository,
  ProjectRepository,
} from './profile.repository.js';
import {
  CoverLetterRepository,
  ResumeRepository,
  ResumeVersionRepository,
} from '../resumes/resume.repository.js';
import { flattenResumeToPlainText } from '../resumes/resume.types.js';

function setupDb() {
  const db = createDatabaseConnection(':memory:');
  new MigrationRunner(db).migrateUp(loadMigrationsFromDir(resolve(process.cwd(), 'migrations')));
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['usr_1', 'avinash@jobtrack.dev', 'hash', 'Avinash', 'job_seeker', 'active', now, now]
  );
  return { db, now };
}

test('CandidateProfile and sub-entity repositories persist portfolio records', () => {
  const { db, now } = setupDb();
  const profiles = new CandidateProfileRepository(db);
  const edus = new EducationRepository(db);
  const exps = new ExperienceRepository(db);
  const projs = new ProjectRepository(db);
  const certs = new CertificationRepository(db);

  profiles.create({
    id: 'prf_1',
    userId: 'usr_1',
    slug: 'avinash-dev',
    headline: 'Full-Stack & Distributed Systems Engineer',
    summary: 'Building reliable developer platforms.',
    location: 'Hyderabad',
    phone: null,
    websiteUrl: null,
    githubUrl: 'https://github.com/Avinash1905',
    linkedinUrl: null,
    portfolioTheme: 'modern',
    isPublic: true,
    openToWork: true,
    targetRoles: ['Backend Engineer', 'Full-Stack Engineer'],
    preferredLocations: ['Remote'],
    expectedSalaryMin: 140000,
    expectedSalaryCurrency: 'USD',
    completenessScore: 85,
    createdAt: now,
    updatedAt: now,
  });

  assert.ok(profiles.findBySlug('avinash-dev'));

  edus.create({
    id: 'edu_1',
    profileId: 'prf_1',
    institution: 'IIIT',
    degree: 'B.Tech',
    fieldOfStudy: 'Computer Science',
    startDate: '2020-08',
    endDate: '2024-05',
    gpa: '9.1',
    highlights: ['Dean List'],
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
  });
  exps.create({
    id: 'exp_1',
    profileId: 'prf_1',
    company: 'TechFlow',
    title: 'Software Engineer',
    location: 'Remote',
    employmentType: 'full_time',
    startDate: '2024-06',
    endDate: null,
    isCurrent: true,
    summary: 'Built TypeScript microservices',
    achievements: ['Reduced API p99 latency by 38%'],
    skills: ['TypeScript', 'Node.js'],
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
  });
  projs.create({
    id: 'prj_1',
    profileId: 'prf_1',
    name: 'JobTrack',
    role: 'Creator',
    tagline: 'Career management platform',
    description: 'Full-stack career & placement platform',
    repoUrl: 'https://github.com/Avinash1905/JobTrack',
    liveUrl: null,
    techStack: ['TypeScript', 'React', 'SQLite'],
    highlights: ['18 integrated modules'],
    featured: true,
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
  });
  certs.create({
    id: 'crt_1',
    profileId: 'prf_1',
    name: 'AWS Certified Developer',
    issuer: 'Amazon Web Services',
    issuedAt: '2025-02',
    expiresAt: null,
    credentialId: 'AWS-123',
    credentialUrl: null,
    createdAt: now,
  });

  assert.equal(edus.listByProfile('prf_1').length, 1);
  assert.equal(exps.listByProfile('prf_1').length, 1);
  assert.equal(projs.listByProfile('prf_1').length, 1);
  assert.equal(certs.listByProfile('prf_1').length, 1);
  db.close();
});

test('Resume, ResumeVersion, and CoverLetter repositories persist versioned documents', () => {
  const { db, now } = setupDb();
  const resumes = new ResumeRepository(db);
  const versions = new ResumeVersionRepository(db);
  const letters = new CoverLetterRepository(db);

  resumes.create({
    id: 'res_1',
    userId: 'usr_1',
    title: 'Backend Engineer Resume',
    targetRole: 'Senior Backend Engineer',
    templateKey: 'ats_classic',
    isPrimary: true,
    activeVersion: 1,
    atsScore: 91,
    tags: ['backend', 'typescript'],
    createdAt: now,
    updatedAt: now,
  });

  const doc = {
    basics: { fullName: 'Avinash', headline: 'Backend Engineer', summary: 'Builds APIs', links: [] },
    sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills', 'certifications'] as const,
    experience: [
      {
        company: 'TechFlow',
        title: 'SWE',
        startDate: '2024-06',
        bullets: ['Shipped distributed rate limiter'],
      },
    ],
    education: [],
    projects: [],
    skills: [{ category: 'Languages', items: ['TypeScript', 'Python'] }],
    certifications: [],
  };

  versions.create({
    id: 'rvn_1',
    resumeId: 'res_1',
    versionNumber: 1,
    label: 'Initial',
    content: { ...doc, sectionOrder: [...doc.sectionOrder] },
    plainText: flattenResumeToPlainText({ ...doc, sectionOrder: [...doc.sectionOrder] }),
    changeSummary: 'Created baseline',
    createdBy: 'usr_1',
    createdAt: now,
  });

  letters.create({
    id: 'cvl_1',
    userId: 'usr_1',
    resumeId: 'res_1',
    applicationId: null,
    title: 'Stripe Cover Letter',
    companyName: 'Stripe',
    roleTitle: 'Backend Engineer',
    tone: 'technical',
    bodyMarkdown: 'Dear Hiring Team, I am excited to apply for Backend Engineer at Stripe.',
    createdAt: now,
    updatedAt: now,
  });

  assert.ok(versions.findByVersion('res_1', 1)?.plainText.includes('distributed rate limiter'));
  assert.equal(letters.listByUser('usr_1').length, 1);
  db.close();
});
