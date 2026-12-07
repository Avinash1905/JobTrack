export const JOBTRACK_VERSION = '1.0.0';

export const SYSTEM_MODULES = [
  'auth',
  'profiles',
  'resumes',
  'jobs',
  'applications',
  'pipeline',
  'interviews',
  'companies',
  'skills',
  'placement',
  'notifications',
  'analytics',
  'admin',
  'billing',
  'integrations',
  'matching',
  'rbac',
  'audit',
] as const;

export type SystemModule = (typeof SYSTEM_MODULES)[number];

export * from './config/env.js';
export * from './errors/app-error.js';
export * from './logging/logger.js';
export * from './http/response.js';
export * from './domain/types.js';
export * from './domain/query-dsl.js';
export * from './utils/ids-and-dates.js';
export * from './utils/state-machine.js';
export * from './utils/crypto.js';
