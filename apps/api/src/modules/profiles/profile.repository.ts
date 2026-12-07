import type { CurrencyCode } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  CandidateProfileRecord,
  CertificationRecord,
  EducationRecord,
  ExperienceRecord,
  ProjectRecord,
} from './profile.types.js';

interface ProfileRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  slug: string;
  headline: string;
  summary: string;
  location: string | null;
  phone: string | null;
  website_url: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_theme: string;
  is_public: number;
  open_to_work: number;
  target_roles_json: string;
  preferred_locations_json: string;
  expected_salary_min: number | null;
  expected_salary_currency: string;
  completeness_score: number;
  created_at: string;
  updated_at: string;
}

export class CandidateProfileRepository extends BaseRepository<CandidateProfileRecord, ProfileRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'candidate_profiles',
      entityName: 'CandidateProfile',
      columns: [
        'id',
        'user_id',
        'slug',
        'headline',
        'summary',
        'location',
        'phone',
        'website_url',
        'github_url',
        'linkedin_url',
        'portfolio_theme',
        'is_public',
        'open_to_work',
        'target_roles_json',
        'preferred_locations_json',
        'expected_salary_min',
        'expected_salary_currency',
        'completeness_score',
        'created_at',
        'updated_at',
      ],
      mapRow: (row) => ({
        id: row.id,
        userId: row.user_id,
        slug: row.slug,
        headline: row.headline,
        summary: row.summary,
        location: row.location,
        phone: row.phone,
        websiteUrl: row.website_url,
        githubUrl: row.github_url,
        linkedinUrl: row.linkedin_url,
        portfolioTheme: row.portfolio_theme,
        isPublic: Boolean(row.is_public),
        openToWork: Boolean(row.open_to_work),
        targetRoles: JSON.parse(row.target_roles_json) as string[],
        preferredLocations: JSON.parse(row.preferred_locations_json) as string[],
        expectedSalaryMin: row.expected_salary_min,
        expectedSalaryCurrency: row.expected_salary_currency as CurrencyCode,
        completenessScore: row.completeness_score,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  findByUserId(userId: string): CandidateProfileRecord | null {
    const row = this.db.get<ProfileRow>(
      `SELECT ${this.selectColumnsSql} FROM candidate_profiles WHERE user_id = ? LIMIT 1;`,
      [userId]
    );
    return row ? this.mapRow(row) : null;
  }

  findBySlug(slug: string): CandidateProfileRecord | null {
    const row = this.db.get<ProfileRow>(
      `SELECT ${this.selectColumnsSql} FROM candidate_profiles WHERE slug = ? LIMIT 1;`,
      [slug.toLowerCase()]
    );
    return row ? this.mapRow(row) : null;
  }

  create(profile: CandidateProfileRecord): CandidateProfileRecord {
    this.insertRow({
      id: profile.id,
      user_id: profile.userId,
      slug: profile.slug,
      headline: profile.headline,
      summary: profile.summary,
      location: profile.location,
      phone: profile.phone,
      website_url: profile.websiteUrl,
      github_url: profile.githubUrl,
      linkedin_url: profile.linkedinUrl,
      portfolio_theme: profile.portfolioTheme,
      is_public: profile.isPublic ? 1 : 0,
      open_to_work: profile.openToWork ? 1 : 0,
      target_roles_json: JSON.stringify(profile.targetRoles),
      preferred_locations_json: JSON.stringify(profile.preferredLocations),
      expected_salary_min: profile.expectedSalaryMin,
      expected_salary_currency: profile.expectedSalaryCurrency,
      completeness_score: profile.completenessScore,
      created_at: profile.createdAt,
      updated_at: profile.updatedAt,
    });
    return profile;
  }
}

interface EducationRow extends Record<string, SqlParam> {
  id: string;
  profile_id: string;
  institution: string;
  degree: string;
  field_of_study: string;
  start_date: string;
  end_date: string | null;
  gpa: string | null;
  highlights_json: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export class EducationRepository extends BaseRepository<EducationRecord, EducationRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'profile_educations',
      entityName: 'Education',
      defaultSortColumn: 'sort_order',
      columns: [
        'id',
        'profile_id',
        'institution',
        'degree',
        'field_of_study',
        'start_date',
        'end_date',
        'gpa',
        'highlights_json',
        'sort_order',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        profileId: r.profile_id,
        institution: r.institution,
        degree: r.degree,
        fieldOfStudy: r.field_of_study,
        startDate: r.start_date,
        endDate: r.end_date,
        gpa: r.gpa,
        highlights: JSON.parse(r.highlights_json) as string[],
        sortOrder: r.sort_order,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: EducationRecord): EducationRecord {
    this.insertRow({
      id: rec.id,
      profile_id: rec.profileId,
      institution: rec.institution,
      degree: rec.degree,
      field_of_study: rec.fieldOfStudy,
      start_date: rec.startDate,
      end_date: rec.endDate,
      gpa: rec.gpa,
      highlights_json: JSON.stringify(rec.highlights),
      sort_order: rec.sortOrder,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByProfile(profileId: string): EducationRecord[] {
    const rows = this.db.all<EducationRow>(
      `SELECT ${this.selectColumnsSql} FROM profile_educations WHERE profile_id = ? ORDER BY sort_order ASC, start_date DESC;`,
      [profileId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface ExperienceRow extends Record<string, SqlParam> {
  id: string;
  profile_id: string;
  company: string;
  title: string;
  location: string | null;
  employment_type: string;
  start_date: string;
  end_date: string | null;
  is_current: number;
  summary: string;
  achievements_json: string;
  skills_json: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export class ExperienceRepository extends BaseRepository<ExperienceRecord, ExperienceRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'profile_experiences',
      entityName: 'Experience',
      defaultSortColumn: 'sort_order',
      columns: [
        'id',
        'profile_id',
        'company',
        'title',
        'location',
        'employment_type',
        'start_date',
        'end_date',
        'is_current',
        'summary',
        'achievements_json',
        'skills_json',
        'sort_order',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        profileId: r.profile_id,
        company: r.company,
        title: r.title,
        location: r.location,
        employmentType: r.employment_type,
        startDate: r.start_date,
        endDate: r.end_date,
        isCurrent: Boolean(r.is_current),
        summary: r.summary,
        achievements: JSON.parse(r.achievements_json) as string[],
        skills: JSON.parse(r.skills_json) as string[],
        sortOrder: r.sort_order,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: ExperienceRecord): ExperienceRecord {
    this.insertRow({
      id: rec.id,
      profile_id: rec.profileId,
      company: rec.company,
      title: rec.title,
      location: rec.location,
      employment_type: rec.employmentType,
      start_date: rec.startDate,
      end_date: rec.endDate,
      is_current: rec.isCurrent ? 1 : 0,
      summary: rec.summary,
      achievements_json: JSON.stringify(rec.achievements),
      skills_json: JSON.stringify(rec.skills),
      sort_order: rec.sortOrder,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByProfile(profileId: string): ExperienceRecord[] {
    const rows = this.db.all<ExperienceRow>(
      `SELECT ${this.selectColumnsSql} FROM profile_experiences WHERE profile_id = ? ORDER BY sort_order ASC, start_date DESC;`,
      [profileId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface ProjectRow extends Record<string, SqlParam> {
  id: string;
  profile_id: string;
  name: string;
  role: string | null;
  tagline: string;
  description: string;
  repo_url: string | null;
  live_url: string | null;
  tech_stack_json: string;
  highlights_json: string;
  featured: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export class ProjectRepository extends BaseRepository<ProjectRecord, ProjectRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'profile_projects',
      entityName: 'Project',
      defaultSortColumn: 'sort_order',
      columns: [
        'id',
        'profile_id',
        'name',
        'role',
        'tagline',
        'description',
        'repo_url',
        'live_url',
        'tech_stack_json',
        'highlights_json',
        'featured',
        'sort_order',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        profileId: r.profile_id,
        name: r.name,
        role: r.role,
        tagline: r.tagline,
        description: r.description,
        repoUrl: r.repo_url,
        liveUrl: r.live_url,
        techStack: JSON.parse(r.tech_stack_json) as string[],
        highlights: JSON.parse(r.highlights_json) as string[],
        featured: Boolean(r.featured),
        sortOrder: r.sort_order,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: ProjectRecord): ProjectRecord {
    this.insertRow({
      id: rec.id,
      profile_id: rec.profileId,
      name: rec.name,
      role: rec.role,
      tagline: rec.tagline,
      description: rec.description,
      repo_url: rec.repoUrl,
      live_url: rec.liveUrl,
      tech_stack_json: JSON.stringify(rec.techStack),
      highlights_json: JSON.stringify(rec.highlights),
      featured: rec.featured ? 1 : 0,
      sort_order: rec.sortOrder,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByProfile(profileId: string): ProjectRecord[] {
    const rows = this.db.all<ProjectRow>(
      `SELECT ${this.selectColumnsSql} FROM profile_projects WHERE profile_id = ? ORDER BY featured DESC, sort_order ASC;`,
      [profileId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface CertificationRow extends Record<string, SqlParam> {
  id: string;
  profile_id: string;
  name: string;
  issuer: string;
  issued_at: string;
  expires_at: string | null;
  credential_id: string | null;
  credential_url: string | null;
  created_at: string;
}

export class CertificationRepository extends BaseRepository<CertificationRecord, CertificationRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'profile_certifications',
      entityName: 'Certification',
      columns: [
        'id',
        'profile_id',
        'name',
        'issuer',
        'issued_at',
        'expires_at',
        'credential_id',
        'credential_url',
        'created_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        profileId: r.profile_id,
        name: r.name,
        issuer: r.issuer,
        issuedAt: r.issued_at,
        expiresAt: r.expires_at,
        credentialId: r.credential_id,
        credentialUrl: r.credential_url,
        createdAt: r.created_at,
      }),
    });
  }

  create(rec: CertificationRecord): CertificationRecord {
    this.insertRow({
      id: rec.id,
      profile_id: rec.profileId,
      name: rec.name,
      issuer: rec.issuer,
      issued_at: rec.issuedAt,
      expires_at: rec.expiresAt,
      credential_id: rec.credentialId,
      credential_url: rec.credentialUrl,
      created_at: rec.createdAt,
    });
    return rec;
  }

  listByProfile(profileId: string): CertificationRecord[] {
    const rows = this.db.all<CertificationRow>(
      `SELECT ${this.selectColumnsSql} FROM profile_certifications WHERE profile_id = ? ORDER BY issued_at DESC;`,
      [profileId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
