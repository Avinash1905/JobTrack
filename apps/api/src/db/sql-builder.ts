import { BadRequestError } from '@jobtrack/shared';
import type { SqlParam } from './connection.js';

export type WhereOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'in' | 'is_null' | 'not_null';

export interface WhereCondition {
  column: string;
  op: WhereOperator;
  value?: SqlParam | readonly SqlParam[];
}

export interface BuiltQuery {
  sql: string;
  params: SqlParam[];
}

export function assertSafeIdentifier(identifier: string, allowed?: ReadonlySet<string>): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(identifier)) {
    throw new BadRequestError(`Unsafe SQL identifier: ${identifier}`);
  }
  if (allowed && !allowed.has(identifier)) {
    throw new BadRequestError(`Disallowed SQL column: ${identifier}`);
  }
  return identifier;
}

export function buildWhereClause(
  conditions: readonly WhereCondition[],
  allowedColumns?: ReadonlySet<string>
): BuiltQuery {
  if (conditions.length === 0) {
    return { sql: '', params: [] };
  }

  const parts: string[] = [];
  const params: SqlParam[] = [];

  for (const cond of conditions) {
    const col = assertSafeIdentifier(cond.column, allowedColumns);
    switch (cond.op) {
      case 'eq':
        parts.push(`${col} = ?`);
        params.push((cond.value ?? null) as SqlParam);
        break;
      case 'neq':
        parts.push(`${col} != ?`);
        params.push((cond.value ?? null) as SqlParam);
        break;
      case 'gt':
        parts.push(`${col} > ?`);
        params.push((cond.value ?? null) as SqlParam);
        break;
      case 'gte':
        parts.push(`${col} >= ?`);
        params.push((cond.value ?? null) as SqlParam);
        break;
      case 'lt':
        parts.push(`${col} < ?`);
        params.push((cond.value ?? null) as SqlParam);
        break;
      case 'lte':
        parts.push(`${col} <= ?`);
        params.push((cond.value ?? null) as SqlParam);
        break;
      case 'like':
        parts.push(`LOWER(${col}) LIKE LOWER(?)`);
        params.push(String(cond.value ?? ''));
        break;
      case 'is_null':
        parts.push(`${col} IS NULL`);
        break;
      case 'not_null':
        parts.push(`${col} IS NOT NULL`);
        break;
      case 'in': {
        const values = Array.isArray(cond.value) ? cond.value : [];
        if (values.length === 0) {
          parts.push('1 = 0');
        } else {
          const placeholders = values.map(() => '?').join(', ');
          parts.push(`${col} IN (${placeholders})`);
          for (const v of values) {
            params.push(v as SqlParam);
          }
        }
        break;
      }
    }
  }

  return {
    sql: `WHERE ${parts.join(' AND ')}`,
    params,
  };
}

export function buildInsertQuery(
  table: string,
  row: Record<string, SqlParam>,
  allowedColumns?: ReadonlySet<string>
): BuiltQuery {
  const safeTable = assertSafeIdentifier(table);
  const keys = Object.keys(row);
  if (keys.length === 0) {
    throw new BadRequestError('Cannot build INSERT query for empty row');
  }
  const safeCols = keys.map((k) => assertSafeIdentifier(k, allowedColumns));
  const placeholders = safeCols.map(() => '?').join(', ');
  const params = keys.map((k) => row[k] ?? null);
  return {
    sql: `INSERT INTO ${safeTable} (${safeCols.join(', ')}) VALUES (${placeholders});`,
    params,
  };
}

export function buildUpdateQuery(
  table: string,
  patch: Record<string, SqlParam>,
  conditions: readonly WhereCondition[],
  allowedColumns?: ReadonlySet<string>
): BuiltQuery {
  const safeTable = assertSafeIdentifier(table);
  const keys = Object.keys(patch);
  if (keys.length === 0) {
    throw new BadRequestError('Cannot build UPDATE query with empty patch');
  }
  if (conditions.length === 0) {
    throw new BadRequestError('UPDATE query requires at least one WHERE condition');
  }

  const setClauses: string[] = [];
  const params: SqlParam[] = [];
  for (const key of keys) {
    const col = assertSafeIdentifier(key, allowedColumns);
    setClauses.push(`${col} = ?`);
    params.push(patch[key] ?? null);
  }

  const where = buildWhereClause(conditions, allowedColumns);
  params.push(...where.params);

  return {
    sql: `UPDATE ${safeTable} SET ${setClauses.join(', ')} ${where.sql};`,
    params,
  };
}
