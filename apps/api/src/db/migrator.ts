import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConflictError } from '@jobtrack/shared';
import { sha256Hex } from '@jobtrack/shared/crypto';
import type { DatabaseConnection } from './connection.js';

export interface MigrationDefinition {
  version: string;
  name: string;
  sql: string;
  checksum: string;
}

export interface AppliedMigrationRecord {
  version: string;
  name: string;
  checksum: string;
  applied_at: string;
}

export interface MigrationReport {
  applied: string[];
  skipped: string[];
  totalApplied: number;
}

export function loadMigrationsFromDir(dirPath: string): MigrationDefinition[] {
  const entries = readdirSync(dirPath)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  return entries.map((file) => {
    const match = /^(\d+)_(.+)\.sql$/.exec(file);
    const version = match ? match[1]! : file.replace(/\.sql$/, '');
    const name = match ? match[2]! : file;
    const sql = readFileSync(join(dirPath, file), 'utf8');
    return {
      version,
      name,
      sql,
      checksum: sha256Hex(sql),
    };
  });
}

export function createInlineMigration(version: string, name: string, sql: string): MigrationDefinition {
  return {
    version,
    name,
    sql,
    checksum: sha256Hex(sql),
  };
}

export class MigrationRunner {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  ensureMigrationTable(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS _migrations (
        version TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        checksum TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
  }

  getAppliedMigrations(): AppliedMigrationRecord[] {
    this.ensureMigrationTable();
    return this.db.all<AppliedMigrationRecord>(
      'SELECT version, name, checksum, applied_at FROM _migrations ORDER BY version ASC;'
    );
  }

  migrateUp(migrations: readonly MigrationDefinition[]): MigrationReport {
    this.ensureMigrationTable();
    const sorted = [...migrations].sort((a, b) => a.version.localeCompare(b.version));
    const existing = new Map(
      this.getAppliedMigrations().map((row) => [row.version, row])
    );

    const applied: string[] = [];
    const skipped: string[] = [];

    for (const migration of sorted) {
      const prior = existing.get(migration.version);
      if (prior) {
        if (prior.checksum !== migration.checksum) {
          throw new ConflictError(
            `Migration checksum mismatch for version ${migration.version} (${migration.name})`
          );
        }
        skipped.push(migration.version);
        continue;
      }

      this.db.withTransaction((tx) => {
        tx.exec(migration.sql);
        tx.run(
          'INSERT INTO _migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?);',
          [migration.version, migration.name, migration.checksum, new Date().toISOString()]
        );
      });
      applied.push(migration.version);
    }

    return {
      applied,
      skipped,
      totalApplied: existing.size + applied.length,
    };
  }
}
