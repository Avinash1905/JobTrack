import { createLogger, JOBTRACK_VERSION, type Logger } from '@jobtrack/shared';

export interface WorkerJobResult {
  jobName: string;
  processedCount: number;
  durationMs: number;
  status: 'ok' | 'error';
  error?: string;
}

export interface ScheduledTask {
  name: string;
  intervalMs: number;
  handler: () => Promise<number> | number;
}

export class WorkerScheduler {
  private readonly tasks = new Map<string, ScheduledTask>();
  private readonly logger: Logger;
  private readonly lastRunAt = new Map<string, number>();

  constructor(logger?: Logger) {
    this.logger = logger ?? createLogger('jobtrack-worker', 'info');
  }

  register(task: ScheduledTask): void {
    this.tasks.set(task.name, task);
  }

  async runTask(name: string, nowMs = Date.now()): Promise<WorkerJobResult> {
    const task = this.tasks.get(name);
    if (!task) {
      throw new Error(`Unknown worker task: ${name}`);
    }
    const start = Date.now();
    try {
      const processedCount = await task.handler();
      this.lastRunAt.set(name, nowMs);
      const durationMs = Date.now() - start;
      this.logger.info('worker_task_completed', { name, processedCount, durationMs });
      return { jobName: name, processedCount, durationMs, status: 'ok' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error('worker_task_failed', { name, error: msg });
      return {
        jobName: name,
        processedCount: 0,
        durationMs: Date.now() - start,
        status: 'error',
        error: msg,
      };
    }
  }

  async tickDue(nowMs = Date.now()): Promise<WorkerJobResult[]> {
    const results: WorkerJobResult[] = [];
    for (const [name, task] of this.tasks.entries()) {
      const prev = this.lastRunAt.get(name) ?? 0;
      if (nowMs - prev >= task.intervalMs) {
        results.push(await this.runTask(name, nowMs));
      }
    }
    return results;
  }

  listTasks(): string[] {
    return [...this.tasks.keys()];
  }
}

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
