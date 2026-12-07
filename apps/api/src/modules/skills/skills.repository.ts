import type { SkillProficiency } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  CareerRoadmapRecord,
  RoadmapMilestoneRecord,
  SkillCatalogItem,
  SkillCategory,
  StudySessionRecord,
  UserSkillRecord,
} from './skills.types.js';

interface SkillCatalogRow extends Record<string, SqlParam> {
  id: string;
  name: string;
  slug: string;
  category: string;
  demand_index: number;
  description: string;
  created_at: string;
}

export class SkillCatalogRepository extends BaseRepository<SkillCatalogItem, SkillCatalogRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'skills_catalog',
      entityName: 'SkillCatalog',
      defaultSortColumn: 'demand_index',
      columns: ['id', 'name', 'slug', 'category', 'demand_index', 'description', 'created_at'],
      mapRow: (r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        category: r.category as SkillCategory,
        demandIndex: r.demand_index,
        description: r.description,
        createdAt: r.created_at,
      }),
    });
  }

  upsert(item: SkillCatalogItem): void {
    this.db.run(
      `INSERT INTO skills_catalog (id, name, slug, category, demand_index, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET demand_index = excluded.demand_index, description = excluded.description;`,
      [item.id, item.name, item.slug, item.category, item.demandIndex, item.description, item.createdAt]
    );
  }
}

interface UserSkillRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  skill_name: string;
  category: string;
  proficiency: string;
  years_experience: number;
  target_proficiency: string | null;
  verified_projects_count: number;
  last_assessed_at: string | null;
  created_at: string;
  updated_at: string;
}

