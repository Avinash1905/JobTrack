import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  autoMapHeaders,
  buildErrorExportCsv,
  computeEntityFingerprint,
  ENTITY_FIELD_RULES,
  jaroWinklerSimilarity,
  normalizeAndValidateRow,
  parseCsvDocument,
} from './bulk-csv-import.engine.js';
import type {
  CreateImportProfileInput,
  CsvImportBatchRecord,
  CsvImportBatchRow,
  CsvImportProfileRow,
  CsvImportRowDb,
  CsvImportStagedRowRecord,
  ImportEntity,
  ListBatchesQuery,
  ResolveRowActionInput,
  StageCsvBatchInput,
  TransformRuleInput,
  UpdateBatchMappingInput,
} from './bulk-csv-import.types.js';

function mapBatchRow(row: CsvImportBatchRow): CsvImportBatchRecord {
  return {
    id: row.id,
    userId: row.user_id,
    profileId: row.profile_id,
    targetEntity: row.target_entity,
    fileName: row.file_name,
    delimiter: row.delimiter,
    dedupeStrategy: row.dedupe_strategy,
    status: row.status,
    totalRows: row.total_rows,
    validRows: row.valid_rows,
    warningRows: row.warning_rows,
    errorRows: row.error_rows,
    duplicateRows: row.duplicate_rows,
    committedRows: row.committed_rows,
    skippedRows: row.skipped_rows,
    detectedHeaders: JSON.parse(row.detected_headers_json || '[]') as string[],
    columnMapping: JSON.parse(row.column_mapping_json || '{}') as Record<string, string>,
    transformRules: JSON.parse(row.transform_rules_json || '[]') as TransformRuleInput[],
    committedEntityIds: JSON.parse(row.committed_entity_ids_json || '[]') as string[],
    createdAt: row.created_at,
    committedAt: row.committed_at,
    rolledBackAt: row.rolled_back_at,
    updatedAt: row.updated_at,
  };
}

function mapStagedRow(row: CsvImportRowDb): CsvImportStagedRowRecord {
  return {
    id: row.id,
    batchId: row.batch_id,
    rowNumber: row.row_number,
    rawData: JSON.parse(row.raw_data_json || '{}') as Record<string, string>,
    normalizedData: JSON.parse(row.normalized_data_json || '{}') as Record<string, unknown>,
    validationStatus: row.validation_status,
    errors: JSON.parse(row.errors_json || '[]') as CsvImportStagedRowRecord['errors'],
    warnings: JSON.parse(row.warnings_json || '[]') as CsvImportStagedRowRecord['warnings'],
    dedupeFingerprint: row.dedupe_fingerprint,
    matchedExistingId: row.matched_existing_id,
    resolutionAction: row.resolution_action,
    committedEntityId: row.committed_entity_id,
  };
}

