import { addSeconds, generateSortableId, NotFoundError, nowIso } from '@jobtrack/shared';
import { generateSecureToken, hmacSha256Hex } from '@jobtrack/shared/crypto';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import { ApplicationPipelineService } from '../applications/application-pipeline.service.js';
import { CreateApplicationInputSchema } from '../applications/application.types.js';
import type { AuditLogService } from '../audit/audit.service.js';
import type { RbacService } from '../rbac/rbac.service.js';
import { parseCsv, serializeCsv } from './csv-engine.js';
import {
  ImportJobRepository,
  WebhookDeliveryRepository,
  WebhookRepository,
} from './integration.repository.js';
import type {
  ImportJobRecord,
  WebhookDeliveryRecord,
  WebhookRecord,
} from './integration.types.js';

export type WebhookTransport = (
  url: string,
  headers: Record<string, string>,
  body: string
) => Promise<{ status: number; ok: boolean; error?: string }>;

const defaultTransport: WebhookTransport = async (url, headers, body) => {
  const res = await fetch(url, { method: 'POST', headers, body });
  return { status: res.status, ok: res.ok };
};

export class IntegrationService {
  private readonly db: DatabaseConnection;
  private readonly webhooks: WebhookRepository;
  private readonly deliveries: WebhookDeliveryRepository;
  private readonly imports: ImportJobRepository;
  private readonly appService: ApplicationPipelineService;
  private readonly rbac: RbacService;
  private readonly audit: AuditLogService;
  private readonly transport: WebhookTransport;

  constructor(deps: {
    db: DatabaseConnection;
    rbac: RbacService;
    audit: AuditLogService;
    transport?: WebhookTransport;
  }) {
    this.db = deps.db;
    this.webhooks = new WebhookRepository(deps.db);
    this.deliveries = new WebhookDeliveryRepository(deps.db);
    this.imports = new ImportJobRepository(deps.db);
    this.appService = new ApplicationPipelineService({
      db: deps.db,
      rbac: deps.rbac,
      audit: deps.audit,
    });
    this.rbac = deps.rbac;
    this.audit = deps.audit;
    this.transport = deps.transport ?? defaultTransport;
  }

