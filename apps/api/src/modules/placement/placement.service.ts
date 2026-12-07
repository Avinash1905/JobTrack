import { ConflictError, generateSortableId, NotFoundError, nowIso, type CurrencyCode } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  DriveRegistrationRepository,
  MockTestRepository,
  PlacementCohortRepository,
  PlacementDriveRepository,
  StudentAcademicRepository,
} from './placement.repository.js';
import type {
  DriveRegistrationRecord,
  PlacementCohortRecord,
  PlacementDriveRecord,
  PlacementMockTestRecord,
  StudentAcademicRecord,
} from './placement.types.js';

export interface EligibilityCheckResult {
  eligible: boolean;
  reasons: string[];
}

export interface CohortAnalyticsSummary {
  cohort: PlacementCohortRecord;
  totalStudents: number;
  placedCount: number;
  shortlistedCount: number;
  placementRatePercent: number;
  averagePackageAnnual: number;
  highestPackageAnnual: number;
  averageReadinessScore: number;
  branchBreakdown: Array<{ branch: string; total: number; placed: number }>;
}

export class PlacementCellService {
  private readonly db: DatabaseConnection;
  private readonly cohorts: PlacementCohortRepository;
  private readonly students: StudentAcademicRepository;
  private readonly drives: PlacementDriveRepository;
  private readonly registrations: DriveRegistrationRepository;
  private readonly mockTests: MockTestRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.db = deps.db;
    this.cohorts = new PlacementCohortRepository(deps.db);
    this.students = new StudentAcademicRepository(deps.db);
    this.drives = new PlacementDriveRepository(deps.db);
    this.registrations = new DriveRegistrationRepository(deps.db);
    this.mockTests = new MockTestRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  createCohort(
    principal: AuthPrincipal,
    input: {
      name: string;
      academicYear: string;
      department: string;
      coordinatorName: string;
      targetPlacementRate: number;
    }
  ): PlacementCohortRecord {
    this.rbac.assertPermission(principal, 'placement:manage');
    const now = nowIso();
    return this.cohorts.create({
      id: generateSortableId('coh'),
      organizationId: principal.organizationId ?? null,
      createdByUserId: principal.userId,
      name: input.name,
      academicYear: input.academicYear,
      department: input.department,
      coordinatorName: input.coordinatorName,
      targetPlacementRate: input.targetPlacementRate,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  listCohorts(principal: AuthPrincipal) {
    this.rbac.assertPermission(principal, 'placement:read');
    return this.cohorts.list({ page: 1, pageSize: 100 }).items;
  }

  enrollStudent(
    principal: AuthPrincipal,
    cohortId: string,
    input: {
      userId: string;
      rollNumber: string;
      branch: string;
      cgpa: number;
      activeBacklogs: number;
      graduationYear: number;
      mentorUserId?: string;
    }
  ): StudentAcademicRecord {
    this.rbac.assertPermission(principal, 'placement:manage');
    this.cohorts.requireById(cohortId);
    const existing = this.students.findByCohortAndUser(cohortId, input.userId);
    if (existing) {
      throw new ConflictError('Student is already enrolled in this cohort');
    }

    const now = nowIso();
    const initialReadiness = Math.min(100, Math.round(input.cgpa * 8 + (input.activeBacklogs === 0 ? 15 : 0)));
    return this.students.create({
      id: generateSortableId('usr'),
      cohortId,
      userId: input.userId,
      rollNumber: input.rollNumber,
      branch: input.branch,
      cgpa: input.cgpa,
      activeBacklogs: input.activeBacklogs,
      graduationYear: input.graduationYear,
      readinessScore: initialReadiness,
      placementStatus: 'unplaced',
      placedCompany: null,
      placedPackageAnnual: null,
      mentorUserId: input.mentorUserId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  createDrive(
    principal: AuthPrincipal,
    input: {
      cohortId: string;
      companyName: string;
      roleTitle: string;
      packageAnnual: number;
      currency: CurrencyCode;
      minCgpa: number;
      maxBacklogs: number;
      allowedBranches: string[];
      driveDate: string;
      registrationDeadline: string;
      location: string;
    }
  ): PlacementDriveRecord {
    this.rbac.assertPermission(principal, 'placement:manage');
    this.cohorts.requireById(input.cohortId);
    const now = nowIso();
    return this.drives.create({
      id: generateSortableId('drv'),
      cohortId: input.cohortId,
      companyName: input.companyName,
      roleTitle: input.roleTitle,
      packageAnnual: input.packageAnnual,
      currency: input.currency,
      minCgpa: input.minCgpa,
      maxBacklogs: input.maxBacklogs,
      allowedBranches: input.allowedBranches,
      driveDate: input.driveDate,
      registrationDeadline: input.registrationDeadline,
      location: input.location,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    });
  }

  listDrives(principal: AuthPrincipal, cohortId?: string): PlacementDriveRecord[] {
    this.rbac.assertPermission(principal, 'placement:read');
    if (cohortId) {
      return this.drives.listByCohort(cohortId);
    }
    return this.drives.list({ page: 1, pageSize: 100 }).items;
  }

  evaluateEligibility(student: StudentAcademicRecord, drive: PlacementDriveRecord): EligibilityCheckResult {
    const reasons: string[] = [];
    if (student.cgpa < drive.minCgpa) {
      reasons.push(`CGPA ${student.cgpa} is below required minimum ${drive.minCgpa}`);
    }
    if (student.activeBacklogs > drive.maxBacklogs) {
      reasons.push(`Active backlogs (${student.activeBacklogs}) exceed max allowed (${drive.maxBacklogs})`);
    }
    if (
      drive.allowedBranches.length > 0 &&
      !drive.allowedBranches.some((b) => b.toLowerCase() === student.branch.toLowerCase())
    ) {
      reasons.push(`Branch '${student.branch}' is not in eligible list (${drive.allowedBranches.join(', ')})`);
    }
    if (student.placementStatus === 'opted_out') {
      reasons.push('Student has opted out of campus placement drives');
    }
    return {
      eligible: reasons.length === 0,
      reasons,
    };
  }

  registerForDrive(
    principal: AuthPrincipal,
    driveId: string,
    resumeId?: string
  ): DriveRegistrationRecord {
    this.rbac.assertPermission(principal, 'placement:read');
    const drive = this.drives.requireById(driveId);
    const student = this.students.findByCohortAndUser(drive.cohortId, principal.userId);
    if (!student) {
      throw new NotFoundError('StudentAcademicRecord', `${drive.cohortId}:${principal.userId}`);
    }

    const check = this.evaluateEligibility(student, drive);
    if (!check.eligible) {
      throw new ConflictError(`Ineligible for drive: ${check.reasons.join('; ')}`);
    }

    const existingRegs = this.registrations.listByDrive(driveId);
    if (existingRegs.some((r) => r.studentUserId === principal.userId)) {
      throw new ConflictError('Already registered for this placement drive');
    }

    // Allocate deterministic 15-minute interview slot starting at 09:00 on driveDate
    const slotIndex = existingRegs.length;
    const hour = 9 + Math.floor((slotIndex * 15) / 60);
    const minute = (slotIndex * 15) % 60;
    const slotTime = `${drive.driveDate} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    const now = nowIso();
    return this.registrations.create({
      id: generateSortableId('evt'),
      driveId,
      studentUserId: principal.userId,
      resumeId: resumeId ?? null,
      eligibilityPassed: true,
      eligibilityReasons: [],
      stage: 'registered',
      slotTime,
      registeredAt: now,
      updatedAt: now,
    });
  }

  updateDriveRegistrationStage(
    principal: AuthPrincipal,
    driveId: string,
    registrationId: string,
    stage: DriveRegistrationRecord['stage']
  ): DriveRegistrationRecord {
    this.rbac.assertPermission(principal, 'placement:manage');
    const drive = this.drives.requireById(driveId);
    const reg = this.registrations.requireById(registrationId);
    if (reg.driveId !== driveId) {
      throw new NotFoundError('DriveRegistration', registrationId);
    }

    const now = nowIso();
    this.db.withTransaction(() => {
      this.registrations.updateById(registrationId, { stage, updated_at: now });
      if (stage === 'selected') {
        const student = this.students.findByCohortAndUser(drive.cohortId, reg.studentUserId);
        if (student) {
          this.students.updateById(student.id, {
            placement_status: 'placed',
            placed_company: drive.companyName,
            placed_package_annual: drive.packageAnnual,
            updated_at: now,
          });
        }
      }
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'stage_changed',
      entityType: 'drive_registration',
      entityId: registrationId,
      after: { driveId, stage },
    });

    return this.registrations.requireById(registrationId);
  }

  recordMockTest(
    principal: AuthPrincipal,
    input: {
      cohortId: string;
      studentUserId: string;
      testTitle: string;
      category: PlacementMockTestRecord['category'];
      score: number;
      maxScore: number;
    }
  ): { test: PlacementMockTestRecord; updatedReadinessScore: number } {
    this.rbac.assertPermission(principal, 'placement:manage');
    const student = this.students.findByCohortAndUser(input.cohortId, input.studentUserId);
    if (!student) {
      throw new NotFoundError('StudentAcademicRecord', input.studentUserId);
    }

    const pct = Number(((input.score / input.maxScore) * 100).toFixed(1));
    const test = this.mockTests.create({
      id: generateSortableId('evt'),
      cohortId: input.cohortId,
      studentUserId: input.studentUserId,
      testTitle: input.testTitle,
      category: input.category,
      score: input.score,
      maxScore: input.maxScore,
      percentile: pct,
      takenAt: nowIso(),
    });

    const allTests = this.mockTests.listByStudent(input.studentUserId);
    const avgPct =
      allTests.reduce((s, t) => s + (t.score / t.maxScore) * 100, 0) / Math.max(1, allTests.length);
    const updatedReadinessScore = Math.min(
      100,
      Math.round(student.cgpa * 4 + avgPct * 0.5 + (student.activeBacklogs === 0 ? 10 : 0))
    );

    this.students.updateById(student.id, {
      readiness_score: updatedReadinessScore,
      updated_at: nowIso(),
    });

    return { test, updatedReadinessScore };
  }

  getCohortAnalytics(principal: AuthPrincipal, cohortId: string): CohortAnalyticsSummary {
    this.rbac.assertPermission(principal, 'placement:read');
    const cohort = this.cohorts.requireById(cohortId);
    const list = this.students.listByCohort(cohortId);
    const placed = list.filter((s) => s.placementStatus === 'placed');
    const shortlisted = list.filter((s) => s.placementStatus === 'shortlisted');
    const packages = placed
      .map((s) => s.placedPackageAnnual)
      .filter((p): p is number => p !== null);

    const branchMap = new Map<string, { total: number; placed: number }>();
    for (const s of list) {
      const entry = branchMap.get(s.branch) ?? { total: 0, placed: 0 };
      entry.total += 1;
      if (s.placementStatus === 'placed') entry.placed += 1;
      branchMap.set(s.branch, entry);
    }

    return {
      cohort,
      totalStudents: list.length,
      placedCount: placed.length,
      shortlistedCount: shortlisted.length,
      placementRatePercent:
        list.length === 0 ? 0 : Number(((placed.length / list.length) * 100).toFixed(1)),
      averagePackageAnnual:
        packages.length === 0
          ? 0
          : Math.round(packages.reduce((a, b) => a + b, 0) / packages.length),
      highestPackageAnnual: packages.length === 0 ? 0 : Math.max(...packages),
      averageReadinessScore:
        list.length === 0
          ? 0
          : Math.round(list.reduce((a, b) => a + b.readinessScore, 0) / list.length),
      branchBreakdown: [...branchMap.entries()].map(([branch, stats]) => ({ branch, ...stats })),
    };
  }
}
