import { generateSortableId, NotFoundError, nowIso, slugify, type SkillProficiency } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  CareerRoadmapRepository,
  RoadmapMilestoneRepository,
  SkillCatalogRepository,
  StudySessionRepository,
  UserSkillRepository,
} from './skills.repository.js';
import {
  PROFICIENCY_RANK,
  type CareerRoadmapRecord,
  type RoadmapMilestoneRecord,
  type SkillCategory,
  type StudySessionRecord,
  type UserSkillRecord,
} from './skills.types.js';

export interface RoleSkillRequirement {
  skillName: string;
  requiredProficiency: SkillProficiency;
  weight: number;
}

const ROLE_BENCHMARKS: Record<string, RoleSkillRequirement[]> = {
  'senior backend engineer': [
    { skillName: 'TypeScript', requiredProficiency: 'advanced', weight: 20 },
    { skillName: 'PostgreSQL', requiredProficiency: 'advanced', weight: 20 },
    { skillName: 'Distributed Systems', requiredProficiency: 'advanced', weight: 25 },
    { skillName: 'Docker', requiredProficiency: 'intermediate', weight: 15 },
    { skillName: 'System Design', requiredProficiency: 'advanced', weight: 20 },
  ],
  'full-stack engineer': [
    { skillName: 'TypeScript', requiredProficiency: 'advanced', weight: 25 },
    { skillName: 'React', requiredProficiency: 'advanced', weight: 25 },
    { skillName: 'Node.js', requiredProficiency: 'advanced', weight: 20 },
    { skillName: 'SQL', requiredProficiency: 'intermediate', weight: 15 },
    { skillName: 'Testing', requiredProficiency: 'intermediate', weight: 15 },
  ],
  'sde-1 campus': [
    { skillName: 'Data Structures & Algorithms', requiredProficiency: 'advanced', weight: 35 },
    { skillName: 'SQL', requiredProficiency: 'intermediate', weight: 20 },
    { skillName: 'Operating Systems', requiredProficiency: 'intermediate', weight: 15 },
    { skillName: 'Object-Oriented Design', requiredProficiency: 'intermediate', weight: 15 },
    { skillName: 'Git', requiredProficiency: 'intermediate', weight: 15 },
  ],
};

export interface SkillGapReport {
  targetRole: string;
  readinessScore: number;
  matchedSkills: Array<{ skillName: string; current: SkillProficiency; required: SkillProficiency }>;
  gaps: Array<{
    skillName: string;
    current: SkillProficiency | 'none';
    required: SkillProficiency;
    gapLevels: number;
  }>;
}

export class SkillsRoadmapService {
  private readonly db: DatabaseConnection;
  private readonly catalog: SkillCatalogRepository;
  private readonly userSkills: UserSkillRepository;
  private readonly roadmaps: CareerRoadmapRepository;
  private readonly milestones: RoadmapMilestoneRepository;
  private readonly sessions: StudySessionRepository;
  private readonly rbac: RbacService;

  constructor(deps: { db: DatabaseConnection; rbac: RbacService }) {
    this.db = deps.db;
    this.catalog = new SkillCatalogRepository(deps.db);
    this.userSkills = new UserSkillRepository(deps.db);
    this.roadmaps = new CareerRoadmapRepository(deps.db);
    this.milestones = new RoadmapMilestoneRepository(deps.db);
    this.sessions = new StudySessionRepository(deps.db);
    this.rbac = deps.rbac;
  }

  seedDefaultSkills(): void {
    const defaults: Array<{ name: string; category: SkillCategory; demandIndex: number }> = [
      { name: 'TypeScript', category: 'language', demandIndex: 94 },
      { name: 'Python', category: 'language', demandIndex: 95 },
      { name: 'React', category: 'framework', demandIndex: 92 },
      { name: 'Node.js', category: 'framework', demandIndex: 89 },
      { name: 'PostgreSQL', category: 'database', demandIndex: 90 },
      { name: 'Docker', category: 'cloud', demandIndex: 88 },
      { name: 'Distributed Systems', category: 'architecture', demandIndex: 86 },
      { name: 'Data Structures & Algorithms', category: 'domain', demandIndex: 96 },
    ];
    const now = nowIso();
    for (const d of defaults) {
      this.catalog.upsert({
        id: `skl_${slugify(d.name)}`,
        name: d.name,
        slug: slugify(d.name),
        category: d.category,
        demandIndex: d.demandIndex,
        description: `${d.name} engineering competency`,
        createdAt: now,
      });
    }
  }

