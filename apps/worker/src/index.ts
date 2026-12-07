import { JOBTRACK_VERSION } from '@jobtrack/shared';

export interface WorkerRuntimeInfo {
  service: string;
  version: string;
  queues: string[];
}

export function getWorkerRuntimeInfo(): WorkerRuntimeInfo {
  return {
    service: 'jobtrack-worker',
    version: JOBTRACK_VERSION,
    queues: ['reminders', 'digests', 'webhooks'],
  };
}