export class BulkCsvImportService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  private requireBatchRow(principal: AuthPrincipal, batchId: string): CsvImportBatchRow {
    const row = this.db.get<CsvImportBatchRow>(
      'SELECT * FROM csv_import_batches_v2 WHERE id = ?;',
      [batchId]
    );
    if (!row || (principal.role !== 'admin' && row.user_id !== principal.userId)) {
      throw new NotFoundError('CsvImportBatch', batchId);
    }
    return row;
  }

  private loadExistingFingerprints(
    userId: string,
    targetEntity: ImportEntity
  ): Map<string, { id: string; label: string }> {
    const map = new Map<string, { id: string; label: string }>();
    if (targetEntity === 'applications') {
      const rows = this.db.all<{ id: string; company_name: string; job_title: string }>(
        'SELECT id, company_name, job_title FROM applications WHERE user_id = ?;',
        [userId]
      );
      for (const r of rows) {
        const fp = computeEntityFingerprint('applications', {
          companyName: r.company_name,
          jobTitle: r.job_title,
        });
        map.set(fp, { id: r.id, label: `${r.company_name} ${r.job_title}` });
      }
    } else if (targetEntity === 'recruiter_contacts') {
      const rows = this.db.all<{ id: string; full_name: string; company_name: string; email: string | null }>(
        'SELECT id, full_name, company_name, email FROM recruiter_contacts WHERE user_id = ?;',
        [userId]
      );
      for (const r of rows) {
        const fp = computeEntityFingerprint('recruiter_contacts', {
          email: r.email ?? '',
          fullName: r.full_name,
          companyName: r.company_name,
        });
        map.set(fp, { id: r.id, label: `${r.full_name} ${r.company_name}` });
      }
    } else if (targetEntity === 'interviews') {
      const rows = this.db.all<{ id: string; company_name: string; role_title: string; round_name: string }>(
        'SELECT id, company_name, role_title, round_name FROM interviews WHERE user_id = ?;',
        [userId]
      );
      for (const r of rows) {
        const fp = computeEntityFingerprint('interviews', {
          companyName: r.company_name,
          roleTitle: r.role_title,
          roundName: r.round_name,
        });
        map.set(fp, { id: r.id, label: `${r.company_name} ${r.role_title}` });
      }
    }
    return map;
  }

  private evaluateAndPersistRows(
    tx: DatabaseConnection,
    batchId: string,
    userId: string,
    targetEntity: ImportEntity,
    dedupeStrategy: CsvImportBatchRow['dedupe_strategy'],
    columnMapping: Record<string, string>,
    transformRules: readonly TransformRuleInput[],
    rawRows: ReadonlyArray<{ rowNumber: number; record: Record<string, string> }>
  ) {
    const now = nowIso();
    const existingMap = this.loadExistingFingerprints(userId, targetEntity);
    const intraBatchSeen = new Map<string, string>();
    const existingLabels = Array.from(existingMap.entries());

    tx.run('DELETE FROM csv_import_dedupe_matches_v2 WHERE batch_id = ?;', [batchId]);
    tx.run('DELETE FROM csv_import_rows_v2 WHERE batch_id = ?;', [batchId]);

    let validRows = 0;
    let warningRows = 0;
    let errorRows = 0;
    let duplicateRows = 0;

    for (const raw of rawRows) {
      const evalResult = normalizeAndValidateRow({
        targetEntity,
        rawRecord: raw.record,
        columnMapping,
        transformRules,
      });

      const rowId = generateSortableId('imp');
      let status: CsvImportRowDb['validation_status'] = 'valid';
      let resolution: CsvImportRowDb['resolution_action'] = 'insert';
      let matchedExistingId: string | null = null;
      let matchType: 'exact_fingerprint' | 'fuzzy_company_title' | 'intra_batch' | null = null;
      let similarity = 0;

      if (evalResult.errors.length > 0) {
        status = 'error';
        resolution = 'rejected';
        errorRows += 1;
      } else {
        const exactExisting = existingMap.get(evalResult.fingerprint);
        if (exactExisting) {
          matchedExistingId = exactExisting.id;
          matchType = 'exact_fingerprint';
          similarity = 1.0;
        } else if (intraBatchSeen.has(evalResult.fingerprint)) {
          matchedExistingId = intraBatchSeen.get(evalResult.fingerprint) ?? null;
          matchType = 'intra_batch';
          similarity = 1.0;
        } else if (targetEntity === 'applications' && existingLabels.length > 0) {
          const candidateLabel = `${String(evalResult.normalizedData.companyName ?? '')} ${String(evalResult.normalizedData.jobTitle ?? '')}`;
          for (const [, existingEntry] of existingLabels) {
            const sim = jaroWinklerSimilarity(candidateLabel, existingEntry.label);
            if (sim >= 0.91 && sim > similarity) {
              similarity = sim;
              matchedExistingId = existingEntry.id;
              matchType = 'fuzzy_company_title';
            }
          }
        }

        if (matchedExistingId && matchType) {
          status = 'duplicate';
          duplicateRows += 1;
          resolution =
            dedupeStrategy === 'overwrite'
              ? 'overwrite'
              : dedupeStrategy === 'merge_non_empty'
                ? 'merge'
                : dedupeStrategy === 'create_new'
                  ? 'insert'
                  : 'skip';

          tx.run(
            `INSERT INTO csv_import_dedupe_matches_v2 (
              id, batch_id, row_id, existing_entity_id, match_type, similarity_score,
              matched_fields_json, resolved_action, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              generateSortableId('evt'),
              batchId,
              rowId,
              matchedExistingId,
              matchType,
              similarity,
              JSON.stringify(Object.keys(evalResult.normalizedData)),
              dedupeStrategy,
              now,
            ]
          );
        } else if (evalResult.warnings.length > 0) {
          status = 'warning';
          warningRows += 1;
          validRows += 1;
        } else {
          status = 'valid';
          validRows += 1;
        }
        intraBatchSeen.set(evalResult.fingerprint, rowId);
      }

      tx.run(
        `INSERT INTO csv_import_rows_v2 (
          id, batch_id, row_number, raw_data_json, normalized_data_json,
          validation_status, errors_json, warnings_json, dedupe_fingerprint,
          matched_existing_id, resolution_action, committed_entity_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?);`,
        [
          rowId,
          batchId,
          raw.rowNumber,
          JSON.stringify(raw.record),
          JSON.stringify(evalResult.normalizedData),
          status,
          JSON.stringify(evalResult.errors),
          JSON.stringify(evalResult.warnings),
          evalResult.fingerprint,
          matchedExistingId,
          resolution,
          now,
        ]
      );
    }

    tx.run(
      `UPDATE csv_import_batches_v2 SET
        total_rows = ?, valid_rows = ?, warning_rows = ?, error_rows = ?,
        duplicate_rows = ?, status = 'validated', updated_at = ?
      WHERE id = ?;`,
      [rawRows.length, validRows, warningRows, errorRows, duplicateRows, now, batchId]
    );
  }

  stageCsvBatch(principal: AuthPrincipal, input: StageCsvBatchInput) {
    const parsed = parseCsvDocument(input.rawCsv, input.delimiter);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      throw new ValidationError('CSV must contain a header row and at least one data row');
    }
    if (parsed.rows.length > 5000) {
      throw new ValidationError('Maximum 5,000 rows per import batch');
    }

    let mapping = input.columnMapping;
    let transformRules = input.transformRules;
    let mappingSuggestions: Array<{ sourceHeader: string; targetField: string; confidence: number; reason: string }> = [];

    if (!mapping && input.profileId) {
      const profile = this.db.get<CsvImportProfileRow>(
        'SELECT * FROM csv_import_profiles_v2 WHERE id = ? AND user_id = ?;',
        [input.profileId, principal.userId]
      );
      if (profile) {
        mapping = JSON.parse(profile.column_mapping_json) as Record<string, string>;
        transformRules = JSON.parse(profile.transform_rules_json) as TransformRuleInput[];
      }
    }

    if (!mapping) {
      const auto = autoMapHeaders(parsed.headers, input.targetEntity);
      mapping = auto.mapping;
      mappingSuggestions = auto.suggestions;
    } else {
      mappingSuggestions = autoMapHeaders(parsed.headers, input.targetEntity).suggestions;
    }

    const batchId = generateSortableId('imp');
    const now = nowIso();

    this.db.withTransaction((tx) => {
      tx.run(
        `INSERT INTO csv_import_batches_v2 (
          id, user_id, profile_id, target_entity, file_name, delimiter,
          dedupe_strategy, status, total_rows, valid_rows, warning_rows,
          error_rows, duplicate_rows, committed_rows, skipped_rows,
          detected_headers_json, column_mapping_json, transform_rules_json,
          committed_entity_ids_json, created_at, committed_at, rolled_back_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'staged', 0, 0, 0, 0, 0, 0, 0, ?, ?, ?, '[]', ?, NULL, NULL, ?);`,
        [
          batchId,
          principal.userId,
          input.profileId ?? null,
          input.targetEntity,
          sanitizePlainTextField(input.fileName, 200),
          parsed.delimiter,
          input.dedupeStrategy,
          JSON.stringify(parsed.headers),
          JSON.stringify(mapping),
          JSON.stringify(transformRules),
          now,
          now,
        ]
      );

      this.evaluateAndPersistRows(
        tx,
        batchId,
        principal.userId,
        input.targetEntity,
        input.dedupeStrategy,
        mapping,
        transformRules,
        parsed.rows
      );

      tx.run(
        `INSERT INTO csv_import_audit_events_v2 (id, batch_id, user_id, event_type, summary, metadata_json, created_at)
         VALUES (?, ?, ?, 'staged', ?, ?, ?);`,
        [
          generateSortableId('evt'),
          batchId,
          principal.userId,
          `Staged ${parsed.rows.length} rows for ${input.targetEntity}`,
          JSON.stringify({ raggedRowNumbers: parsed.raggedRowNumbers }),
          now,
        ]
      );
    });

    const detail = this.getBatchDetail(principal, batchId);
    return {
      ...detail,
      mappingSuggestions,
      raggedRowNumbers: parsed.raggedRowNumbers,
      targetSchema: ENTITY_FIELD_RULES[input.targetEntity],
    };
  }

  updateBatchMapping(principal: AuthPrincipal, batchId: string, input: UpdateBatchMappingInput) {
    const batch = this.requireBatchRow(principal, batchId);
    if (batch.status === 'committed') {
      throw new ValidationError('Cannot remap a batch that has already been committed');
    }

    const rowDbs = this.db.all<CsvImportRowDb>(
      'SELECT * FROM csv_import_rows_v2 WHERE batch_id = ? ORDER BY row_number ASC;',
      [batchId]
    );
    const rawRows = rowDbs.map((r) => ({
      rowNumber: r.row_number,
      record: JSON.parse(r.raw_data_json) as Record<string, string>,
    }));
    const strategy = input.dedupeStrategy ?? batch.dedupe_strategy;
    const now = nowIso();

    this.db.withTransaction((tx) => {
      tx.run(
        `UPDATE csv_import_batches_v2 SET column_mapping_json = ?, transform_rules_json = ?, dedupe_strategy = ?, updated_at = ? WHERE id = ?;`,
        [
          JSON.stringify(input.columnMapping),
          JSON.stringify(input.transformRules),
          strategy,
          now,
          batchId,
        ]
      );

      this.evaluateAndPersistRows(
        tx,
        batchId,
        principal.userId,
        batch.target_entity,
        strategy,
        input.columnMapping,
        input.transformRules,
        rawRows
      );

      tx.run(
        `INSERT INTO csv_import_audit_events_v2 (id, batch_id, user_id, event_type, summary, metadata_json, created_at)
         VALUES (?, ?, ?, 'mapped', 'Re-evaluated column mapping and transform rules', '{}', ?);`,
        [generateSortableId('evt'), batchId, principal.userId, now]
      );
    });

    return this.getBatchDetail(principal, batchId);
  }

  resolveRowActions(principal: AuthPrincipal, batchId: string, input: ResolveRowActionInput) {
    this.requireBatchRow(principal, batchId);
    const now = nowIso();
    this.db.withTransaction((tx) => {
      for (const item of input.resolutions) {
        tx.run(
          'UPDATE csv_import_rows_v2 SET resolution_action = ? WHERE id = ? AND batch_id = ?;',
          [item.action, item.rowId, batchId]
        );
      }
      tx.run(
        `INSERT INTO csv_import_audit_events_v2 (id, batch_id, user_id, event_type, summary, metadata_json, created_at)
         VALUES (?, ?, ?, 'dedupe_resolved', ?, '{}', ?);`,
        [
          generateSortableId('evt'),
          batchId,
          principal.userId,
          `Updated resolution actions for ${input.resolutions.length} rows`,
          now,
        ]
      );
    });
    return this.getBatchDetail(principal, batchId);
  }

  commitBatch(principal: AuthPrincipal, batchId: string) {
    const batch = this.requireBatchRow(principal, batchId);
    if (batch.status === 'committed') {
      throw new ValidationError('Import batch has already been committed');
    }

    const rows = this.db.all<CsvImportRowDb>(
      'SELECT * FROM csv_import_rows_v2 WHERE batch_id = ? ORDER BY row_number ASC;',
      [batchId]
    );
    const now = nowIso();
    const committedIds: string[] = [];
    let committedCount = 0;
    let skippedCount = 0;

    this.db.withTransaction((tx) => {
      for (const row of rows) {
        if (row.validation_status === 'error' || row.resolution_action === 'skip' || row.resolution_action === 'rejected') {
          skippedCount += 1;
          continue;
        }

        const data = JSON.parse(row.normalized_data_json || '{}') as Record<string, unknown>;
        let entityId: string | null = null;

        if (batch.target_entity === 'applications') {
          const companyName = sanitizePlainTextField(String(data.companyName ?? 'Unknown'), 160);
          const jobTitle = sanitizePlainTextField(String(data.jobTitle ?? 'Role'), 160);
          const status = String(data.status ?? 'applied');
          const location = data.location ? sanitizePlainTextField(String(data.location), 160) : null;
          const workMode = String(data.workMode ?? 'remote');
          const priority = String(data.priority ?? 'medium');
          const expectedSalary = typeof data.expectedSalary === 'number' ? data.expectedSalary : null;
          const jobUrl = data.jobUrl ? sanitizePlainTextField(String(data.jobUrl), 500) : null;
          const source = sanitizePlainTextField(String(data.source ?? 'csv_import'), 80);
          const tags = Array.isArray(data.tags) ? data.tags : [];

          if ((row.resolution_action === 'overwrite' || row.resolution_action === 'merge') && row.matched_existing_id) {
            entityId = row.matched_existing_id;
            tx.run(
              `UPDATE applications SET
                status = COALESCE(?, status),
                location = COALESCE(?, location),
                expected_salary = COALESCE(?, expected_salary),
                job_url = COALESCE(?, job_url),
                updated_at = ?
              WHERE id = ? AND user_id = ?;`,
              [status, location, expectedSalary, jobUrl, now, entityId, principal.userId]
            );
          } else {
            entityId = generateSortableId('app');
            tx.run(
              `INSERT INTO applications (
                id, user_id, job_id, resume_id, company_name, job_title, job_url,
                location, work_mode, employment_type, status, stage_key, priority,
                source, expected_salary, offered_salary, currency, match_score,
                applied_at, deadline_at, follow_up_at, stage_entered_at, archived_at,
                tags_json, custom_fields_json, created_at, updated_at
              ) VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, ?, 'full_time', ?, ?, ?, ?, ?, NULL, 'USD', NULL, ?, NULL, NULL, ?, NULL, ?, '{}', ?, ?);`,
              [
                entityId,
                principal.userId,
                companyName,
                jobTitle,
                jobUrl,
                location,
                workMode,
                status,
                status,
                priority,
                source,
                expectedSalary,
                typeof data.appliedAt === 'string' ? data.appliedAt : now,
                now,
                JSON.stringify(tags),
                now,
                now,
              ]
            );
          }
        } else if (batch.target_entity === 'recruiter_contacts') {
          entityId = generateSortableId('rec');
          tx.run(
            `INSERT INTO recruiter_contacts (
              id, user_id, company_id, company_name, full_name, email, phone,
              linkedin_url, title, relationship_strength, next_follow_up_at, notes, created_at, updated_at
            ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?);`,
            [
              entityId,
              principal.userId,
              sanitizePlainTextField(String(data.companyName ?? 'Company'), 160),
              sanitizePlainTextField(String(data.fullName ?? 'Contact'), 160),
              data.email ? String(data.email) : null,
              data.phone ? String(data.phone) : null,
              data.linkedinUrl ? String(data.linkedinUrl) : null,
              data.title ? String(data.title) : null,
              String(data.relationshipStrength ?? 'warm'),
              sanitizePlainTextField(String(data.notes ?? ''), 2000),
              now,
              now,
            ]
          );
        } else if (batch.target_entity === 'interviews') {
          entityId = generateSortableId('int');
          const startIso = typeof data.scheduledStart === 'string' ? data.scheduledStart : now;
          const endIso = new Date(new Date(startIso).getTime() + 3600000).toISOString();
          tx.run(
            `INSERT INTO interviews (
              id, user_id, application_id, company_name, role_title, round_name,
              interview_type, status, outcome, scheduled_start, scheduled_end,
              timezone, location_or_link, interviewer_names_json, prep_checklist_json,
              debrief_notes, confidence_rating, created_at, updated_at
            ) VALUES (?, ?, NULL, ?, ?, ?, ?, 'scheduled', 'pending', ?, ?, 'UTC', ?, '[]', '[]', NULL, NULL, ?, ?);`,
            [
              entityId,
              principal.userId,
              sanitizePlainTextField(String(data.companyName ?? 'Company'), 160),
              sanitizePlainTextField(String(data.roleTitle ?? 'Engineer'), 160),
              sanitizePlainTextField(String(data.roundName ?? 'Screen'), 120),
              String(data.interviewType ?? 'technical_phone'),
              startIso,
              endIso,
              data.locationOrLink ? String(data.locationOrLink) : null,
              now,
              now,
            ]
          );
        } else {
          entityId = generateSortableId('job');
        }

        if (entityId) {
          committedIds.push(entityId);
          committedCount += 1;
          tx.run('UPDATE csv_import_rows_v2 SET committed_entity_id = ? WHERE id = ?;', [
            entityId,
            row.id,
          ]);
        }
      }

      const finalStatus =
        batch.error_rows > 0 && committedCount > 0 ? 'partially_committed' : 'committed';

      tx.run(
        `UPDATE csv_import_batches_v2 SET
          status = ?, committed_rows = ?, skipped_rows = ?,
          committed_entity_ids_json = ?, committed_at = ?, updated_at = ?
        WHERE id = ?;`,
        [
          finalStatus,
          committedCount,
          skippedCount,
          JSON.stringify(committedIds),
          now,
          now,
          batchId,
        ]
      );

      tx.run(
        `INSERT INTO csv_import_audit_events_v2 (id, batch_id, user_id, event_type, summary, metadata_json, created_at)
         VALUES (?, ?, ?, 'committed', ?, ?, ?);`,
        [
          generateSortableId('evt'),
          batchId,
          principal.userId,
          `Committed ${committedCount} records (${skippedCount} skipped)`,
          JSON.stringify({ committedCount, skippedCount }),
          now,
        ]
      );
    });

    return this.getBatchDetail(principal, batchId);
  }

  rollbackBatch(principal: AuthPrincipal, batchId: string) {
    const batch = this.requireBatchRow(principal, batchId);
    if (batch.status !== 'committed' && batch.status !== 'partially_committed') {
      throw new ValidationError('Only committed batches can be rolled back');
    }

    const ids = JSON.parse(batch.committed_entity_ids_json || '[]') as string[];
    const now = nowIso();

    this.db.withTransaction((tx) => {
      if (ids.length > 0) {
        const placeholders = ids.map(() => '?').join(', ');
        if (batch.target_entity === 'applications') {
          tx.run(
            `DELETE FROM applications WHERE user_id = ? AND id IN (${placeholders});`,
            [principal.userId, ...ids]
          );
        } else if (batch.target_entity === 'recruiter_contacts') {
          tx.run(
            `DELETE FROM recruiter_contacts WHERE user_id = ? AND id IN (${placeholders});`,
            [principal.userId, ...ids]
          );
        } else if (batch.target_entity === 'interviews') {
          tx.run(
            `DELETE FROM interviews WHERE user_id = ? AND id IN (${placeholders});`,
            [principal.userId, ...ids]
          );
        }
      }

      tx.run(
        `UPDATE csv_import_batches_v2 SET status = 'rolled_back', rolled_back_at = ?, updated_at = ? WHERE id = ?;`,
        [now, now, batchId]
      );

      tx.run(
        `INSERT INTO csv_import_audit_events_v2 (id, batch_id, user_id, event_type, summary, metadata_json, created_at)
         VALUES (?, ?, ?, 'rolled_back', ?, '{}', ?);`,
        [
          generateSortableId('evt'),
          batchId,
          principal.userId,
          `Rolled back ${ids.length} committed records`,
          now,
        ]
      );
    });

    return this.getBatchDetail(principal, batchId);
  }

  getBatchDetail(principal: AuthPrincipal, batchId: string) {
    const batch = this.requireBatchRow(principal, batchId);
    const rows = this.db.all<CsvImportRowDb>(
      'SELECT * FROM csv_import_rows_v2 WHERE batch_id = ? ORDER BY row_number ASC LIMIT 500;',
      [batchId]
    );
    const events = this.db.all<{ id: string; event_type: string; summary: string; created_at: string }>(
      'SELECT id, event_type, summary, created_at FROM csv_import_audit_events_v2 WHERE batch_id = ? ORDER BY created_at ASC;',
      [batchId]
    );

    return {
      batch: mapBatchRow(batch),
      rows: rows.map(mapStagedRow),
      auditEvents: events,
    };
  }

  listBatches(principal: AuthPrincipal, query: ListBatchesQuery) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];
    if (principal.role !== 'admin') {
      clauses.push('user_id = ?');
      params.push(principal.userId);
    }
    if (query.targetEntity) {
      clauses.push('target_entity = ?');
      params.push(query.targetEntity);
    }
    if (query.status) {
      clauses.push('status = ?');
      params.push(query.status);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM csv_import_batches_v2 ${whereSql};`,
      params
    );
    const pagination = buildPaginationMeta(query.page, query.pageSize, Number(countRow?.cnt ?? 0));
    const offset = (pagination.page - 1) * pagination.pageSize;

    const rows = this.db.all<CsvImportBatchRow>(
      `SELECT * FROM csv_import_batches_v2 ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );
    return {
      items: rows.map(mapBatchRow),
      pagination,
    };
  }

  saveImportProfile(principal: AuthPrincipal, input: CreateImportProfileInput) {
    const now = nowIso();
    const id = generateSortableId('imp');
    this.db.run(
      `INSERT INTO csv_import_profiles_v2 (
        id, user_id, name, target_entity, delimiter, column_mapping_json,
        transform_rules_json, dedupe_strategy, usage_count, last_used_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)
      ON CONFLICT(user_id, name, target_entity) DO UPDATE SET
        delimiter = excluded.delimiter,
        column_mapping_json = excluded.column_mapping_json,
        transform_rules_json = excluded.transform_rules_json,
        dedupe_strategy = excluded.dedupe_strategy,
        updated_at = excluded.updated_at;`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.name, 120),
        input.targetEntity,
        input.delimiter,
        JSON.stringify(input.columnMapping),
        JSON.stringify(input.transformRules),
        input.dedupeStrategy,
        now,
        now,
      ]
    );
    return this.listImportProfiles(principal);
  }

  listImportProfiles(principal: AuthPrincipal) {
    const rows = this.db.all<CsvImportProfileRow>(
      'SELECT * FROM csv_import_profiles_v2 WHERE user_id = ? ORDER BY updated_at DESC;',
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      targetEntity: r.target_entity,
      delimiter: r.delimiter,
      columnMapping: JSON.parse(r.column_mapping_json || '{}') as Record<string, string>,
      transformRules: JSON.parse(r.transform_rules_json || '[]') as TransformRuleInput[],
      dedupeStrategy: r.dedupe_strategy,
      usageCount: r.usage_count,
      updatedAt: r.updated_at,
    }));
  }

  exportBatchErrorsCsv(principal: AuthPrincipal, batchId: string): string {
    this.requireBatchRow(principal, batchId);
    const badRows = this.db.all<CsvImportRowDb>(
      `SELECT * FROM csv_import_rows_v2 WHERE batch_id = ? AND validation_status IN ('error', 'duplicate') ORDER BY row_number ASC;`,
      [batchId]
    );
    return buildErrorExportCsv(badRows.map(mapStagedRow));
  }
}
