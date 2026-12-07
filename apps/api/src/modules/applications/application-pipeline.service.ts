import {
  ConflictError,
  diffDays,
  generateSortableId,
  NotFoundError,
  nowIso,
  StateMachine,
  type ApplicationStatus,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, WhereCondition } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import {
  ApplicationEventRepository,
  ApplicationNoteRepository,
  ApplicationRepository,
  PipelineStageRepository,
  ReferralRepository,
} from './application.repository.js';
import type {
  ApplicationEventRecord,
  ApplicationNoteRecord,
  ApplicationRecord,
  CreateApplicationInput,
  PipelineStageRecord,
  ReferralRecord,
  UpdateApplicationInput,
} from './application.types.js';

const DEFAULT_STAGES: Array<{
  key: ApplicationStatus;
  label: string;
  sortOrder: number;
  wipLimit: number | null;
  slaDays: number | null;
  color: string;
  isTerminal: boolean;
}> = [
  { key: 'saved', label: 'Saved', sortOrder: 1, wipLimit: null, slaDays: 14, color: '#64748b', isTerminal: false },
  { key: 'preparing', label: 'Preparing', sortOrder: 2, wipLimit: 10, slaDays: 5, color: '#8b5cf6', isTerminal: false },
  { key: 'applied', label: 'Applied', sortOrder: 3, wipLimit: null, slaDays: 14, color: '#3b82f6', isTerminal: false },
  { key: 'screening', label: 'Screening', sortOrder: 4, wipLimit: 15, slaDays: 7, color: '#06b6d4', isTerminal: false },
  { key: 'assessment', label: 'Assessment', sortOrder: 5, wipLimit: 10, slaDays: 7, color: '#f59e0b', isTerminal: false },
  { key: 'interviewing', label: 'Interviewing', sortOrder: 6, wipLimit: 8, slaDays: 10, color: '#4f46e5', isTerminal: false },
  { key: 'final_round', label: 'Final Round', sortOrder: 7, wipLimit: 5, slaDays: 7, color: '#6366f1', isTerminal: false },
  { key: 'offer_received', label: 'Offer Received', sortOrder: 8, wipLimit: null, slaDays: 5, color: '#10b981', isTerminal: false },
  { key: 'offer_accepted', label: 'Offer Accepted', sortOrder: 9, wipLimit: null, slaDays: null, color: '#059669', isTerminal: true },
  { key: 'offer_declined', label: 'Offer Declined', sortOrder: 10, wipLimit: null, slaDays: null, color: '#6b7280', isTerminal: true },
  { key: 'rejected', label: 'Rejected', sortOrder: 11, wipLimit: null, slaDays: null, color: '#ef4444', isTerminal: true },
  { key: 'withdrawn', label: 'Withdrawn', sortOrder: 12, wipLimit: null, slaDays: null, color: '#9ca3af', isTerminal: true },
  { key: 'archived', label: 'Archived', sortOrder: 13, wipLimit: null, slaDays: null, color: '#475569', isTerminal: true },
];

const APPLICATION_STATE_MACHINE = new StateMachine<ApplicationStatus>([
  { from: 'saved', to: 'preparing' },
  { from: 'saved', to: 'applied' },
  { from: 'saved', to: 'withdrawn' },
  { from: 'saved', to: 'archived' },
  { from: 'preparing', to: 'applied' },
  { from: 'preparing', to: 'saved' },
  { from: 'preparing', to: 'withdrawn' },
  { from: 'preparing', to: 'archived' },
  { from: 'applied', to: 'screening' },
  { from: 'applied', to: 'assessment' },
  { from: 'applied', to: 'interviewing' },
  { from: 'applied', to: 'rejected' },
  { from: 'applied', to: 'withdrawn' },
  { from: 'screening', to: 'assessment' },
  { from: 'screening', to: 'interviewing' },
  { from: 'screening', to: 'rejected' },
  { from: 'screening', to: 'withdrawn' },
  { from: 'assessment', to: 'interviewing' },
  { from: 'assessment', to: 'final_round' },
  { from: 'assessment', to: 'rejected' },
  { from: 'assessment', to: 'withdrawn' },
  { from: 'interviewing', to: 'final_round' },
  { from: 'interviewing', to: 'offer_received' },
  { from: 'interviewing', to: 'rejected' },
  { from: 'interviewing', to: 'withdrawn' },
  { from: 'final_round', to: 'offer_received' },
  { from: 'final_round', to: 'rejected' },
  { from: 'final_round', to: 'withdrawn' },
  { from: 'offer_received', to: 'offer_accepted' },
  { from: 'offer_received', to: 'offer_declined' },
  { from: ['offer_accepted', 'offer_declined', 'rejected', 'withdrawn'], to: 'archived' },
]);