export class UserSkillRepository extends BaseRepository<UserSkillRecord, UserSkillRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'user_skills',
      entityName: 'UserSkill',
      columns: [
        'id',
        'user_id',
        'skill_name',
        'category',
        'proficiency',
        'years_experience',
        'target_proficiency',
        'verified_projects_count',
        'last_assessed_at',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        skillName: r.skill_name,
        category: r.category as SkillCategory,
        proficiency: r.proficiency as SkillProficiency,
        yearsExperience: r.years_experience,
        targetProficiency: r.target_proficiency as SkillProficiency | null,
        verifiedProjectsCount: r.verified_projects_count,
        lastAssessedAt: r.last_assessed_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  listByUser(userId: string): UserSkillRecord[] {
    const rows = this.db.all<UserSkillRow>(
      `SELECT ${this.selectColumnsSql} FROM user_skills WHERE user_id = ? ORDER BY updated_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }

  findByUserAndName(userId: string, skillName: string): UserSkillRecord | null {
    const row = this.db.get<UserSkillRow>(
      `SELECT ${this.selectColumnsSql} FROM user_skills WHERE user_id = ? AND LOWER(skill_name) = LOWER(?) LIMIT 1;`,
      [userId, skillName]
    );
    return row ? this.mapRow(row) : null;
  }

  create(rec: UserSkillRecord): UserSkillRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      skill_name: rec.skillName,
      category: rec.category,
      proficiency: rec.proficiency,
      years_experience: rec.yearsExperience,
      target_proficiency: rec.targetProficiency,
      verified_projects_count: rec.verifiedProjectsCount,
      last_assessed_at: rec.lastAssessedAt,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }
}

interface RoadmapRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  title: string;
  target_role: string;
  target_timeline_weeks: number;
  weekly_study_hours: number;
  status: string;
  progress_percent: number;
  created_at: string;
  updated_at: string;
}

export class CareerRoadmapRepository extends BaseRepository<CareerRoadmapRecord, RoadmapRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'career_roadmaps',
      entityName: 'CareerRoadmap',
      columns: [
        'id',
        'user_id',
        'title',
        'target_role',
        'target_timeline_weeks',
        'weekly_study_hours',
        'status',
        'progress_percent',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        title: r.title,
        targetRole: r.target_role,
        targetTimelineWeeks: r.target_timeline_weeks,
        weeklyStudyHours: r.weekly_study_hours,
        status: r.status as CareerRoadmapRecord['status'],
        progressPercent: r.progress_percent,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: CareerRoadmapRecord): CareerRoadmapRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      title: rec.title,
      target_role: rec.targetRole,
      target_timeline_weeks: rec.targetTimelineWeeks,
      weekly_study_hours: rec.weeklyStudyHours,
      status: rec.status,
      progress_percent: rec.progressPercent,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByUser(userId: string): CareerRoadmapRecord[] {
    const rows = this.db.all<RoadmapRow>(
      `SELECT ${this.selectColumnsSql} FROM career_roadmaps WHERE user_id = ? ORDER BY updated_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface MilestoneRow extends Record<string, SqlParam> {
  id: string;
  roadmap_id: string;
  title: string;
  description: string;
  skill_tag: string | null;
  week_number: number;
  estimated_hours: number;
  resource_url: string | null;
  status: string;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export class RoadmapMilestoneRepository extends BaseRepository<RoadmapMilestoneRecord, MilestoneRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'roadmap_milestones',
      entityName: 'RoadmapMilestone',
      defaultSortColumn: 'sort_order',
      columns: [
        'id',
        'roadmap_id',
        'title',
        'description',
        'skill_tag',
        'week_number',
        'estimated_hours',
        'resource_url',
        'status',
        'completed_at',
        'sort_order',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        roadmapId: r.roadmap_id,
        title: r.title,
        description: r.description,
        skillTag: r.skill_tag,
        weekNumber: r.week_number,
        estimatedHours: r.estimated_hours,
        resourceUrl: r.resource_url,
        status: r.status as RoadmapMilestoneRecord['status'],
        completedAt: r.completed_at,
        sortOrder: r.sort_order,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: RoadmapMilestoneRecord): RoadmapMilestoneRecord {
    this.insertRow({
      id: rec.id,
      roadmap_id: rec.roadmapId,
      title: rec.title,
      description: rec.description,
      skill_tag: rec.skillTag,
      week_number: rec.weekNumber,
      estimated_hours: rec.estimatedHours,
      resource_url: rec.resourceUrl,
      status: rec.status,
      completed_at: rec.completedAt,
      sort_order: rec.sortOrder,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByRoadmap(roadmapId: string): RoadmapMilestoneRecord[] {
    const rows = this.db.all<MilestoneRow>(
      `SELECT ${this.selectColumnsSql} FROM roadmap_milestones WHERE roadmap_id = ? ORDER BY week_number ASC, sort_order ASC;`,
      [roadmapId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface StudySessionRow extends Record<string, SqlParam> {
  id: string;
  user_id: string;
  roadmap_id: string | null;
  topic: string;
  duration_minutes: number;
  session_type: string;
  notes: string | null;
  logged_at: string;
}

export class StudySessionRepository extends BaseRepository<StudySessionRecord, StudySessionRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'study_sessions',
      entityName: 'StudySession',
      defaultSortColumn: 'logged_at',
      columns: ['id', 'user_id', 'roadmap_id', 'topic', 'duration_minutes', 'session_type', 'notes', 'logged_at'],
      mapRow: (r) => ({
        id: r.id,
        userId: r.user_id,
        roadmapId: r.roadmap_id,
        topic: r.topic,
        durationMinutes: r.duration_minutes,
        sessionType: r.session_type as StudySessionRecord['sessionType'],
        notes: r.notes,
        loggedAt: r.logged_at,
      }),
    });
  }

  create(rec: StudySessionRecord): StudySessionRecord {
    this.insertRow({
      id: rec.id,
      user_id: rec.userId,
      roadmap_id: rec.roadmapId,
      topic: rec.topic,
      duration_minutes: rec.durationMinutes,
      session_type: rec.sessionType,
      notes: rec.notes,
      logged_at: rec.loggedAt,
    });
    return rec;
  }

  listByUser(userId: string): StudySessionRecord[] {
    const rows = this.db.all<StudySessionRow>(
      `SELECT ${this.selectColumnsSql} FROM study_sessions WHERE user_id = ? ORDER BY logged_at DESC;`,
      [userId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
