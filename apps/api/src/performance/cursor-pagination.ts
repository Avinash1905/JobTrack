import { ValidationError } from '@jobtrack/shared';
import type { SqlParam } from '../db/connection.js';

export interface CursorPayload {
  sortValue: string | number;
  id: string;
  direction: 'asc' | 'desc';
}

export interface CursorPageResult<T> {
  items: T[];
  nextCursor: string | null;
  prevCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export function encodeCursorToken(payload: CursorPayload): string {
  const json = JSON.stringify(payload);
  return Buffer.from(json, 'utf8').toString('base64url');
}

export function decodeCursorToken(token: string): CursorPayload {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const parsed = JSON.parse(decoded) as Partial<CursorPayload>;
    if (
      (typeof parsed.sortValue !== 'string' && typeof parsed.sortValue !== 'number') ||
      typeof parsed.id !== 'string' ||
      !parsed.id ||
      (parsed.direction !== 'asc' && parsed.direction !== 'desc')
    ) {
      throw new ValidationError('Invalid cursor payload');
    }
    return parsed as CursorPayload;
  } catch (err) {
    if (err instanceof ValidationError) throw err;
    throw new ValidationError('Malformed pagination cursor');
  }
}

export interface KeysetSqlClause {
  sql: string;
  params: SqlParam[];
}

export function buildKeysetWhereClause(
  sortColumnSql: string,
  idColumnSql: string,
  cursorToken: string | undefined,
  direction: 'asc' | 'desc' = 'desc',
): KeysetSqlClause {
  if (!cursorToken) {
    return { sql: '', params: [] };
  }

  const cursor = decodeCursorToken(cursorToken);
  const op = direction === 'desc' ? '<' : '>';

  return {
    sql: `(${sortColumnSql} ${op} ? OR (${sortColumnSql} = ? AND ${idColumnSql} ${op} ?))`,
    params: [cursor.sortValue, cursor.sortValue, cursor.id],
  };
}

export function sliceCursorPage<T extends { id: string }>(
  fetchedRowsPlusOne: readonly T[],
  limit: number,
  getSortValue: (item: T) => string | number,
  direction: 'asc' | 'desc' = 'desc',
): CursorPageResult<T> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  const hasMore = fetchedRowsPlusOne.length > safeLimit;
  const items = fetchedRowsPlusOne.slice(0, safeLimit);

  const first = items[0];
  const last = items[items.length - 1];

  const nextCursor =
    hasMore && last
      ? encodeCursorToken({
          sortValue: getSortValue(last),
          id: last.id,
          direction,
        })
      : null;

  const prevCursor = first
    ? encodeCursorToken({
        sortValue: getSortValue(first),
        id: first.id,
        direction: direction === 'desc' ? 'asc' : 'desc',
      })
    : null;

  return {
    items,
    nextCursor,
    prevCursor,
    hasMore,
    limit: safeLimit,
  };
}
