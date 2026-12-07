export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTHENTICATION_ERROR'
  | 'AUTHORIZATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'QUOTA_EXCEEDED'
  | 'BAD_REQUEST'
  | 'EXTERNAL_SERVICE_ERROR'
  | 'DATABASE_ERROR'
  | 'INTERNAL_ERROR';

export interface ErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: ErrorCode;
  instance?: string;
  requestId?: string;
  errors?: ErrorDetail[];
}

export interface AppErrorOptions {
  code: ErrorCode;
  statusCode: number;
  message: string;
  details?: ErrorDetail[];
  cause?: unknown;
  isOperational?: boolean;
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: ErrorDetail[];
  public readonly isOperational: boolean;

  constructor(options: AppErrorOptions) {
    super(options.message, options.cause ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.details = options.details;
    this.isOperational = options.isOperational ?? true;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  toProblemDetails(instance?: string, requestId?: string): ProblemDetails {
    return {
      type: `https://jobtrack.dev/errors/${this.code.toLowerCase().replace(/_/g, '-')}`,
      title: this.name,
      status: this.statusCode,
      detail: this.message,
      code: this.code,
      ...(instance ? { instance } : {}),
      ...(requestId ? { requestId } : {}),
      ...(this.details && this.details.length > 0 ? { errors: this.details } : {}),
    };
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Input validation failed', details?: ErrorDetail[]) {
    super({
      code: 'VALIDATION_ERROR',
      statusCode: 422,
      message,
      details,
    });
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Malformed request', details?: ErrorDetail[]) {
    super({
      code: 'BAD_REQUEST',
      statusCode: 400,
      message,
      details,
    });
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super({
      code: 'AUTHENTICATION_ERROR',
      statusCode: 401,
      message,
    });
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Insufficient permissions to perform this action') {
    super({
      code: 'AUTHORIZATION_ERROR',
      statusCode: 403,
      message,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource', identifier?: string) {
    const msg = identifier ? `${resource} (${identifier}) was not found` : `${resource} was not found`;
    super({
      code: 'NOT_FOUND',
      statusCode: 404,
      message: msg,
    });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource state conflict', details?: ErrorDetail[]) {
    super({
      code: 'CONFLICT',
      statusCode: 409,
      message,
      details,
    });
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 60, message = 'Too many requests, please retry later') {
    super({
      code: 'RATE_LIMIT_EXCEEDED',
      statusCode: 429,
      message,
    });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class QuotaExceededError extends AppError {
  public readonly metric: string;
  public readonly limit: number;

  constructor(metric: string, limit: number, message?: string) {
    super({
      code: 'QUOTA_EXCEEDED',
      statusCode: 402,
      message: message ?? `Plan quota exceeded for ${metric} (limit: ${limit})`,
    });
    this.metric = metric;
    this.limit = limit;
  }
}

export class ExternalServiceError extends AppError {
  public readonly serviceName: string;

  constructor(serviceName: string, message = 'Upstream service error', cause?: unknown) {
    super({
      code: 'EXTERNAL_SERVICE_ERROR',
      statusCode: 502,
      message: `${serviceName}: ${message}`,
      cause,
    });
    this.serviceName = serviceName;
  }
}

export class DatabaseError extends AppError {
  constructor(message = 'Database operation failed', cause?: unknown) {
    super({
      code: 'DATABASE_ERROR',
      statusCode: 500,
      message,
      cause,
      isOperational: false,
    });
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

export function normalizeError(err: unknown): AppError {
  if (isAppError(err)) {
    return err;
  }
  if (err instanceof Error) {
    return new AppError({
      code: 'INTERNAL_ERROR',
      statusCode: 500,
      message: err.message || 'Internal server error',
      cause: err,
      isOperational: false,
    });
  }
  return new AppError({
    code: 'INTERNAL_ERROR',
    statusCode: 500,
    message: 'Unexpected internal server error',
    isOperational: false,
  });
}
