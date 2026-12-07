import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { DatabaseError } from '@jobtrack/shared';

export type SqlParam = SQLInputValue;

export interface RunResult {
  changes: number | bigint;
  lastInsertRowid: number | bigint;
}

export interface DatabaseOptions {
  filename: string;
  enableWal?: boolean;
  foreignKeys?: boolean;
  busyTimeoutMs?: number;
}

export class DatabaseConnection {
  private readonly db: DatabaseSync;
  private readonly filename: string;
  private transactionDepth = 0;
  private closed = false;

  constructor(options: DatabaseOptions) {
    this.filename = options.filename;
    if (options.filename !== ':memory:' && !options.filename.startsWith('file:')) {
      mkdirSync(dirname(options.filename), { recursive: true });
    }

    try {
      this.db = new DatabaseSync(options.filename);
      if (options.foreignKeys !== false) {
        this.db.exec('PRAGMA foreign_keys = ON;');
      }
      if (options.enableWal !== false && options.filename !== ':memory:') {
        this.db.exec('PRAGMA journal_mode = WAL;');
      }
      const timeout = options.busyTimeoutMs ?? 5000;
      this.db.exec(`PRAGMA busy_timeout = ${Math.max(0, Math.trunc(timeout))};`);
    } catch (err) {
      throw new DatabaseError(`Failed to open database '${options.filename}'`, err);
    }
  }

  getFilename(): string {
    return this.filename;
  }

  isClosed(): boolean {
    return this.closed;
  }

  exec(sql: string): void {
    this.ensureOpen();
    try {
      this.db.exec(sql);
    } catch (err) {
      throw new DatabaseError('Failed to execute SQL script', err);
    }
  }

  prepare(sql: string): StatementSync {
    this.ensureOpen();
    try {
      return this.db.prepare(sql);
    } catch (err) {
      throw new DatabaseError(`Failed to prepare SQL statement: ${sql}`, err);
    }
  }

  run(sql: string, params: readonly SqlParam[] = []): RunResult {
    const stmt = this.prepare(sql);
    try {
      return stmt.run(...params);
    } catch (err) {
      throw new DatabaseError(`Failed to execute statement: ${sql}`, err);
    }
  }

  get<T = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []): T | undefined {
    const stmt = this.prepare(sql);
    try {
      return stmt.get(...params) as T | undefined;
    } catch (err) {
      throw new DatabaseError(`Failed to fetch row: ${sql}`, err);
    }
  }

  all<T = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []): T[] {
    const stmt = this.prepare(sql);
    try {
      return stmt.all(...params) as T[];
    } catch (err) {
      throw new DatabaseError(`Failed to fetch rows: ${sql}`, err);
    }
  }

  withTransaction<T>(fn: (conn: DatabaseConnection) => T): T {
    this.ensureOpen();
    const savepointName = `sp_${this.transactionDepth}`;
    const isRoot = this.transactionDepth === 0;
    this.transactionDepth += 1;

    try {
      if (isRoot) {
        this.db.exec('BEGIN IMMEDIATE;');
      } else {
        this.db.exec(`SAVEPOINT ${savepointName};`);
      }

      const result = fn(this);

      if (isRoot) {
        this.db.exec('COMMIT;');
      } else {
        this.db.exec(`RELEASE SAVEPOINT ${savepointName};`);
      }
      return result;
    } catch (err) {
      try {
        if (isRoot) {
          this.db.exec('ROLLBACK;');
        } else {
          this.db.exec(`ROLLBACK TO SAVEPOINT ${savepointName};`);
          this.db.exec(`RELEASE SAVEPOINT ${savepointName};`);
        }
      } catch {
        // Ignore rollback failure so original error surfaces
      }
      throw err;
    } finally {
      this.transactionDepth -= 1;
    }
  }

  close(): void {
    if (!this.closed) {
      this.db.close();
      this.closed = true;
    }
  }

  private ensureOpen(): void {
    if (this.closed) {
      throw new DatabaseError('Database connection is already closed');
    }
  }
}

export function createDatabaseConnection(filename: string): DatabaseConnection {
  return new DatabaseConnection({ filename });
}
