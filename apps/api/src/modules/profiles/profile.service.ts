import { ConflictError, generateSortableId, NotFoundError, nowIso, slugify } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import { UserRepository } from '../auth/user.repository.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  CandidateProfileRepository,
  CertificationRepository,
  EducationRepository,
  ExperienceRepository,
  ProjectRepository,
} from './profile.repository.js';
import type {
  CandidateProfileRecord,
  CertificationRecord,
  EducationRecord,
  ExperienceRecord,
  ProjectRecord,
  UpsertProfileInput,
} from './profile.types.js';

export interface FullCandidateProfile {
  profile: CandidateProfileRecord;
  educations: EducationRecord[];
  experiences: ExperienceRecord[];
  projects: ProjectRecord[];
  certifications: CertificationRecord[];
  completenessBreakdown: {
    score: number;
    missingSections: string[];
  };
}

export class ProfileService {
  private readonly profiles: CandidateProfileRepository;
  private readonly educations: EducationRepository;
  private readonly experiences: ExperienceRepository;
  private readonly projects: ProjectRepository;
  private readonly certifications: CertificationRepository;
  private readonly users: UserRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.profiles = new CandidateProfileRepository(deps.db);
    this.educations = new EducationRepository(deps.db);
    this.experiences = new ExperienceRepository(deps.db);
    this.projects = new ProjectRepository(deps.db);
    this.certifications = new CertificationRepository(deps.db);
    this.users = new UserRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  getOrCreateMyProfile(principal: AuthPrincipal): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:read');
    let profile = this.profiles.findByUserId(principal.userId);
    if (!profile) {
      const user = this.users.requireById(principal.userId);
      const now = nowIso();
      const id = generateSortableId('prf');
      profile = this.profiles.create({
        id,
        userId: user.id,
        slug: `${slugify(user.fullName)}-${id.slice(-5).toLowerCase()}`,
        headline: '',
        summary: '',
        location: null,
        phone: null,
        websiteUrl: null,
        githubUrl: null,
        linkedinUrl: null,
        portfolioTheme: 'modern',
        isPublic: false,
        openToWork: true,
        targetRoles: [],
        preferredLocations: [],
        expectedSalaryMin: null,
        expectedSalaryCurrency: 'USD',
        completenessScore: 0,
        createdAt: now,
        updatedAt: now,
      });
    }
    return this.assembleFullProfile(profile);
  }

  upsertMyProfile(principal: AuthPrincipal, input: UpsertProfileInput): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const current = this.getOrCreateMyProfile(principal).profile;
    const nextSlug = input.slug ? input.slug.toLowerCase() : current.slug;

    if (nextSlug !== current.slug) {
      const conflict = this.profiles.findBySlug(nextSlug);
      if (conflict && conflict.id !== current.id) {
        throw new ConflictError(`Portfolio slug '${nextSlug}' is already in use`);
      }
    }

    const now = nowIso();
    this.profiles.updateById(current.id, {
      slug: nextSlug,
      headline: input.headline,
      summary: input.summary,
      location: input.location ?? null,
      phone: input.phone ?? null,
      website_url: input.websiteUrl ?? null,
      github_url: input.githubUrl ?? null,
      linkedin_url: input.linkedinUrl ?? null,
      portfolio_theme: input.portfolioTheme,
      is_public: input.isPublic ? 1 : 0,
      open_to_work: input.openToWork ? 1 : 0,
      target_roles_json: JSON.stringify(input.targetRoles),
      preferred_locations_json: JSON.stringify(input.preferredLocations),
      expected_salary_min: input.expectedSalaryMin ?? null,
      expected_salary_currency: input.expectedSalaryCurrency,
      updated_at: now,
    });

    const refreshed = this.recomputeCompleteness(current.id);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'update',
      entityType: 'candidate_profile',
      entityId: current.id,
      after: { slug: nextSlug, isPublic: input.isPublic, completenessScore: refreshed.profile.completenessScore },
    });
    return refreshed;
  }

  getPublicPortfolio(slug: string): FullCandidateProfile {
    const profile = this.profiles.findBySlug(slug.toLowerCase());
    if (!profile || !profile.isPublic) {
      throw new NotFoundError('PublicPortfolio', slug);
    }
    return this.assembleFullProfile(profile);
  }

  addEducation(
    principal: AuthPrincipal,
    input: Omit<EducationRecord, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>
  ): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    const now = nowIso();
    this.educations.create({
      id: generateSortableId('prf'),
      profileId: profile.id,
      ...input,
      createdAt: now,
      updatedAt: now,
    });
    return this.recomputeCompleteness(profile.id);
  }

  deleteEducation(principal: AuthPrincipal, educationId: string): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    const existing = this.educations.requireById(educationId);
    if (existing.profileId !== profile.id) throw new NotFoundError('Education', educationId);
    this.educations.deleteById(educationId);
    return this.recomputeCompleteness(profile.id);
  }

  addExperience(
    principal: AuthPrincipal,
    input: Omit<ExperienceRecord, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>
  ): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    const now = nowIso();
    this.experiences.create({
      id: generateSortableId('prf'),
      profileId: profile.id,
      ...input,
      createdAt: now,
      updatedAt: now,
    });
    return this.recomputeCompleteness(profile.id);
  }

  deleteExperience(principal: AuthPrincipal, experienceId: string): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    const existing = this.experiences.requireById(experienceId);
    if (existing.profileId !== profile.id) throw new NotFoundError('Experience', experienceId);
    this.experiences.deleteById(experienceId);
    return this.recomputeCompleteness(profile.id);
  }

  addProject(
    principal: AuthPrincipal,
    input: Omit<ProjectRecord, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>
  ): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    const now = nowIso();
    this.projects.create({
      id: generateSortableId('prf'),
      profileId: profile.id,
      ...input,
      createdAt: now,
      updatedAt: now,
    });
    return this.recomputeCompleteness(profile.id);
  }

  deleteProject(principal: AuthPrincipal, projectId: string): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    const existing = this.projects.requireById(projectId);
    if (existing.profileId !== profile.id) throw new NotFoundError('Project', projectId);
    this.projects.deleteById(projectId);
    return this.recomputeCompleteness(profile.id);
  }

  addCertification(
    principal: AuthPrincipal,
    input: Omit<CertificationRecord, 'id' | 'profileId' | 'createdAt'>
  ): FullCandidateProfile {
    this.rbac.assertPermission(principal, 'profile:write');
    const { profile } = this.getOrCreateMyProfile(principal);
    this.certifications.create({
      id: generateSortableId('prf'),
      profileId: profile.id,
      ...input,
      createdAt: nowIso(),
    });
    return this.recomputeCompleteness(profile.id);
  }

  private recomputeCompleteness(profileId: string): FullCandidateProfile {
    const assembled = this.assembleFullProfile(this.profiles.requireById(profileId));
    this.profiles.updateById(profileId, {
      completeness_score: assembled.completenessBreakdown.score,
      updated_at: nowIso(),
    });
    return {
      ...assembled,
      profile: {
        ...assembled.profile,
        completenessScore: assembled.completenessBreakdown.score,
      },
    };
  }

  private assembleFullProfile(profile: CandidateProfileRecord): FullCandidateProfile {
    const educations = this.educations.listByProfile(profile.id);
    const experiences = this.experiences.listByProfile(profile.id);
    const projects = this.projects.listByProfile(profile.id);
    const certifications = this.certifications.listByProfile(profile.id);

    const missingSections: string[] = [];
    let score = 0;

    if (profile.headline.trim().length >= 5) score += 15;
    else missingSections.push('headline');

    if (profile.summary.trim().length >= 30) score += 15;
    else missingSections.push('summary');

    if (profile.githubUrl || profile.linkedinUrl || profile.websiteUrl) score += 10;
    else missingSections.push('social_links');

    if (profile.targetRoles.length > 0) score += 10;
    else missingSections.push('target_roles');

    if (educations.length > 0) score += 15;
    else missingSections.push('education');

    if (experiences.length > 0) score += 15;
    else missingSections.push('experience');

    if (projects.length > 0) score += 10;
    else missingSections.push('projects');

    if (certifications.length > 0) score += 10;
    else missingSections.push('certifications');

    return {
      profile,
      educations,
      experiences,
      projects,
      certifications,
      completenessBreakdown: {
        score,
        missingSections,
      },
    };
  }
}
