import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  buildPortfolioAnalytics,
  canTransitionSavedJobStatus,
  enrichSavedJobRow,
  evaluateSavedJobComparison,
  safeParseTags,
} from './saved-jobs.engine.js';
import type {
  BulkTriageBody,
  CreateCollectionBody,
  CreateComparisonBody,
  CreateSavedJobBody,
  PriorityTier,
  SavedJobCollectionRow,
  SavedJobComparisonResultItem,
  SavedJobEnrichedDto,
  SavedJobEntryRow,
  SavedJobsPortfolioAnalytics,
  TriageStatus,
  UpdateCollectionBody,
  UpdateSavedJobBody,
} from './saved-jobs.types.js';

function slugifyName(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'collection';
}

export class SavedJobsService {
  constructor(private readonly db: DatabaseConnection) {}

  private logEntryActivity(
    savedJobId: string,
    userId: string,
    actionType:
      | 'saved'
      | 'moved_collection'
      | 'status_changed'
      | 'priority_updated'
      | 'checklist_toggled'
      | 'snoozed'
      | 'converted_to_application'
      | 'note_updated',
    fromValue: string | null,
    toValue: string | null,
    metadata: Record<string, unknown> = {}
  ): void {
    this.db.run(
      `INSERT INTO saved_job_activity_log (
        id, saved_job_id, user_id, action_type, from_value, to_value, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateSortableId('evt'),
        savedJobId,
        userId,
        actionType,
        fromValue,
        toValue,
        JSON.stringify(metadata),
        nowIso(),
      ]
    );
  }

  private getOwnedEntryRow(principal: AuthPrincipal, savedJobId: string): SavedJobEntryRow {
    const row = this.db.get<SavedJobEntryRow>(
      `SELECT * FROM saved_job_entries WHERE id = ? AND user_id = ?`,
      [savedJobId, principal.userId]
    );
    if (!row) throw new NotFoundError('SavedJobEntry', savedJobId);
    return row;
  }

  private getOwnedCollectionRow(principal: AuthPrincipal, collectionId: string): SavedJobCollectionRow {
    const row = this.db.get<SavedJobCollectionRow>(
      `SELECT * FROM saved_job_collections WHERE id = ? AND user_id = ?`,
      [collectionId, principal.userId]
    );
    if (!row) throw new NotFoundError('SavedJobCollection', collectionId);
    return row;
  }

  createCollection(principal: AuthPrincipal, input: CreateCollectionBody): SavedJobCollectionRow {
    const id = generateSortableId('stg');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(input.name, 64);
    const slugBase = slugifyName(cleanName);
    const existingCount = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM saved_job_collections WHERE user_id = ?`,
      [principal.userId]
    );
    const slug = `${slugBase}-${(existingCount?.cnt ?? 0) + 1}`;

    this.db.run(
      `INSERT INTO saved_job_collections (
        id, user_id, name, slug, description, color_hex, icon_key, sort_order,
        is_default, is_archived, target_weekly_applications, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
      [
        id,
        principal.userId,
        cleanName,
        slug,
        sanitizePlainTextField(input.description, 300),
        input.colorHex,
        sanitizePlainTextField(input.iconKey, 32),
        (existingCount?.cnt ?? 0) + 1,
        input.targetWeeklyApplications,
        now,
        now,
      ]
    );

    return this.getOwnedCollectionRow(principal, id);
  }

  listCollections(principal: AuthPrincipal): Array<
    SavedJobCollectionRow & { totalItems: number; readyCount: number; avgFitScore: number }
  > {
    const rows = this.db.all<SavedJobCollectionRow>(
      `SELECT * FROM saved_job_collections WHERE user_id = ? ORDER BY is_archived ASC, sort_order ASC, created_at ASC`,
      [principal.userId]
    );

    return rows.map((col) => {
      const stats = this.db.get<{ totalItems: number; readyCount: number; avgFitScore: number | null }>(
        `SELECT
           COUNT(*) AS totalItems,
           COALESCE(SUM(CASE WHEN triage_status = 'ready_to_apply' THEN 1 ELSE 0 END), 0) AS readyCount,
           ROUND(AVG(fit_score), 1) AS avgFitScore
         FROM saved_job_entries
         WHERE user_id = ? AND collection_id = ? AND triage_status != 'archived'`,
        [principal.userId, col.id]
      );
      return {
        ...col,
        totalItems: stats?.totalItems ?? 0,
        readyCount: stats?.readyCount ?? 0,
        avgFitScore: stats?.avgFitScore ?? 0,
      };
    });
  }

  updateCollection(
    principal: AuthPrincipal,
    collectionId: string,
    patch: UpdateCollectionBody
  ): SavedJobCollectionRow {
    const existing = this.getOwnedCollectionRow(principal, collectionId);
    const now = nowIso();
    this.db.run(
      `UPDATE saved_job_collections
       SET name = ?, description = ?, color_hex = ?, icon_key = ?,
           sort_order = ?, is_archived = ?, target_weekly_applications = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        patch.name !== undefined ? sanitizePlainTextField(patch.name, 64) : existing.name,
        patch.description !== undefined
          ? sanitizePlainTextField(patch.description, 300)
          : existing.description,
        patch.colorHex ?? existing.color_hex,
        patch.iconKey ?? existing.icon_key,
        patch.sortOrder ?? existing.sort_order,
        patch.isArchived !== undefined ? (patch.isArchived ? 1 : 0) : existing.is_archived,
        patch.targetWeeklyApplications ?? existing.target_weekly_applications,
        now,
        collectionId,
        principal.userId,
      ]
    );
    return this.getOwnedCollectionRow(principal, collectionId);
  }

  deleteCollection(principal: AuthPrincipal, collectionId: string): { deleted: boolean; collectionId: string } {
    const existing = this.getOwnedCollectionRow(principal, collectionId);
    if (existing.is_default === 1) {
      throw new ValidationError('Default collection cannot be deleted');
    }
    this.db.withTransaction((conn) => {
      conn.run(
        `UPDATE saved_job_entries SET collection_id = NULL, updated_at = ? WHERE collection_id = ? AND user_id = ?`,
        [nowIso(), collectionId, principal.userId]
      );
      conn.run(`DELETE FROM saved_job_collections WHERE id = ? AND user_id = ?`, [
        collectionId,
        principal.userId,
      ]);
    });
    return { deleted: true, collectionId };
  }

  saveJob(principal: AuthPrincipal, input: CreateSavedJobBody): SavedJobEnrichedDto {
    if (input.collectionId) {
      this.getOwnedCollectionRow(principal, input.collectionId);
    }
    if (
      input.salaryMin !== null &&
      input.salaryMin !== undefined &&
      input.salaryMax !== null &&
      input.salaryMax !== undefined &&
      input.salaryMin > input.salaryMax
    ) {
      throw new ValidationError('salaryMin cannot exceed salaryMax');
    }

    const id = generateSortableId('job');
    const now = nowIso();
    const cleanTags = input.tags.map((t) => sanitizePlainTextField(t, 40).toLowerCase());

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO saved_job_entries (
          id, user_id, job_id, collection_id, company_name, job_title, job_url, location,
          work_mode, salary_min, salary_max, salary_currency, triage_status, priority_tier,
          excitement_rating, fit_score, effort_estimate_mins, application_deadline, follow_up_at,
          referral_contact, tags_json, notes_markdown, checklist_json, converted_application_id,
          snoozed_until, saved_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
        [
          id,
          principal.userId,
          input.jobId ?? null,
          input.collectionId ?? null,
          sanitizePlainTextField(input.companyName, 120),
          sanitizePlainTextField(input.jobTitle, 160),
          input.jobUrl ?? null,
          sanitizePlainTextField(input.location, 120),
          input.workMode,
          input.salaryMin ?? null,
          input.salaryMax ?? null,
          input.salaryCurrency,
          input.triageStatus,
          input.priorityTier,
          input.excitementRating,
          input.fitScore,
          input.effortEstimateMins,
          input.applicationDeadline ?? null,
          input.followUpAt ?? null,
          input.referralContact ? sanitizePlainTextField(input.referralContact, 120) : null,
          JSON.stringify(cleanTags),
          sanitizePlainTextField(input.notesMarkdown, 10_000),
          JSON.stringify(input.checklist),
          now,
          now,
        ]
      );
      this.logEntryActivity(id, principal.userId, 'saved', null, input.triageStatus, {
        companyName: input.companyName,
        jobTitle: input.jobTitle,
      });
    });

    return enrichSavedJobRow(this.getOwnedEntryRow(principal, id));
  }

  listSavedJobs(
    principal: AuthPrincipal,
    query: {
      page: number;
      pageSize: number;
      collectionId?: string;
      triageStatus?: TriageStatus;
      priorityTier?: PriorityTier;
      workMode?: 'remote' | 'hybrid' | 'onsite';
      search?: string;
      sortBy: 'urgency' | 'fit_score' | 'deadline' | 'saved_at' | 'salary_max';
      includeArchived: boolean;
    }
  ): { items: SavedJobEnrichedDto[]; pagination: PaginationMeta } {
    const conditions: string[] = ['user_id = ?'];
    const params: SqlParam[] = [principal.userId];

    if (!query.includeArchived && !query.triageStatus) {
      conditions.push(`triage_status != 'archived'`);
    }
    if (query.collectionId) {
      conditions.push('collection_id = ?');
      params.push(query.collectionId);
    }
    if (query.triageStatus) {
      conditions.push('triage_status = ?');
      params.push(query.triageStatus);
    }
    if (query.priorityTier) {
      conditions.push('priority_tier = ?');
      params.push(query.priorityTier);
    }
    if (query.workMode) {
      conditions.push('work_mode = ?');
      params.push(query.workMode);
    }
    if (query.search && query.search.trim().length > 0) {
      conditions.push('(LOWER(company_name) LIKE ? OR LOWER(job_title) LIKE ? OR LOWER(tags_json) LIKE ?)');
      const term = `%${query.search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    }

    const rows = this.db.all<SavedJobEntryRow>(
      `SELECT * FROM saved_job_entries WHERE ${conditions.join(' AND ')}`,
      params
    );

    const enriched = rows.map((row) => enrichSavedJobRow(row));
    enriched.sort((a, b) => {
      if (query.sortBy === 'fit_score') return b.fitScore - a.fitScore;
      if (query.sortBy === 'salary_max') return (b.salaryMax ?? 0) - (a.salaryMax ?? 0);
      if (query.sortBy === 'saved_at') return Date.parse(b.savedAt) - Date.parse(a.savedAt);
      if (query.sortBy === 'deadline') {
        const da = a.deadlineDaysRemaining ?? 9999;
        const db = b.deadlineDaysRemaining ?? 9999;
        return da - db;
      }
      return b.urgencyScore - a.urgencyScore || b.fitScore - a.fitScore;
    });

    const pagination = buildPaginationMeta(query.page, query.pageSize, enriched.length);
    const offset = (pagination.page - 1) * pagination.pageSize;

    return {
      items: enriched.slice(offset, offset + pagination.pageSize),
      pagination,
    };
  }

  getSavedJob(principal: AuthPrincipal, savedJobId: string): SavedJobEnrichedDto {
    return enrichSavedJobRow(this.getOwnedEntryRow(principal, savedJobId));
  }

  updateSavedJob(
    principal: AuthPrincipal,
    savedJobId: string,
    patch: UpdateSavedJobBody
  ): SavedJobEnrichedDto {
    const existing = this.getOwnedEntryRow(principal, savedJobId);
    if (patch.collectionId) {
      this.getOwnedCollectionRow(principal, patch.collectionId);
    }
    if (patch.triageStatus && !canTransitionSavedJobStatus(existing.triage_status, patch.triageStatus)) {
      throw new ValidationError(
        `Invalid triage status transition from '${existing.triage_status}' to '${patch.triageStatus}'`
      );
    }

    const now = nowIso();
    const nextTags =
      patch.tags !== undefined
        ? patch.tags.map((t) => sanitizePlainTextField(t, 40).toLowerCase())
        : safeParseTags(existing.tags_json);

    this.db.withTransaction((conn) => {
      conn.run(
        `UPDATE saved_job_entries
         SET collection_id = ?, company_name = ?, job_title = ?, job_url = ?, location = ?,
             work_mode = ?, salary_min = ?, salary_max = ?, salary_currency = ?, triage_status = ?,
             priority_tier = ?, excitement_rating = ?, fit_score = ?, effort_estimate_mins = ?,
             application_deadline = ?, follow_up_at = ?, referral_contact = ?, tags_json = ?,
             notes_markdown = ?, checklist_json = ?, snoozed_until = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [
          patch.collectionId !== undefined ? patch.collectionId : existing.collection_id,
          patch.companyName !== undefined
            ? sanitizePlainTextField(patch.companyName, 120)
            : existing.company_name,
          patch.jobTitle !== undefined
            ? sanitizePlainTextField(patch.jobTitle, 160)
            : existing.job_title,
          patch.jobUrl !== undefined ? patch.jobUrl : existing.job_url,
          patch.location !== undefined
            ? sanitizePlainTextField(patch.location, 120)
            : existing.location,
          patch.workMode ?? existing.work_mode,
          patch.salaryMin !== undefined ? patch.salaryMin : existing.salary_min,
          patch.salaryMax !== undefined ? patch.salaryMax : existing.salary_max,
          patch.salaryCurrency ?? existing.salary_currency,
          patch.triageStatus ?? existing.triage_status,
          patch.priorityTier ?? existing.priority_tier,
          patch.excitementRating ?? existing.excitement_rating,
          patch.fitScore ?? existing.fit_score,
          patch.effortEstimateMins ?? existing.effort_estimate_mins,
          patch.applicationDeadline !== undefined
            ? patch.applicationDeadline
            : existing.application_deadline,
          patch.followUpAt !== undefined ? patch.followUpAt : existing.follow_up_at,
          patch.referralContact !== undefined
            ? patch.referralContact
              ? sanitizePlainTextField(patch.referralContact, 120)
              : null
            : existing.referral_contact,
          JSON.stringify(nextTags),
          patch.notesMarkdown !== undefined
            ? sanitizePlainTextField(patch.notesMarkdown, 10_000)
            : existing.notes_markdown,
          patch.checklist !== undefined ? JSON.stringify(patch.checklist) : existing.checklist_json,
          patch.snoozedUntil !== undefined ? patch.snoozedUntil : existing.snoozed_until,
          now,
          savedJobId,
          principal.userId,
        ]
      );

      if (patch.triageStatus && patch.triageStatus !== existing.triage_status) {
        this.logEntryActivity(
          savedJobId,
          principal.userId,
          'status_changed',
          existing.triage_status,
          patch.triageStatus
        );
      }
      if (patch.priorityTier && patch.priorityTier !== existing.priority_tier) {
        this.logEntryActivity(
          savedJobId,
          principal.userId,
          'priority_updated',
          existing.priority_tier,
          patch.priorityTier
        );
      }
      if (patch.collectionId !== undefined && patch.collectionId !== existing.collection_id) {
        this.logEntryActivity(
          savedJobId,
          principal.userId,
          'moved_collection',
          existing.collection_id,
          patch.collectionId ?? null
        );
      }
      if (patch.checklist !== undefined) {
        this.logEntryActivity(savedJobId, principal.userId, 'checklist_toggled', null, null, {
          totalItems: patch.checklist.length,
          completed: patch.checklist.filter((c) => c.completed).length,
        });
      }
    });

    return this.getSavedJob(principal, savedJobId);
  }

  deleteSavedJob(principal: AuthPrincipal, savedJobId: string): { deleted: boolean; savedJobId: string } {
    const res = this.db.run(
      `DELETE FROM saved_job_entries WHERE id = ? AND user_id = ?`,
      [savedJobId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('SavedJobEntry', savedJobId);
    return { deleted: true, savedJobId };
  }

  convertToApplication(
    principal: AuthPrincipal,
    savedJobId: string
  ): { savedJob: SavedJobEnrichedDto; applicationId: string } {
    const existing = this.getOwnedEntryRow(principal, savedJobId);
    if (existing.converted_application_id) {
      return {
        savedJob: enrichSavedJobRow(existing),
        applicationId: existing.converted_application_id,
      };
    }

    const appId = generateSortableId('app');
    const now = nowIso();

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO applications (
          id, user_id, job_id, company_name, job_title, job_url, location, work_mode,
          employment_type, status, stage_key, priority, source, expected_salary,
          currency, match_score, applied_at, deadline_at, follow_up_at, stage_entered_at,
          tags_json, custom_fields_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'full_time', 'applied', 'applied', ?, 'saved_jobs', ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?)`,
        [
          appId,
          principal.userId,
          existing.job_id,
          existing.company_name,
          existing.job_title,
          existing.job_url,
          existing.location,
          existing.work_mode,
          existing.priority_tier,
          existing.salary_max ?? existing.salary_min,
          existing.salary_currency,
          existing.fit_score,
          now,
          existing.application_deadline,
          existing.follow_up_at,
          now,
          existing.tags_json,
          now,
          now,
        ]
      );

      conn.run(
        `UPDATE saved_job_entries
         SET triage_status = 'applied', converted_application_id = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [appId, now, savedJobId, principal.userId]
      );

      this.logEntryActivity(
        savedJobId,
        principal.userId,
        'converted_to_application',
        existing.triage_status,
        'applied',
        { applicationId: appId }
      );
    });

    return {
      savedJob: this.getSavedJob(principal, savedJobId),
      applicationId: appId,
    };
  }

  bulkTriage(
    principal: AuthPrincipal,
    body: BulkTriageBody
  ): { updatedCount: number; skippedIds: string[] } {
    let updatedCount = 0;
    const skippedIds: string[] = [];

    this.db.withTransaction(() => {
      for (const id of body.savedJobIds) {
        const row = this.db.get<SavedJobEntryRow>(
          `SELECT * FROM saved_job_entries WHERE id = ? AND user_id = ?`,
          [id, principal.userId]
        );
        if (!row) {
          skippedIds.push(id);
          continue;
        }
        if (body.action === 'set_status' && body.triageStatus) {
          if (!canTransitionSavedJobStatus(row.triage_status, body.triageStatus)) {
            skippedIds.push(id);
            continue;
          }
          this.updateSavedJob(principal, id, { triageStatus: body.triageStatus });
          updatedCount += 1;
        } else if (body.action === 'set_priority' && body.priorityTier) {
          this.updateSavedJob(principal, id, { priorityTier: body.priorityTier });
          updatedCount += 1;
        } else if (body.action === 'move_collection') {
          this.updateSavedJob(principal, id, { collectionId: body.collectionId ?? null });
          updatedCount += 1;
        } else if (body.action === 'archive') {
          this.updateSavedJob(principal, id, { triageStatus: 'archived' });
          updatedCount += 1;
        } else if (body.action === 'add_tag' && body.tag) {
          const tags = safeParseTags(row.tags_json);
          const cleanTag = sanitizePlainTextField(body.tag, 40).toLowerCase();
          if (!tags.includes(cleanTag)) {
            this.updateSavedJob(principal, id, { tags: [...tags, cleanTag] });
          }
          updatedCount += 1;
        }
      }
    });

    return { updatedCount, skippedIds };
  }

  compareSavedJobs(
    principal: AuthPrincipal,
    body: CreateComparisonBody
  ): {
    comparisonId: string;
    title: string;
    rankings: SavedJobComparisonResultItem[];
  } {
    const entries: SavedJobEnrichedDto[] = body.savedJobIds.map((id) =>
      this.getSavedJob(principal, id)
    );
    const rankings = evaluateSavedJobComparison(entries, body.weights);
    const comparisonId = generateSortableId('evt');
    const now = nowIso();
    const winner = rankings[0]?.savedJobId ?? null;

    this.db.run(
      `INSERT INTO saved_job_comparisons (
        id, user_id, title, saved_job_ids_json, weights_json, winner_saved_job_id, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        comparisonId,
        principal.userId,
        sanitizePlainTextField(body.title, 120),
        JSON.stringify(body.savedJobIds),
        JSON.stringify(body.weights),
        winner,
        sanitizePlainTextField(body.notes, 2000),
        now,
        now,
      ]
    );

    return {
      comparisonId,
      title: body.title,
      rankings,
    };
  }

  getPortfolioAnalytics(principal: AuthPrincipal): SavedJobsPortfolioAnalytics {
    const rows = this.db.all<SavedJobEntryRow>(
      `SELECT * FROM saved_job_entries WHERE user_id = ?`,
      [principal.userId]
    );
    const collections = this.db.all<SavedJobCollectionRow>(
      `SELECT * FROM saved_job_collections WHERE user_id = ? AND is_archived = 0 ORDER BY sort_order ASC`,
      [principal.userId]
    );
    const enriched = rows.map((r) => enrichSavedJobRow(r));
    return buildPortfolioAnalytics(enriched, collections);
  }

  exportSavedJobs(
    principal: AuthPrincipal,
    format: 'json' | 'csv' | 'markdown'
  ): { mimeType: string; filename: string; content: string } {
    const rows = this.db.all<SavedJobEntryRow>(
      `SELECT * FROM saved_job_entries WHERE user_id = ? ORDER BY saved_at DESC`,
      [principal.userId]
    );
    const items = rows.map((r) => enrichSavedJobRow(r));
    const dateSlug = nowIso().slice(0, 10);

    if (format === 'json') {
      return {
        mimeType: 'application/json',
        filename: `saved-jobs-${dateSlug}.json`,
        content: JSON.stringify({ exportedAt: nowIso(), count: items.length, items }, null, 2),
      };
    }

    if (format === 'markdown') {
      const lines = [
        `# Saved Jobs Portfolio (${dateSlug})`,
        '',
        '| Company | Role | Stage | Priority | Fit | Urgency | Deadline |',
        '| --- | --- | --- | --- | --- | --- | --- |',
        ...items.map(
          (i) =>
            `| ${i.companyName} | ${i.jobTitle} | ${i.triageStatus} | ${i.priorityTier} | ${i.fitScore}% | ${i.urgencyScore} | ${i.applicationDeadline ?? '—'} |`
        ),
      ];
      return {
        mimeType: 'text/markdown',
        filename: `saved-jobs-${dateSlug}.md`,
        content: lines.join('\n'),
      };
    }

    const header = [
      'id',
      'companyName',
      'jobTitle',
      'workMode',
      'triageStatus',
      'priorityTier',
      'fitScore',
      'urgencyScore',
      'checklistPct',
      'applicationDeadline',
    ].join(',');
    const csvRows = items.map((i) =>
      [
        i.id,
        `"${i.companyName.replaceAll('"', '""')}"`,
        `"${i.jobTitle.replaceAll('"', '""')}"`,
        i.workMode,
        i.triageStatus,
        i.priorityTier,
        String(i.fitScore),
        String(i.urgencyScore),
        String(i.checklistCompletionPct),
        i.applicationDeadline ?? '',
      ].join(',')
    );
    return {
      mimeType: 'text/csv',
      filename: `saved-jobs-${dateSlug}.csv`,
      content: [header, ...csvRows].join('\n'),
    };
  }
}
