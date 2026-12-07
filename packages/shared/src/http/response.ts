import type { ProblemDetails } from '../errors/app-error.js';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
  requestId?: string;
}

export interface ApiPaginatedEnvelope<T> {
  success: true;
  data: T[];
  pagination: PaginationMeta;
  requestId?: string;
}

export interface ApiErrorEnvelope {
  success: false;
  error: ProblemDetails;
  requestId?: string;
}

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  totalItems: number
): PaginationMeta {
  const safePageSize = Math.max(1, pageSize);
  const safeTotal = Math.max(0, totalItems);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    page: safePage,
    pageSize: safePageSize,
    totalItems: safeTotal,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPreviousPage: safePage > 1,
  };
}

export function okEnvelope<T>(
  data: T,
  meta?: Record<string, unknown>,
  requestId?: string
): ApiSuccessEnvelope<T> {
  return {
    success: true,
    data,
    ...(meta ? { meta } : {}),
    ...(requestId ? { requestId } : {}),
  };
}

export function paginatedEnvelope<T>(
  data: T[],
  pagination: PaginationMeta,
  requestId?: string
): ApiPaginatedEnvelope<T> {
  return {
    success: true,
    data,
    pagination,
    ...(requestId ? { requestId } : {}),
  };
}

export function errorEnvelope(problem: ProblemDetails, requestId?: string): ApiErrorEnvelope {
  return {
    success: false,
    error: problem,
    ...(requestId ? { requestId } : {}),
  };
}
