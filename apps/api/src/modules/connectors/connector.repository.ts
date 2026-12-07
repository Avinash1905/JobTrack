import { BaseRepository } from '../../db/base-repository.js';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { FeedConnectorRecord, FeedSyncRunRecord } from './connector.types.js';

type ConnectorRow = {
  id: string;
  created_by_user_id: string;
  organization_id: string | null;
  name: string;
  provider: FeedConnectorRecord['provider'];
  company_name: string;
  feed_url: string;
  enabled: number;
  sync_interval_minutes: number;
  last_synced_at: string | null;
  last_status: FeedConnectorRecord['lastStatus'];
  last_imported_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

type SyncRunRow = {
  id: string;
  connector_id: string;
  triggered_by_user_id: string | null;
  status: FeedSyncRunRecord['status'];
  fetched_count: number;
  inserted_count: number;
  updated_count: number;
  skipped_count: number;
  expired_count: number;
  error_summary: string | null;
  started_at: string;
  finished_at: string | null;
} & Record<string, SqlParam>;

export class FeedConnectorRepository extends BaseRepository<FeedConnectorRecord, ConnectorRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'job_feed_connectors',
      entityName: 'JobFeedConnector',
      columns: [
        'id',
        'created_by_user_id',
        'organization_id',
        'name',
        'provider',
        'company_name',
        'feed_url',
        'enabled',
        'sync_interval_minutes',
        'last_synced_at',
        'last_status',
        'last_imported_count',
        'last_error',
        'created_at',
        'updated_at',
      ],
      defaultSortColumn: 'updated_at',
      mapRow: (row) => ({
        id: row.id,
        createdByUserId: row.created_by_user_id,
        organizationId: row.organization_id,
        name: row.name,
        provider: row.provider,
        companyName: row.company_name,
        feedUrl: row.feed_url,
        enabled: row.enabled === 1,
        syncIntervalMinutes: row.sync_interval_minutes,
        lastSyncedAt: row.last_synced_at,
        lastStatus: row.last_status,
        lastImportedCount: row.last_imported_count,
        lastError: row.last_error,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    });
  }

  listAll(): FeedConnectorRecord[] {
    const rows = this.db.all<ConnectorRow>(
      `SELECT ${this.selectColumnsSql} FROM ${this.tableName} ORDER BY updated_at DESC;`,
    );
    return rows.map((r) => this.mapRow(r));
  }
}

export class FeedSyncRunRepository extends BaseRepository<FeedSyncRunRecord, SyncRunRow> {
  constructor(db: DatabaseConnection) {
    super(db, {
      tableName: 'job_feed_sync_runs',
      entityName: 'JobFeedSyncRun',
      columns: [
        'id',
        'connector_id',
        'triggered_by_user_id',
        'status',
        'fetched_count',
        'inserted_count',
        'updated_count',
        'skipped_count',
        'expired_count',
        'error_summary',
        'started_at',
        'finished_at',
      ],
      defaultSortColumn: 'started_at',
      mapRow: (row) => ({
        id: row.id,
        connectorId: row.connector_id,
        triggeredByUserId: row.triggered_by_user_id,
        status: row.status,
        fetchedCount: row.fetched_count,
        insertedCount: row.inserted_count,
        updatedCount: row.updated_count,
        skippedCount: row.skipped_count,
        expiredCount: row.expired_count,
        errorSummary: row.error_summary,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
      }),
    });
  }

  listByConnector(connectorId: string, limit = 20): FeedSyncRunRecord[] {
    const rows = this.db.all<SyncRunRow>(
      `SELECT ${this.selectColumnsSql}
       FROM ${this.tableName}
       WHERE connector_id = ?
       ORDER BY started_at DESC
       LIMIT ?;`,
      [connectorId, Math.max(1, limit)],
    );
    return rows.map((r) => this.mapRow(r));
  }
}