export interface KanbanColumn {
  stage: PipelineStageRecord;
  applications: ApplicationRecord[];
  count: number;
  wipExceeded: boolean;
}

export interface SlaAlert {
  applicationId: string;
  companyName: string;
  jobTitle: string;
  stageKey: string;
  daysInStage: number;
  slaDays: number;
  overdueDays: number;
}

export class ApplicationPipelineService {
  private readonly db: DatabaseConnection;
  private readonly apps: ApplicationRepository;
  private readonly stages: PipelineStageRepository;
  private readonly notes: ApplicationNoteRepository;
  private readonly events: ApplicationEventRepository;
  private readonly referrals: ReferralRepository;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
  }) {
    this.db = deps.db;
    this.apps = new ApplicationRepository(deps.db);
    this.stages = new PipelineStageRepository(deps.db);
    this.notes = new ApplicationNoteRepository(deps.db);
    this.events = new ApplicationEventRepository(deps.db);
    this.referrals = new ReferralRepository(deps.db);
    this.rbac = deps.rbac;
    this.audit = deps.audit;
  }

  ensureUserStages(userId: string): PipelineStageRecord[] {
    const existing = this.stages.listByUser(userId);
    if (existing.length > 0) return existing;

    const now = nowIso();
    return this.db.withTransaction(() => {
      const created: PipelineStageRecord[] = [];
      for (const s of DEFAULT_STAGES) {
        created.push(
          this.stages.create({
            id: generateSortableId('stg'),
            userId,
            key: s.key,
            label: s.label,
            sortOrder: s.sortOrder,
            wipLimit: s.wipLimit,
            slaDays: s.slaDays,
            color: s.color,
            isTerminal: s.isTerminal,
            createdAt: now,
          })
        );
      }
      return created;
    });
  }

  updateStageConfig(
    userId: string,
    stageKey: string,
    patch: { label?: string; wipLimit?: number | null; slaDays?: number | null; color?: string }
  ): PipelineStageRecord {
    const stages = this.ensureUserStages(userId);
    const stage = stages.find((s) => s.key === stageKey);
    if (!stage) {
      throw new NotFoundError('PipelineStage', stageKey);
    }
    this.stages.updateById(stage.id, {
      ...(patch.label !== undefined ? { label: patch.label } : {}),
      ...(patch.wipLimit !== undefined ? { wip_limit: patch.wipLimit } : {}),
      ...(patch.slaDays !== undefined ? { sla_days: patch.slaDays } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
    });
    return this.stages.requireById(stage.id);
  }

  createApplication(principal: AuthPrincipal, input: CreateApplicationInput): ApplicationRecord {
    this.rbac.assertPermission(principal, 'application:write');
    this.ensureUserStages(principal.userId);

    const now = nowIso();
    const id = generateSortableId('app');
    const appliedAt =
      input.status === 'applied' || input.status === 'screening' || input.status === 'interviewing'
        ? now
        : null;

    const record: ApplicationRecord = {
      id,
      userId: principal.userId,
      jobId: input.jobId ?? null,
      resumeId: input.resumeId ?? null,
      companyName: input.companyName,
      jobTitle: input.jobTitle,
      jobUrl: input.jobUrl ?? null,
      location: input.location ?? null,
      workMode: input.workMode,
      employmentType: input.employmentType,
      status: input.status,
      stageKey: input.status,
      priority: input.priority,
      source: input.source,
      expectedSalary: input.expectedSalary ?? null,
      offeredSalary: null,
      currency: input.currency,
      matchScore: null,
      appliedAt,
      deadlineAt: input.deadlineAt ?? null,
      followUpAt: input.followUpAt ?? null,
      stageEnteredAt: now,
      archivedAt: input.status === 'archived' ? now : null,
      tags: input.tags,
      customFields: input.customFields,
      createdAt: now,
      updatedAt: now,
    };

    this.db.withTransaction(() => {
      this.apps.create(record);
      this.events.create({
        id: generateSortableId('evt'),
        applicationId: id,
        userId: principal.userId,
        eventType: 'application_created',
        fromStage: null,
        toStage: record.stageKey,
        summary: `Created application for ${record.jobTitle} at ${record.companyName}`,
        metadata: { status: record.status },
        occurredAt: now,
      });
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'create',
      entityType: 'application',
      entityId: id,
      after: { companyName: record.companyName, jobTitle: record.jobTitle, status: record.status },
    });

    return record;
  }

  listApplications(
    principal: AuthPrincipal,
    filters: {
      status?: ApplicationStatus;
      priority?: string;
      company?: string;
      includeArchived?: boolean;
      page?: number;
      pageSize?: number;
      sortBy?: string;
      sortDir?: 'asc' | 'desc';
    }
  ): { items: ApplicationRecord[]; pagination: PaginationMeta } {
    this.rbac.assertPermission(principal, 'application:read');
    const where: WhereCondition[] = [{ column: 'user_id', op: 'eq', value: principal.userId }];
    if (filters.status) {
      where.push({ column: 'status', op: 'eq', value: filters.status });
    }
    if (filters.priority) {
      where.push({ column: 'priority', op: 'eq', value: filters.priority });
    }
    if (filters.company) {
      where.push({ column: 'company_name', op: 'like', value: `%${filters.company}%` });
    }
    if (!filters.includeArchived) {
      where.push({ column: 'archived_at', op: 'is_null' });
    }

    return this.apps.list({
      where,
      page: filters.page,
      pageSize: filters.pageSize,
      sortBy: filters.sortBy ?? 'updated_at',
      sortDir: filters.sortDir ?? 'desc',
    });
  }

  getApplication(principal: AuthPrincipal, applicationId: string): ApplicationRecord {
    const app = this.apps.requireById(applicationId);
    this.rbac.assertResourceAccess(principal, { ownerUserId: app.userId });
    return app;
  }

  updateApplication(
    principal: AuthPrincipal,
    applicationId: string,
    patch: UpdateApplicationInput
  ): ApplicationRecord {
    const current = this.getApplication(principal, applicationId);
    this.rbac.assertPermission(principal, 'application:write');
    const now = nowIso();

    if (patch.status && patch.status !== current.status) {
      return this.transitionStage(principal, applicationId, patch.status, 'Updated status');
    }

    this.apps.updateById(applicationId, {
      ...(patch.resumeId !== undefined ? { resume_id: patch.resumeId } : {}),
      ...(patch.companyName !== undefined ? { company_name: patch.companyName } : {}),
      ...(patch.jobTitle !== undefined ? { job_title: patch.jobTitle } : {}),
      ...(patch.jobUrl !== undefined ? { job_url: patch.jobUrl } : {}),
      ...(patch.location !== undefined ? { location: patch.location } : {}),
      ...(patch.workMode !== undefined ? { work_mode: patch.workMode } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.expectedSalary !== undefined ? { expected_salary: patch.expectedSalary } : {}),
      ...(patch.offeredSalary !== undefined ? { offered_salary: patch.offeredSalary } : {}),
      ...(patch.matchScore !== undefined ? { match_score: patch.matchScore } : {}),
      ...(patch.deadlineAt !== undefined ? { deadline_at: patch.deadlineAt } : {}),
      ...(patch.followUpAt !== undefined ? { follow_up_at: patch.followUpAt } : {}),
      ...(patch.tags !== undefined ? { tags_json: JSON.stringify(patch.tags) } : {}),
      ...(patch.customFields !== undefined
        ? { custom_fields_json: JSON.stringify(patch.customFields) }
        : {}),
      updated_at: now,
    });

    return this.apps.requireById(applicationId);
  }

  transitionStage(
    principal: AuthPrincipal,
    applicationId: string,
    targetStatus: ApplicationStatus,
    note?: string,
    enforceWipLimit = true
  ): ApplicationRecord {
    const current = this.getApplication(principal, applicationId);
    this.rbac.assertPermission(principal, 'application:write');
    APPLICATION_STATE_MACHINE.assertTransition(current.status, targetStatus);

    const stages = this.ensureUserStages(principal.userId);
    const targetStage = stages.find((s) => s.key === targetStatus);
    if (enforceWipLimit && targetStage?.wipLimit) {
      const counts = this.apps.countByStage(principal.userId);
      const existingCount = counts[targetStatus] ?? 0;
      if (existingCount >= targetStage.wipLimit) {
        throw new ConflictError(
          `WIP limit (${targetStage.wipLimit}) reached for stage '${targetStage.label}'`
        );
      }
    }

    const now = nowIso();
    this.db.withTransaction(() => {
      this.apps.updateById(applicationId, {
        status: targetStatus,
        stage_key: targetStatus,
        stage_entered_at: now,
        ...(targetStatus === 'applied' && !current.appliedAt ? { applied_at: now } : {}),
        ...(targetStatus === 'archived' ? { archived_at: now } : {}),
        updated_at: now,
      });

      this.events.create({
        id: generateSortableId('evt'),
        applicationId,
        userId: principal.userId,
        eventType: 'stage_changed',
        fromStage: current.status,
        toStage: targetStatus,
        summary: note ?? `Moved application from ${current.status} to ${targetStatus}`,
        metadata: {},
        occurredAt: now,
      });
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'stage_changed',
      entityType: 'application',
      entityId: applicationId,
      before: { status: current.status },
      after: { status: targetStatus },
    });

    return this.apps.requireById(applicationId);
  }

  bulkTransition(
    principal: AuthPrincipal,
    applicationIds: readonly string[],
    targetStatus: ApplicationStatus
  ): { updated: ApplicationRecord[]; failed: Array<{ id: string; reason: string }> } {
    const updated: ApplicationRecord[] = [];
    const failed: Array<{ id: string; reason: string }> = [];

    for (const id of applicationIds) {
      try {
        updated.push(this.transitionStage(principal, id, targetStatus, 'Bulk stage transition', false));
      } catch (err) {
        failed.push({ id, reason: err instanceof Error ? err.message : 'Transition failed' });
      }
    }
    return { updated, failed };
  }

  getKanbanBoard(principal: AuthPrincipal): {
    columns: KanbanColumn[];
    totalActive: number;
  } {
    this.rbac.assertPermission(principal, 'application:read');
    const stages = this.ensureUserStages(principal.userId);
    const list = this.apps.list({
      where: [
        { column: 'user_id', op: 'eq', value: principal.userId },
        { column: 'archived_at', op: 'is_null' },
      ],
      page: 1,
      pageSize: 500,
      sortBy: 'updated_at',
      sortDir: 'desc',
    });

    const grouped = new Map<string, ApplicationRecord[]>();
    for (const app of list.items) {
      const bucket = grouped.get(app.stageKey) ?? [];
      bucket.push(app);
      grouped.set(app.stageKey, bucket);
    }

    const columns: KanbanColumn[] = stages
      .filter((s) => s.key !== 'archived')
      .map((stage) => {
        const items = grouped.get(stage.key) ?? [];
        return {
          stage,
          applications: items,
          count: items.length,
          wipExceeded: stage.wipLimit !== null && items.length > stage.wipLimit,
        };
      });

    return { columns, totalActive: list.items.length };
  }

  getSlaAlerts(principal: AuthPrincipal, referenceIso = nowIso()): SlaAlert[] {
    const stages = new Map(this.ensureUserStages(principal.userId).map((s) => [s.key, s]));
    const apps = this.apps.list({
      where: [
        { column: 'user_id', op: 'eq', value: principal.userId },
        { column: 'archived_at', op: 'is_null' },
      ],
      page: 1,
      pageSize: 500,
    });

    const alerts: SlaAlert[] = [];
    for (const app of apps.items) {
      const stage = stages.get(app.stageKey);
      if (!stage || !stage.slaDays || stage.isTerminal) continue;
      const daysInStage = diffDays(app.stageEnteredAt, referenceIso);
      if (daysInStage > stage.slaDays) {
        alerts.push({
          applicationId: app.id,
          companyName: app.companyName,
          jobTitle: app.jobTitle,
          stageKey: app.stageKey,
          daysInStage,
          slaDays: stage.slaDays,
          overdueDays: daysInStage - stage.slaDays,
        });
      }
    }

    return alerts.sort((a, b) => b.overdueDays - a.overdueDays);
  }

  deleteApplication(principal: AuthPrincipal, applicationId: string): void {
    const app = this.getApplication(principal, applicationId);
    this.rbac.assertPermission(principal, 'application:write');
    this.apps.deleteById(app.id);
    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'delete',
      entityType: 'application',
      entityId: applicationId,
    });
  }

  listEvents(principal: AuthPrincipal, applicationId: string): ApplicationEventRecord[] {
    this.getApplication(principal, applicationId);
    return this.events.listByApplication(applicationId);
  }

  addNote(
    principal: AuthPrincipal,
    applicationId: string,
    input: {
      category: ApplicationNoteRecord['category'];
      content: string;
      isPinned: boolean;
    }
  ): ApplicationNoteRecord {
    this.getApplication(principal, applicationId);
    const now = nowIso();
    const note = this.notes.create({
      id: generateSortableId('nte'),
      applicationId,
      userId: principal.userId,
      category: input.category,
      content: input.content,
      isPinned: input.isPinned,
      createdAt: now,
      updatedAt: now,
    });
    return note;
  }

  listNotes(principal: AuthPrincipal, applicationId: string): ApplicationNoteRecord[] {
    this.getApplication(principal, applicationId);
    return this.notes.listByApplication(applicationId);
  }

  deleteNote(principal: AuthPrincipal, applicationId: string, noteId: string): void {
    this.getApplication(principal, applicationId);
    const note = this.notes.requireById(noteId);
    if (note.applicationId !== applicationId) {
      throw new NotFoundError('ApplicationNote', noteId);
    }
    this.notes.deleteById(noteId);
  }

  addReferral(
    principal: AuthPrincipal,
    applicationId: string,
    input: {
      referrerName: string;
      referrerEmail?: string;
      referrerRole?: string;
      relationship?: string;
      status: ReferralRecord['status'];
      notes?: string;
    }
  ): ReferralRecord {
    this.getApplication(principal, applicationId);
    const now = nowIso();
    const record: ReferralRecord = {
      id: generateSortableId('ref'),
      applicationId,
      userId: principal.userId,
      referrerName: input.referrerName,
      referrerEmail: input.referrerEmail ?? null,
      referrerRole: input.referrerRole ?? null,
      relationship: input.relationship ?? null,
      status: input.status,
      requestedAt: input.status === 'requested' ? now : null,
      submittedAt: input.status === 'submitted' ? now : null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };
    return this.referrals.create(record);
  }

  listReferrals(principal: AuthPrincipal, applicationId: string): ReferralRecord[] {
    this.getApplication(principal, applicationId);
    return this.referrals.listByApplication(applicationId);
  }

  updateReferralStatus(
    principal: AuthPrincipal,
    applicationId: string,
    referralId: string,
    status: ReferralRecord['status']
  ): ReferralRecord {
    this.getApplication(principal, applicationId);
    const ref = this.referrals.requireById(referralId);
    if (ref.applicationId !== applicationId) {
      throw new NotFoundError('ApplicationReferral', referralId);
    }
    const now = nowIso();
    this.referrals.updateById(referralId, {
      status,
      ...(status === 'submitted' && !ref.submittedAt ? { submitted_at: now } : {}),
      updated_at: now,
    });
    return this.referrals.requireById(referralId);
  }
}
