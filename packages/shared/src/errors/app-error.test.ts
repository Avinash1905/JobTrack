import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AppError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  DatabaseError,
  NotFoundError,
  QuotaExceededError,
  RateLimitError,
  ValidationError,
  isAppError,
  normalizeError,
} from './app-error.js';

test('error hierarchy sets HTTP status codes and problem details', () => {
  const err = new ValidationError('Invalid email format', [
    { field: 'email', message: 'Must be a valid email', code: 'invalid_email' },
  ]);
  assert.equal(err.statusCode, 422);
  assert.equal(isAppError(err), true);

  const problem = err.toProblemDetails('/api/v1/auth/register', 'req-123');
  assert.equal(problem.status, 422);
  assert.equal(problem.code, 'VALIDATION_ERROR');
  assert.equal(problem.requestId, 'req-123');
  assert.equal(problem.errors?.length, 1);
});

test('specialized errors expose domain metadata', () => {
  assert.equal(new AuthenticationError().statusCode, 401);
  assert.equal(new AuthorizationError().statusCode, 403);
  assert.equal(new NotFoundError('Job', 'job_42').message, 'Job (job_42) was not found');
  assert.equal(new ConflictError().statusCode, 409);
  assert.equal(new RateLimitError(30).retryAfterSeconds, 30);
  assert.equal(new QuotaExceededError('resumes', 5).statusCode, 402);
  assert.equal(new DatabaseError().isOperational, false);
});

test('normalizeError wraps unknown errors cleanly', () => {
  const wrapped = normalizeError(new Error('boom'));
  assert.ok(wrapped instanceof AppError);
  assert.equal(wrapped.statusCode, 500);
  assert.equal(wrapped.code, 'INTERNAL_ERROR');
  assert.equal(wrapped.isOperational, false);

  const unknown = normalizeError('raw-string-error');
  assert.equal(unknown.statusCode, 500);
});
