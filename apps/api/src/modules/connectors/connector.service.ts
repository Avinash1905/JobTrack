import {
  AuthorizationError,
  generateSortableId,
} from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { assertSafeExternalUrl } from '../../security/ssrf-guard.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import type { AuditLogService } from '../audit/audit.service.js';
import {
  FeedConnectorRepository,
  FeedSyncRunRepository,
} from './connector.repository.js';
import type {
  AtsProvider,
  FeedConnectorRecord,
  FeedSyncRunRecord,
} from './connector.types.js';
import { normalizeFeedByProvider } from './provider-normalizers.js';

export class FeedConnectorService {
  private readonly db: DatabaseConnection;
  private readonly connectors: FeedConnectorRepository;
  private readonly runs: FeedSyncRunRepository;
  private readonly audit: AuditLogService;

  constructor(deps: { db: DatabaseConnection; audit: AuditLogService }) {
    this.db = deps.db;
    this.connectors = new FeedConnectorRepository(deps.db);
    this.runs = new FeedSyncRunRepository(deps.db);
    this.audit = deps.audit;
  }

  private assertManagerRole(principal: AuthPrincipal): void {
    const allowed = ['admin', 'recruiter', 'placement_officer'];
    if (!allowed.includes(principal.role)) {
      throw new AuthorizationError('Only recruiters, placement officers, or admins can manage job feed connectors');
    }
  }

  listConnectors(principal: AuthPrincipal): FeedConnectorRecord[] {
    this.assertManagerRole(principal);
    return this.connectors.listAll();
  }

  createConnector(
    principal: AuthPrincipal,
    input: {
      name: string;
      provider: AtsProvider;
      companyName: string;
      feedUrl: string;
      syncIntervalMinutes?: number;
      enabled?: boolean;
    },
  ): FeedConnectorRecord {
    this.assertManagerRole(principal);
    const safeUrl = assertSafeExternalUrl(input.feedUrl, { allowHttp: false });

    const now = new Date().toISOString();
    const id = generateSortableId('evt');

    this.connectors.insertRow({
      id,
      created_by_user_id: principal.userId,
      organization_id: principal.organizationId ?? null,
      name: sanitizePlainTextField(input.name, 120),
      provider: input.provider,
      company_name: sanitizePlainTextField(input.companyName, 140),
      feed_url: safeUrl,
      enabled: input.enabled === false ? 0 : 1,
      sync_interval_minutes: input.syncIntervalMinutes ?? 360,
      last_synced_at: null,
      last_status: null,
      last_imported_count: 0,
      last_error: null,
      created_at: now,
      updated_at: now,
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'create',
      entityType: 'job_feed_connector',
      entityId: id,
      metadata: { provider: input.provider, companyName: input.companyName },
    });

    return this.connectors.requireById(id);
  }

  ingestPayload(
    principal: AuthPrincipal,
    connectorId: string,
    payload: unknown,
    expireMissing = false,
  ): FeedSyncRunRecord {
    this.assertManagerRole(principal);
    const connector = this.connectors.requireById(connectorId);
    const startedAt = new Date().toISOString();
    const runId = generateSortableId('int');

    const normalized = normalizeFeedByProvider(connector.provider, connector.companyName, payload);

    let insertedCount = 0;
    let updatedCount = 0;
    let expiredCount = 0;
    const seenFingerprints: string[] = [];

    this.db.withTransaction(() => {
      for (const job of normalized) {
        seenFingerprints.push(job.fingerprint);
        const existing = this.db.get<{ id: string }>(
          'SELECT id FROM jobs WHERE fingerprint = ? LIMIT 1;',
          [job.fingerprint],
        );

        const now = new Date().toISOString();
        if (existing) {
          this.db.run(
            `UPDATE jobs
             SET title = ?, department = ?, location = ?, work_mode = ?, employment_type = ?,
                 experience_level = ?, salary_min = ?, salary_max = ?, salary_currency = ?,
                 description = ?, skills_json = ?, apply_url = ?, status = 'open', updated_at = ?
             WHERE id = ?;`,
            [
              job.title,
              job.department,
              job.location,
              job.workMode,
              job.employmentType,
              job.experienceLevel,
              job.salaryMin,
              job.salaryMax,
              job.salaryCurrency,
              job.description,
              JSON.stringify(job.skills),
              job.applyUrl,
              now,
              existing.id,
            ],
          );
          updatedCount += 1;
        } else {
          const jobId = generateSortableId('job');
          this.db.run(
            `INSERT INTO jobs (
               id, external_id, fingerprint, posted_by_user_id, organization_id,
               company_name, title, slug, department, location, work_mode,
               employment_type, experience_level, salary_min, salary_max,
               salary_currency, salary_period, normalized_annual_min, normalized_annual_max,
               description, requirements_json, skills_json, benefits_json,
               apply_url, source, status, published_at, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'annual', ?, ?, ?, '[]', ?, '[]', ?, ?, 'open', ?, ?, ?);`,
            [
              jobId,
              job.externalId,
              job.fingerprint,
              principal.userId,
              connector.organizationId,
              job.companyName,
              job.title,
              job.slug,
              job.department,
              job.location,
              job.workMode,
              job.employmentType,
              job.experienceLevel,
              job.salaryMin,
              job.salaryMax,
              job.salaryCurrency,
              job.salaryMin,
              job.salaryMax,
              job.description,
              JSON.stringify(job.skills),
              job.applyUrl,
              `connector:${connector.provider}`,
              job.publishedAt,
              now,
              now,
            ],
          );
          insertedCount += 1;
        }
      }

      if (expireMissing) {
        const sourceTag = `connector:${connector.provider}`;
        if (seenFingerprints.length === 0) {
          const res = this.db.run(
            `UPDATE jobs SET status = 'expired', updated_at = ?
             WHERE company_name = ? AND source = ? AND status = 'open';`,
            [startedAt, connector.companyName, sourceTag],
          );
          expiredCount = Number(res.changes);
        } else {
          const placeholders = seenFingerprints.map(() => '?').join(', ');
          const res = this.db.run(
            `UPDATE jobs SET status = 'expired', updated_at = ?
             WHERE company_name = ? AND source = ? AND status = 'open'
               AND fingerprint NOT IN (${placeholders});`,
            [startedAt, connector.companyName, sourceTag, ...seenFingerprints],
          );
          expiredCount = Number(res.changes);
        }
      }
    });

    const finishedAt = new Date().toISOString();
    this.runs.insertRow({
      id: runId,
      connector_id: connectorId,
      triggered_by_user_id: principal.userId,
      status: 'success',
      fetched_count: normalized.length,
      inserted_count: insertedCount,
      updated_count: updatedCount,
      skipped_count: 0,
      expired_count: expiredCount,
      error_summary: null,
      started_at: startedAt,
      finished_at: finishedAt,
    });

    this.connectors.updateById(connectorId, {
      last_synced_at: finishedAt,
      last_status: 'success',
      last_imported_count: insertedCount + updatedCount,
      last_error: null,
      updated_at: finishedAt,
    });

    return this.runs.requireById(runId);
  }

  listRuns(principal: AuthPrincipal, connectorId: string): FeedSyncRunRecord[] {
    this.assertManagerRole(principal);
    this.connectors.requireById(connectorId);
    return this.runs.listByConnector(connectorId);
  }
}
