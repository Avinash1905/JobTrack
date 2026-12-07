import { JOBTRACK_VERSION, SYSTEM_MODULES } from '@jobtrack/shared';

export interface HealthSnapshot {
  status: 'ok';
  version: string;
  modules: number;
  timestamp: string;
}

export function buildHealthSnapshot(): HealthSnapshot {
  return {
    status: 'ok',
    version: JOBTRACK_VERSION,
    modules: SYSTEM_MODULES.length,
    timestamp: new Date().toISOString(),
  };
}

export * from './db/index.js';
export * from './http/index.js';
