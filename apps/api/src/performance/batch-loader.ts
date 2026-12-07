import type { DatabaseConnection, SqlParam } from '../db/connection.js';
import { assertSafeIdentifier } from '../db/sql-builder.js';

export type BatchLoadFn<K, V> = (keys: readonly K[]) => Promise<Array<V | null>>;

export class RequestBatchLoader<K extends string | number, V> {
  private readonly batchFn: BatchLoadFn<K, V>;
  private readonly maxBatchSize: number;
  private readonly cache = new Map<K, Promise<V | null>>();
  private queue: Array<{
    key: K;
    resolve: (val: V | null) => void;
    reject: (err: unknown) => void;
  }> = [];
  private scheduled = false;
  public batchDispatchCount = 0;

  constructor(batchFn: BatchLoadFn<K, V>, maxBatchSize = 250) {
    this.batchFn = batchFn;
    this.maxBatchSize = Math.max(1, maxBatchSize);
  }

  load(key: K): Promise<V | null> {
    const existing = this.cache.get(key);
    if (existing) {
      return existing;
    }

    const promise = new Promise<V | null>((resolve, reject) => {
      this.queue.push({ key, resolve, reject });
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => {
          void this.flush();
        });
      }
    });

    this.cache.set(key, promise);
    return promise;
  }

  loadMany(keys: readonly K[]): Promise<Array<V | null>> {
    return Promise.all(keys.map((k) => this.load(k)));
  }

  prime(key: K, value: V | null): void {
    this.cache.set(key, Promise.resolve(value));
  }

  clearAll(): void {
    this.cache.clear();
  }

  private async flush(): Promise<void> {
    const pending = this.queue;
    this.queue = [];
    this.scheduled = false;

    for (let i = 0; i < pending.length; i += this.maxBatchSize) {
      const chunk = pending.slice(i, i + this.maxBatchSize);
      const keys = chunk.map((entry) => entry.key);
      this.batchDispatchCount += 1;

      try {
        const results = await this.batchFn(keys);
        for (let idx = 0; idx < chunk.length; idx++) {
          chunk[idx]!.resolve(results[idx] ?? null);
        }
      } catch (err) {
        for (const entry of chunk) {
          this.cache.delete(entry.key);
          entry.reject(err);
        }
      }
    }
  }
}

export function createTableByIdLoader<TRow extends Record<string, SqlParam>, TEntity>(
  db: DatabaseConnection,
  tableName: string,
  idColumn: string,
  selectColumns: readonly string[],
  mapRow: (row: TRow) => TEntity,
  extractId: (row: TRow) => string,
): RequestBatchLoader<string, TEntity> {
  const safeTable = assertSafeIdentifier(tableName);
  const safeIdCol = assertSafeIdentifier(idColumn);
  const safeCols = selectColumns.map((c) => assertSafeIdentifier(c)).join(', ');

  return new RequestBatchLoader<string, TEntity>(async (keys) => {
    if (keys.length === 0) return [];
    const placeholders = keys.map(() => '?').join(', ');
    const sql = `SELECT ${safeCols} FROM ${safeTable} WHERE ${safeIdCol} IN (${placeholders});`;
    const rows = db.all<TRow>(sql, [...keys]);

    const byId = new Map<string, TEntity>();
    for (const row of rows) {
      byId.set(extractId(row), mapRow(row));
    }

    return keys.map((k) => byId.get(k) ?? null);
  });
}
