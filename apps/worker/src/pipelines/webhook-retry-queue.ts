import { createHmac } from 'node:crypto';

export interface WebhookDeliveryTask {
  id: string;
  targetUrl: string;
  secret: string;
  eventType: string;
  payload: Record<string, unknown>;
  attempt: number;
  maxAttempts: number;
  nextAttemptAtMs: number;
  status: 'pending' | 'delivered' | 'dead_letter';
  lastError?: string;
}

export function signWebhookPayload(
  secret: string,
  timestampSeconds: number,
  bodyString: string,
): string {
  const sig = createHmac('sha256', secret)
    .update(`${timestampSeconds}.${bodyString}`)
    .digest('hex');
  return `t=${timestampSeconds},v1=${sig}`;
}

export function computeExponentialBackoffMs(
  attempt: number,
  baseDelayMs = 2000,
  maxDelayMs = 300_000,
): number {
  const safeAttempt = Math.max(0, attempt);
  const raw = baseDelayMs * 2 ** safeAttempt;
  return Math.min(maxDelayMs, raw);
}

export class WebhookDeliveryQueue {
  private readonly tasks = new Map<string, WebhookDeliveryTask>();
  private readonly hostFailures = new Map<string, { consecutive: number; openUntilMs: number }>();

  enqueue(task: Omit<WebhookDeliveryTask, 'attempt' | 'status'>): WebhookDeliveryTask {
    const stored: WebhookDeliveryTask = {
      ...task,
      attempt: 0,
      status: 'pending',
    };
    this.tasks.set(stored.id, stored);
    return stored;
  }

  isCircuitOpen(targetUrl: string, nowMs = Date.now()): boolean {
    const state = this.hostFailures.get(targetUrl);
    if (!state) return false;
    return state.openUntilMs > nowMs;
  }

  getDueTasks(nowMs = Date.now()): WebhookDeliveryTask[] {
    return Array.from(this.tasks.values()).filter(
      (t) =>
        t.status === 'pending' &&
        t.nextAttemptAtMs <= nowMs &&
        !this.isCircuitOpen(t.targetUrl, nowMs),
    );
  }

  markDelivered(id: string): void {
    const task = this.tasks.get(id);
    if (!task) return;
    task.status = 'delivered';
    this.hostFailures.delete(task.targetUrl);
  }

  markFailed(id: string, errorMessage: string, nowMs = Date.now()): WebhookDeliveryTask | null {
    const task = this.tasks.get(id);
    if (!task) return null;

    task.attempt += 1;
    task.lastError = errorMessage;

    const hostState = this.hostFailures.get(task.targetUrl) ?? { consecutive: 0, openUntilMs: 0 };
    hostState.consecutive += 1;
    if (hostState.consecutive >= 5) {
      hostState.openUntilMs = nowMs + 120_000;
    }
    this.hostFailures.set(task.targetUrl, hostState);

    if (task.attempt >= task.maxAttempts) {
      task.status = 'dead_letter';
    } else {
      task.status = 'pending';
      task.nextAttemptAtMs = nowMs + computeExponentialBackoffMs(task.attempt - 1);
    }

    return task;
  }

  getDeadLetterTasks(): WebhookDeliveryTask[] {
    return Array.from(this.tasks.values()).filter((t) => t.status === 'dead_letter');
  }
}
