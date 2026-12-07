import type { UserRole } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';

export interface RoleSeed {
  name: UserRole;
  displayName: string;
  description: string;
}

export interface PermissionSeed {
  code: string;
  module: string;
  description: string;
}

export const ROLE_SEEDS: readonly RoleSeed[] = [
  { name: 'job_seeker', displayName: 'Job Seeker', description: 'Tracks applications, resumes, interviews, and career roadmap' },
  { name: 'student', displayName: 'Student', description: 'Participates in campus placement drives and readiness prep' },
  { name: 'recruiter', displayName: 'Recruiter', description: 'Publishes jobs, reviews candidates, and schedules interviews' },
  { name: 'placement_officer', displayName: 'Placement Officer', description: 'Manages university cohorts, eligibility rules, and drives' },
  { name: 'mentor', displayName: 'Career Mentor', description: 'Reviews resumes, conducts mock prep, and coaches candidates' },
  { name: 'admin', displayName: 'System Administrator', description: 'Full platform governance, moderation, flags, and billing control' },
];

export const PERMISSION_SEEDS: readonly PermissionSeed[] = [
  { code: 'profile:read', module: 'profiles', description: 'Read own or public candidate profiles' },
  { code: 'profile:write', module: 'profiles', description: 'Create and edit candidate profile & portfolio' },
  { code: 'resume:read', module: 'resumes', description: 'View resumes and cover letters' },
  { code: 'resume:write', module: 'resumes', description: 'Create, edit, tailor, and export resumes' },
  { code: 'job:read', module: 'jobs', description: 'Browse and search job listings' },
  { code: 'job:write', module: 'jobs', description: 'Create and manage job postings' },
  { code: 'application:read', module: 'applications', description: 'View job applications and pipeline' },
  { code: 'application:write', module: 'applications', description: 'Create and update job applications' },
  { code: 'application:review', module: 'applications', description: 'Review and shortlist candidate applications' },
  { code: 'interview:read', module: 'interviews', description: 'View scheduled interviews and prep banks' },
  { code: 'interview:write', module: 'interviews', description: 'Schedule interviews and edit prep stories' },
  { code: 'company:read', module: 'companies', description: 'View company profiles and recruiter contacts' },
  { code: 'company:write', module: 'companies', description: 'Manage company notes and recruiter outreach' },
  { code: 'skills:read', module: 'skills', description: 'View skill taxonomy and roadmaps' },
  { code: 'skills:write', module: 'skills', description: 'Update skill assessments and milestones' },
  { code: 'placement:read', module: 'placement', description: 'View campus placement drives and cohorts' },
  { code: 'placement:manage', module: 'placement', description: 'Create placement drives, cohorts, and eligibility rules' },
  { code: 'analytics:read', module: 'analytics', description: 'View career and funnel analytics' },
  { code: 'analytics:cohort', module: 'analytics', description: 'View institutional cohort and recruiter analytics' },
  { code: 'matching:run', module: 'matching', description: 'Run ATS resume and job description matching' },
  { code: 'billing:manage', module: 'billing', description: 'Manage subscriptions, invoices, and coupons' },
  { code: 'integrations:manage', module: 'integrations', description: 'Import/export data and configure webhooks/API keys' },
  { code: 'audit:read', module: 'audit', description: 'Read activity history and security audit logs' },
  { code: 'admin:users', module: 'admin', description: 'Manage user accounts, roles, and suspensions' },
  { code: 'admin:system', module: 'admin', description: 'Manage feature flags, moderation, and system config' },
];

export const ROLE_PERMISSION_MAP: Record<UserRole, readonly string[]> = {
  job_seeker: [
    'profile:read', 'profile:write', 'resume:read', 'resume:write',
    'job:read', 'application:read', 'application:write',
    'interview:read', 'interview:write', 'company:read', 'company:write',
    'skills:read', 'skills:write', 'analytics:read', 'matching:run',
    'billing:manage', 'integrations:manage', 'audit:read',
  ],
  student: [
    'profile:read', 'profile:write', 'resume:read', 'resume:write',
    'job:read', 'application:read', 'application:write',
    'interview:read', 'interview:write', 'company:read',
    'skills:read', 'skills:write', 'placement:read',
    'analytics:read', 'matching:run', 'integrations:manage',
  ],
  recruiter: [
    'profile:read', 'job:read', 'job:write', 'application:read',
    'application:review', 'interview:read', 'interview:write',
    'company:read', 'company:write', 'analytics:read', 'analytics:cohort',
    'matching:run', 'billing:manage', 'integrations:manage', 'audit:read',
  ],
  placement_officer: [
    'profile:read', 'resume:read', 'job:read', 'job:write',
    'application:read', 'interview:read', 'company:read', 'company:write',
    'placement:read', 'placement:manage', 'analytics:read', 'analytics:cohort',
    'billing:manage', 'integrations:manage', 'audit:read',
  ],
  mentor: [
    'profile:read', 'resume:read', 'job:read', 'interview:read',
    'interview:write', 'skills:read', 'placement:read', 'analytics:read',
    'matching:run',
  ],
  admin: PERMISSION_SEEDS.map((p) => p.code),
};

export function seedRbacCatalog(db: DatabaseConnection): {
  rolesSeeded: number;
  permissionsSeeded: number;
  mappingsSeeded: number;
} {
  return db.withTransaction((tx) => {
    for (const role of ROLE_SEEDS) {
      tx.run(
        `INSERT INTO roles (name, display_name, description, is_system)
         VALUES (?, ?, ?, 1)
         ON CONFLICT(name) DO UPDATE SET display_name = excluded.display_name, description = excluded.description;`,
        [role.name, role.displayName, role.description]
      );
    }

    for (const perm of PERMISSION_SEEDS) {
      tx.run(
        `INSERT INTO permissions (code, module, description)
         VALUES (?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET module = excluded.module, description = excluded.description;`,
        [perm.code, perm.module, perm.description]
      );
    }

    let mappingsSeeded = 0;
    for (const [roleName, perms] of Object.entries(ROLE_PERMISSION_MAP)) {
      for (const permCode of perms) {
        tx.run(
          'INSERT OR IGNORE INTO role_permissions (role_name, permission_code) VALUES (?, ?);',
          [roleName, permCode]
        );
        mappingsSeeded += 1;
      }
    }

    return {
      rolesSeeded: ROLE_SEEDS.length,
      permissionsSeeded: PERMISSION_SEEDS.length,
      mappingsSeeded,
    };
  });
}
