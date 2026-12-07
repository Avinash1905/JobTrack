import type { CurrencyCode } from '@jobtrack/shared';
import { BaseRepository, type DatabaseConnection, type SqlParam } from '../../db/index.js';
import type {
  DriveRegistrationRecord,
  PlacementCohortRecord,
  PlacementDriveRecord,
  PlacementMockTestRecord,
  StudentAcademicRecord,
} from './placement.types.js';

interface CohortRow extends Record<string, SqlParam> {
  id: string;
  organization_id: string | null;
  created_by_user_id: string;
  name: string;
  academic_year: string;
  department: string;
  coordinator_name: string;
  target_placement_rate: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export class PlacementCohortRepository extends BaseRepository<PlacementCohortRecord, CohortRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'placement_cohorts',
      entityName: 'PlacementCohort',
      columns: [
        'id',
        'organization_id',
        'created_by_user_id',
        'name',
        'academic_year',
        'department',
        'coordinator_name',
        'target_placement_rate',
        'status',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        organizationId: r.organization_id,
        createdByUserId: r.created_by_user_id,
        name: r.name,
        academicYear: r.academic_year,
        department: r.department,
        coordinatorName: r.coordinator_name,
        targetPlacementRate: r.target_placement_rate,
        status: r.status as PlacementCohortRecord['status'],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: PlacementCohortRecord): PlacementCohortRecord {
    this.insertRow({
      id: rec.id,
      organization_id: rec.organizationId,
      created_by_user_id: rec.createdByUserId,
      name: rec.name,
      academic_year: rec.academicYear,
      department: rec.department,
      coordinator_name: rec.coordinatorName,
      target_placement_rate: rec.targetPlacementRate,
      status: rec.status,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }
}

interface StudentAcademicRow extends Record<string, SqlParam> {
  id: string;
  cohort_id: string;
  user_id: string;
  roll_number: string;
  branch: string;
  cgpa: number;
  active_backlogs: number;
  graduation_year: number;
  readiness_score: number;
  placement_status: string;
  placed_company: string | null;
  placed_package_annual: number | null;
  mentor_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export class StudentAcademicRepository extends BaseRepository<StudentAcademicRecord, StudentAcademicRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'student_academic_records',
      entityName: 'StudentAcademicRecord',
      columns: [
        'id',
        'cohort_id',
        'user_id',
        'roll_number',
        'branch',
        'cgpa',
        'active_backlogs',
        'graduation_year',
        'readiness_score',
        'placement_status',
        'placed_company',
        'placed_package_annual',
        'mentor_user_id',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        cohortId: r.cohort_id,
        userId: r.user_id,
        rollNumber: r.roll_number,
        branch: r.branch,
        cgpa: r.cgpa,
        activeBacklogs: r.active_backlogs,
        graduationYear: r.graduation_year,
        readinessScore: r.readiness_score,
        placementStatus: r.placement_status as StudentAcademicRecord['placementStatus'],
        placedCompany: r.placed_company,
        placedPackageAnnual: r.placed_package_annual,
        mentorUserId: r.mentor_user_id,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: StudentAcademicRecord): StudentAcademicRecord {
    this.insertRow({
      id: rec.id,
      cohort_id: rec.cohortId,
      user_id: rec.userId,
      roll_number: rec.rollNumber,
      branch: rec.branch,
      cgpa: rec.cgpa,
      active_backlogs: rec.activeBacklogs,
      graduation_year: rec.graduationYear,
      readiness_score: rec.readinessScore,
      placement_status: rec.placementStatus,
      placed_company: rec.placedCompany,
      placed_package_annual: rec.placedPackageAnnual,
      mentor_user_id: rec.mentorUserId,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  findByCohortAndUser(cohortId: string, userId: string): StudentAcademicRecord | null {
    const row = this.db.get<StudentAcademicRow>(
      `SELECT ${this.selectColumnsSql} FROM student_academic_records WHERE cohort_id = ? AND user_id = ? LIMIT 1;`,
      [cohortId, userId]
    );
    return row ? this.mapRow(row) : null;
  }

  listByCohort(cohortId: string): StudentAcademicRecord[] {
    const rows = this.db.all<StudentAcademicRow>(
      `SELECT ${this.selectColumnsSql} FROM student_academic_records WHERE cohort_id = ? ORDER BY cgpa DESC;`,
      [cohortId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface DriveRow extends Record<string, SqlParam> {
  id: string;
  cohort_id: string;
  company_name: string;
  role_title: string;
  package_annual: number;
  currency: string;
  min_cgpa: number;
  max_backlogs: number;
  allowed_branches_json: string;
  drive_date: string;
  registration_deadline: string;
  location: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export class PlacementDriveRepository extends BaseRepository<PlacementDriveRecord, DriveRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'placement_drives',
      entityName: 'PlacementDrive',
      defaultSortColumn: 'drive_date',
      columns: [
        'id',
        'cohort_id',
        'company_name',
        'role_title',
        'package_annual',
        'currency',
        'min_cgpa',
        'max_backlogs',
        'allowed_branches_json',
        'drive_date',
        'registration_deadline',
        'location',
        'status',
        'created_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        cohortId: r.cohort_id,
        companyName: r.company_name,
        roleTitle: r.role_title,
        packageAnnual: r.package_annual,
        currency: r.currency as CurrencyCode,
        minCgpa: r.min_cgpa,
        maxBacklogs: r.max_backlogs,
        allowedBranches: JSON.parse(r.allowed_branches_json) as string[],
        driveDate: r.drive_date,
        registrationDeadline: r.registration_deadline,
        location: r.location,
        status: r.status as PlacementDriveRecord['status'],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: PlacementDriveRecord): PlacementDriveRecord {
    this.insertRow({
      id: rec.id,
      cohort_id: rec.cohortId,
      company_name: rec.companyName,
      role_title: rec.roleTitle,
      package_annual: rec.packageAnnual,
      currency: rec.currency,
      min_cgpa: rec.minCgpa,
      max_backlogs: rec.maxBacklogs,
      allowed_branches_json: JSON.stringify(rec.allowedBranches),
      drive_date: rec.driveDate,
      registration_deadline: rec.registrationDeadline,
      location: rec.location,
      status: rec.status,
      created_at: rec.createdAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByCohort(cohortId: string): PlacementDriveRecord[] {
    const rows = this.db.all<DriveRow>(
      `SELECT ${this.selectColumnsSql} FROM placement_drives WHERE cohort_id = ? ORDER BY drive_date ASC;`,
      [cohortId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface RegistrationRow extends Record<string, SqlParam> {
  id: string;
  drive_id: string;
  student_user_id: string;
  resume_id: string | null;
  eligibility_passed: number;
  eligibility_reasons_json: string;
  stage: string;
  slot_time: string | null;
  registered_at: string;
  updated_at: string;
}

export class DriveRegistrationRepository extends BaseRepository<DriveRegistrationRecord, RegistrationRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'drive_registrations',
      entityName: 'DriveRegistration',
      defaultSortColumn: 'registered_at',
      columns: [
        'id',
        'drive_id',
        'student_user_id',
        'resume_id',
        'eligibility_passed',
        'eligibility_reasons_json',
        'stage',
        'slot_time',
        'registered_at',
        'updated_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        driveId: r.drive_id,
        studentUserId: r.student_user_id,
        resumeId: r.resume_id,
        eligibilityPassed: Boolean(r.eligibility_passed),
        eligibilityReasons: JSON.parse(r.eligibility_reasons_json) as string[],
        stage: r.stage as DriveRegistrationRecord['stage'],
        slotTime: r.slot_time,
        registeredAt: r.registered_at,
        updatedAt: r.updated_at,
      }),
    });
  }

  create(rec: DriveRegistrationRecord): DriveRegistrationRecord {
    this.insertRow({
      id: rec.id,
      drive_id: rec.driveId,
      student_user_id: rec.studentUserId,
      resume_id: rec.resumeId,
      eligibility_passed: rec.eligibilityPassed ? 1 : 0,
      eligibility_reasons_json: JSON.stringify(rec.eligibilityReasons),
      stage: rec.stage,
      slot_time: rec.slotTime,
      registered_at: rec.registeredAt,
      updated_at: rec.updatedAt,
    });
    return rec;
  }

  listByDrive(driveId: string): DriveRegistrationRecord[] {
    const rows = this.db.all<RegistrationRow>(
      `SELECT ${this.selectColumnsSql} FROM drive_registrations WHERE drive_id = ? ORDER BY registered_at ASC;`,
      [driveId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}

interface MockTestRow extends Record<string, SqlParam> {
  id: string;
  cohort_id: string;
  student_user_id: string;
  test_title: string;
  category: string;
  score: number;
  max_score: number;
  percentile: number | null;
  taken_at: string;
}

export class MockTestRepository extends BaseRepository<PlacementMockTestRecord, MockTestRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'placement_mock_tests',
      entityName: 'PlacementMockTest',
      defaultSortColumn: 'taken_at',
      columns: [
        'id',
        'cohort_id',
        'student_user_id',
        'test_title',
        'category',
        'score',
        'max_score',
        'percentile',
        'taken_at',
      ],
      mapRow: (r) => ({
        id: r.id,
        cohortId: r.cohort_id,
        studentUserId: r.student_user_id,
        testTitle: r.test_title,
        category: r.category as PlacementMockTestRecord['category'],
        score: r.score,
        maxScore: r.max_score,
        percentile: r.percentile,
        takenAt: r.taken_at,
      }),
    });
  }

  create(rec: PlacementMockTestRecord): PlacementMockTestRecord {
    this.insertRow({
      id: rec.id,
      cohort_id: rec.cohortId,
      student_user_id: rec.studentUserId,
      test_title: rec.testTitle,
      category: rec.category,
      score: rec.score,
      max_score: rec.maxScore,
      percentile: rec.percentile,
      taken_at: rec.takenAt,
    });
    return rec;
  }

  listByStudent(studentUserId: string): PlacementMockTestRecord[] {
    const rows = this.db.all<MockTestRow>(
      `SELECT ${this.selectColumnsSql} FROM placement_mock_tests WHERE student_user_id = ? ORDER BY taken_at DESC;`,
      [studentUserId]
    );
    return rows.map((r) => this.mapRow(r));
  }
}