  registerWebhook(
    principal: AuthPrincipal,
    input: { url: string; events: string[] }
  ): WebhookRecord {
    this.rbac.assertPermission(principal, 'integrations:manage');
    const now = nowIso();
    return this.webhooks.create({
      id: generateSortableId('whk'),
      userId: principal.userId,
      url: input.url,
      secret: `whsec_${generateSecureToken(24)}`,
      events: input.events,
      isActive: true,
      failureCount: 0,
      lastDeliveredAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  listWebhooks(principal: AuthPrincipal): WebhookRecord[] {
    this.rbac.assertPermission(principal, 'integrations:manage');
    return this.webhooks.listByUser(principal.userId);
  }

  listDeliveries(principal: AuthPrincipal, webhookId: string): WebhookDeliveryRecord[] {
    const wh = this.webhooks.requireById(webhookId);
    if (wh.userId !== principal.userId) throw new NotFoundError('Webhook', webhookId);
    return this.deliveries.listByWebhook(webhookId);
  }

  async dispatchEvent(
    userId: string,
    eventType: string,
    payload: Record<string, unknown>
  ): Promise<WebhookDeliveryRecord[]> {
    const hooks = this.webhooks
      .listByUser(userId)
      .filter((h) => h.isActive && (h.events.includes('*') || h.events.includes(eventType)));

    const results: WebhookDeliveryRecord[] = [];
    for (const hook of hooks) {
      const envelope = JSON.stringify({
        event: eventType,
        timestamp: nowIso(),
        data: payload,
      });
      const signature = hmacSha256Hex(hook.secret, envelope);
      const now = nowIso();

      let status: WebhookDeliveryRecord['status'] = 'pending';
      let responseStatus: number | null = null;
      let errorMessage: string | null = null;
      let nextRetryAt: string | null = null;
      let deliveredAt: string | null = null;

      try {
        const res = await this.transport(
          hook.url,
          {
            'Content-Type': 'application/json',
            'X-JobTrack-Event': eventType,
            'X-JobTrack-Signature': `sha256=${signature}`,
          },
          envelope
        );
        responseStatus = res.status;
        if (res.ok) {
          status = 'delivered';
          deliveredAt = nowIso();
          this.webhooks.updateById(hook.id, {
            failure_count: 0,
            last_delivered_at: deliveredAt,
            updated_at: deliveredAt,
          });
        } else {
          status = 'failed';
          errorMessage = res.error ?? `HTTP ${res.status}`;
          nextRetryAt = addSeconds(now, 60);
          this.webhooks.updateById(hook.id, {
            failure_count: hook.failureCount + 1,
            updated_at: now,
          });
        }
      } catch (err) {
        status = 'failed';
        errorMessage = err instanceof Error ? err.message : 'Network error';
        nextRetryAt = addSeconds(now, 60);
        this.webhooks.updateById(hook.id, {
          failure_count: hook.failureCount + 1,
          updated_at: now,
        });
      }

      results.push(
        this.deliveries.create({
          id: generateSortableId('wdv'),
          webhookId: hook.id,
          eventType,
          payload,
          signature,
          status,
          attemptCount: 1,
          responseStatus,
          errorMessage,
          nextRetryAt,
          createdAt: now,
          deliveredAt,
        })
      );
    }
    return results;
  }

  importApplications(
    principal: AuthPrincipal,
    format: 'csv' | 'json',
    rawContent: string
  ): ImportJobRecord {
    this.rbac.assertPermission(principal, 'integrations:manage');
    const records: Array<Record<string, unknown>> =
      format === 'csv'
        ? parseCsv(rawContent)
        : (JSON.parse(rawContent) as Array<Record<string, unknown>>);

    const errors: Array<{ row: number; message: string }> = [];
    let importedRows = 0;

    records.forEach((row, idx) => {
      const normalized = {
        companyName: row.companyName ?? row.company ?? '',
        jobTitle: row.jobTitle ?? row.title ?? row.role ?? '',
        location: row.location || undefined,
        workMode: row.workMode || 'remote',
        status: row.status || 'applied',
        priority: row.priority || 'medium',
        source: row.source || 'import',
        expectedSalary: row.expectedSalary ? Number(row.expectedSalary) : undefined,
      };
      const parsed = CreateApplicationInputSchema.safeParse(normalized);
      if (!parsed.success) {
        errors.push({
          row: idx + 1,
          message: parsed.error.issues.map((i) => i.message).join('; '),
        });
        return;
      }
      this.appService.createApplication(principal, parsed.data);
      importedRows += 1;
    });

    const now = nowIso();
    const job = this.imports.create({
      id: generateSortableId('imp'),
      userId: principal.userId,
      entityType: 'applications',
      format,
      totalRows: records.length,
      importedRows,
      failedRows: errors.length,
      errors,
      status: 'completed',
      createdAt: now,
      completedAt: now,
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'import_executed',
      entityType: 'import_job',
      entityId: job.id,
      after: { totalRows: job.totalRows, importedRows: job.importedRows, failedRows: job.failedRows },
    });

    return job;
  }

  exportApplications(principal: AuthPrincipal, format: 'csv' | 'json'): {
    contentType: string;
    filename: string;
    payload: string;
  } {
    this.rbac.assertPermission(principal, 'integrations:manage');
    const list = this.appService.listApplications(principal, {
      includeArchived: true,
      page: 1,
      pageSize: 1000,
    });

    this.audit.record({
      actorUserId: principal.userId,
      actorRole: principal.role,
      action: 'export_generated',
      entityType: 'applications',
      after: { format, count: list.items.length },
    });

    if (format === 'json') {
      return {
        contentType: 'application/json; charset=utf-8',
        filename: 'jobtrack-applications.json',
        payload: JSON.stringify(list.items, null, 2),
      };
    }

    const csv = serializeCsv(
      ['id', 'companyName', 'jobTitle', 'status', 'priority', 'workMode', 'expectedSalary', 'source', 'appliedAt', 'updatedAt'],
      list.items as unknown as Record<string, unknown>[]
    );
    return {
      contentType: 'text/csv; charset=utf-8',
      filename: 'jobtrack-applications.csv',
      payload: csv,
    };
  }
}
