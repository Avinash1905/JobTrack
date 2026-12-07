import { buildPaginationMeta, NotFoundError, type PaginationMeta } from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from './connection.js';
import {
  assertSafeIdentifier,
  buildInsertQuery,
  buildUpdateQuery,
  buildWhereClause,
  type WhereCondition,
} from './sql-builder.js';

export interface RepositoryConfig<TEntity, TRow extends Record<string, SqlParam>> {
  tableName: string;
  entityName: string;
  columns: readonly string[];
  defaultSortColumn?: string;
  mapRow: (row: TRow) => TEntity;
}

export interface ListOptions {
  where?: readonly WhereCondition[];
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface ListResult<TEntity> {
  items: TEntity[];
  pagination: PaginationMeta;
}

export class BaseRepository<TEntity, TRow extends Record<string, SqlParam>> {
  protected readonly db: DatabaseConnection;
  protected readonly tableName: string;
  protected readonly entityName: string;
  protected readonly allowedColumns: ReadonlySet<string>;
  protected readonly selectColumnsSql: string;
  protected readonly defaultSortColumn: string;
  protected readonly mapRow: (row: TRow) => TEntity;

  constructor(db: DatabaseConnection, config: RepositoryConfig<TEntity, TRow>) {
    this.db = db;
    this.tableName = assertSafeIdentifier(config.tableName);
    this.entityName = config.entityName;
    const safeCols = config.columns.map((c) => assertSafeIdentifier(c));
    this.allowedColumns = new Set(safeCols);
    this.selectColumnsSql = safeCols.join(', ');
    this.defaultSortColumn = assertSafeIdentifier(
      config.defaultSortColumn ?? 'created_at',
      this.allowedColumns
    );
    this.mapRow = config.mapRow;
  }

  findById(id: string): TEntity | null {
    const sql = `SELECT ${this.selectColumnsSql} FROM ${this.tableName} WHERE id = ? LIMIT 1;`;
    const row = this.db.get<TRow>(sql, [id]);
    return row ? this.mapRow(row) : null;
  }

  requireById(id: string): TEntity {
    const found = this.findById(id);
    if (!found) {
      throw new NotFoundError(this.entityName, id);
    }
    return found;
  }

  exists(id: string): boolean {
    const row = this.db.get<{ found: number }>(
      `SELECT 1 AS found FROM ${this.tableName} WHERE id = ? LIMIT 1;`,
      [id]
    );
    return Boolean(row?.found);
  }

  count(where: readonly WhereCondition[] = []): number {
    const built = buildWhereClause(where, this.allowedColumns);
    const sql = `SELECT COUNT(*) AS cnt FROM ${this.tableName} ${built.sql};`;
    const row = this.db.get<{ cnt: number }>(sql, built.params);
    return Number(row?.cnt ?? 0);
  }

  list(options: ListOptions = {}): ListResult<TEntity> {
    const page = Math.max(1, options.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
    const where = options.where ?? [];
    const totalItems = this.count(where);
    const pagination = buildPaginationMeta(page, pageSize, totalItems);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const sortCol =
      options.sortBy && this.allowedColumns.has(options.sortBy)
        ? options.sortBy
        : this.defaultSortColumn;
    const sortDir = options.sortDir === 'asc' ? 'ASC' : 'DESC';

    const built = buildWhereClause(where, this.allowedColumns);
    const sql = `SELECT ${this.selectColumnsSql} FROM ${this.tableName} ${built.sql} ORDER BY ${sortCol} ${sortDir} LIMIT ? OFFSET ?;`;
    const rows = this.db.all<TRow>(sql, [...built.params, pagination.pageSize, offset]);

    return {
      items: rows.map((r) => this.mapRow(r)),
      pagination,
    };
  }

  insertRow(row: TRow): void {
    const query = buildInsertQuery(this.tableName, row, this.allowedColumns);
    this.db.run(query.sql, query.params);
  }

  updateById(id: string, patch: Partial<TRow>): boolean {
    const query = buildUpdateQuery(
      this.tableName,
      patch as Record<string, SqlParam>,
      [{ column: 'id', op: 'eq', value: id }],
      this.allowedColumns
    );
    const result = this.db.run(query.sql, query.params);
    return Number(result.changes) > 0;
  }

  deleteById(id: string): boolean {
    const result = this.db.run(`DELETE FROM ${this.tableName} WHERE id = ?;`, [id]);
    return Number(result.changes) > 0;
  }
}