  listCatalog() {
    this.seedDefaultSkills();
    return this.catalog.list({ page: 1, pageSize: 100, sortBy: 'demand_index', sortDir: 'desc' }).items;
  }

  upsertUserSkill(
    principal: AuthPrincipal,
    input: {
      skillName: string;
      category: SkillCategory;
      proficiency: SkillProficiency;
      yearsExperience: number;
      targetProficiency?: SkillProficiency;
      verifiedProjectsCount: number;
    }
  ): UserSkillRecord {
    this.rbac.assertPermission(principal, 'skills:write');
    const existing = this.userSkills.findByUserAndName(principal.userId, input.skillName);
    const now = nowIso();

    if (existing) {
      this.userSkills.updateById(existing.id, {
        category: input.category,
        proficiency: input.proficiency,
        years_experience: input.yearsExperience,
        target_proficiency: input.targetProficiency ?? null,
        verified_projects_count: input.verifiedProjectsCount,
        last_assessed_at: now,
        updated_at: now,
      });
      return this.userSkills.requireById(existing.id);
    }

    return this.userSkills.create({
      id: generateSortableId('skl'),
      userId: principal.userId,
      skillName: input.skillName,
      category: input.category,
      proficiency: input.proficiency,
      yearsExperience: input.yearsExperience,
      targetProficiency: input.targetProficiency ?? null,
      verifiedProjectsCount: input.verifiedProjectsCount,
      lastAssessedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }

  listUserSkills(principal: AuthPrincipal): UserSkillRecord[] {
    this.rbac.assertPermission(principal, 'skills:read');
    return this.userSkills.listByUser(principal.userId);
  }

  analyzeSkillGap(principal: AuthPrincipal, targetRole: string): SkillGapReport {
    this.rbac.assertPermission(principal, 'skills:read');
    const mine = new Map(
      this.userSkills.listByUser(principal.userId).map((s) => [s.skillName.toLowerCase(), s])
    );

    const key = targetRole.trim().toLowerCase();
    const requirements = ROLE_BENCHMARKS[key] ?? ROLE_BENCHMARKS['full-stack engineer']!;

    let earnedWeight = 0;
    let totalWeight = 0;
    const matchedSkills: SkillGapReport['matchedSkills'] = [];
    const gaps: SkillGapReport['gaps'] = [];

    for (const req of requirements) {
      totalWeight += req.weight;
      const userSkill = mine.get(req.skillName.toLowerCase());
      const reqRank = PROFICIENCY_RANK[req.requiredProficiency];
      const curRank = userSkill ? PROFICIENCY_RANK[userSkill.proficiency] : 0;

      if (curRank >= reqRank && userSkill) {
        earnedWeight += req.weight;
        matchedSkills.push({
          skillName: req.skillName,
          current: userSkill.proficiency,
          required: req.requiredProficiency,
        });
      } else {
        if (curRank > 0) {
          earnedWeight += Math.round((req.weight * curRank) / reqRank);
        }
        gaps.push({
          skillName: req.skillName,
          current: userSkill ? userSkill.proficiency : 'none',
          required: req.requiredProficiency,
          gapLevels: reqRank - curRank,
        });
      }
    }

    return {
      targetRole,
      readinessScore: totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0,
      matchedSkills,
      gaps,
    };
  }

  createRoadmap(
    principal: AuthPrincipal,
    input: {
      title: string;
      targetRole: string;
      targetTimelineWeeks: number;
      weeklyStudyHours: number;
      milestones: Array<{
        title: string;
        description: string;
        skillTag?: string;
        weekNumber: number;
        estimatedHours: number;
        resourceUrl?: string;
      }>;
    }
  ): { roadmap: CareerRoadmapRecord; milestones: RoadmapMilestoneRecord[] } {
    this.rbac.assertPermission(principal, 'skills:write');
    const now = nowIso();
    const roadmapId = generateSortableId('rmp');

    const roadmap: CareerRoadmapRecord = {
      id: roadmapId,
      userId: principal.userId,
      title: input.title,
      targetRole: input.targetRole,
      targetTimelineWeeks: input.targetTimelineWeeks,
      weeklyStudyHours: input.weeklyStudyHours,
      status: 'active',
      progressPercent: 0,
      createdAt: now,
      updatedAt: now,
    };

    const createdMilestones: RoadmapMilestoneRecord[] = [];
    this.db.withTransaction(() => {
      this.roadmaps.create(roadmap);
      input.milestones.forEach((m, index) => {
        createdMilestones.push(
          this.milestones.create({
            id: generateSortableId('mil'),
            roadmapId,
            title: m.title,
            description: m.description,
            skillTag: m.skillTag ?? null,
            weekNumber: m.weekNumber,
            estimatedHours: m.estimatedHours,
            resourceUrl: m.resourceUrl ?? null,
            status: 'pending',
            completedAt: null,
            sortOrder: index + 1,
            createdAt: now,
            updatedAt: now,
          })
        );
      });
    });

    return { roadmap, milestones: createdMilestones };
  }

  listRoadmaps(principal: AuthPrincipal) {
    this.rbac.assertPermission(principal, 'skills:read');
    return this.roadmaps.listByUser(principal.userId).map((r) => ({
      roadmap: r,
      milestones: this.milestones.listByRoadmap(r.id),
    }));
  }

  updateMilestoneStatus(
    principal: AuthPrincipal,
    roadmapId: string,
    milestoneId: string,
    status: RoadmapMilestoneRecord['status']
  ): { roadmap: CareerRoadmapRecord; milestone: RoadmapMilestoneRecord } {
    this.rbac.assertPermission(principal, 'skills:write');
    const roadmap = this.roadmaps.requireById(roadmapId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: roadmap.userId });

    const milestone = this.milestones.requireById(milestoneId);
    if (milestone.roadmapId !== roadmapId) {
      throw new NotFoundError('RoadmapMilestone', milestoneId);
    }

    const now = nowIso();
    this.milestones.updateById(milestoneId, {
      status,
      completed_at: status === 'completed' ? now : null,
      updated_at: now,
    });

    const allMilestones = this.milestones.listByRoadmap(roadmapId);
    const completedCount = allMilestones.filter((m) => m.status === 'completed').length;
    const progressPercent =
      allMilestones.length === 0 ? 0 : Math.round((completedCount / allMilestones.length) * 100);

    this.roadmaps.updateById(roadmapId, {
      progress_percent: progressPercent,
      status: progressPercent === 100 ? 'completed' : 'active',
      updated_at: now,
    });

    return {
      roadmap: this.roadmaps.requireById(roadmapId),
      milestone: this.milestones.requireById(milestoneId),
    };
  }

  logStudySession(
    principal: AuthPrincipal,
    input: {
      roadmapId?: string;
      topic: string;
      durationMinutes: number;
      sessionType: StudySessionRecord['sessionType'];
      notes?: string;
    }
  ): StudySessionRecord {
    this.rbac.assertPermission(principal, 'skills:write');
    return this.sessions.create({
      id: generateSortableId('evt'),
      userId: principal.userId,
      roadmapId: input.roadmapId ?? null,
      topic: input.topic,
      durationMinutes: input.durationMinutes,
      sessionType: input.sessionType,
      notes: input.notes ?? null,
      loggedAt: nowIso(),
    });
  }

  getStudySummary(principal: AuthPrincipal): {
    sessions: StudySessionRecord[];
    totalMinutes: number;
    totalHours: number;
  } {
    this.rbac.assertPermission(principal, 'skills:read');
    const sessions = this.sessions.listByUser(principal.userId);
    const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    return {
      sessions,
      totalMinutes,
      totalHours: Number((totalMinutes / 60).toFixed(1)),
    };
  }
}
