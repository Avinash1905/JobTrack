import type { LogLevel } from '../config/env.js';

export interface LogRecord {
  timestamp: string;
  level: Exclude<LogLevel, 'silent'>;
  service: string;
  message: string;
  requestId?: string;
  userId?: string;
  context?: Record<string, unknown>;
}

export interface LogSink {
  write(record: LogRecord): void;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

const REDACTED_FIELDS = new Set<string>([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'apikey',
  'authorization',
  'cookie',
  'mfa_secret',
  'totpsecret',
  'backupcodes',
]);

export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[MaxDepth]';
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_FIELDS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeLogValue(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export class ConsoleJsonSink implements LogSink {
  write(record: LogRecord): void {
    const serialized = JSON.stringify(record);
    if (record.level === 'error') {
      console.error(serialized);
    } else if (record.level === 'warn') {
      console.warn(serialized);
    } else {
      console.log(serialized);
    }
  }
}

export class MemoryRingSink implements LogSink {
  private readonly records: LogRecord[] = [];
  private readonly capacity: number;

  constructor(capacity = 500) {
    this.capacity = Math.max(1, capacity);
  }

  write(record: LogRecord): void {
    if (this.records.length >= this.capacity) {
      this.records.shift();
    }
    this.records.push(record);
  }

  getRecords(): readonly LogRecord[] {
    return this.records;
  }

  clear(): void {
    this.records.length = 0;
  }
}

export interface LoggerOptions {
  service: string;
  level?: LogLevel;
  sink?: LogSink;
  bindings?: Record<string, unknown>;
}

export class Logger {
  private readonly service: string;
  private level: LogLevel;
  private readonly sink: LogSink;
  private readonly bindings: Record<string, unknown>;

  constructor(options: LoggerOptions) {
    this.service = options.service;
    this.level = options.level ?? 'info';
    this.sink = options.sink ?? new ConsoleJsonSink();
    this.bindings = options.bindings ?? {};
  }

  setLevel(level: LogLevel): void {
    this.level = level;
  }

  getLevel(): LogLevel {
    return this.level;
  }

  child(bindings: Record<string, unknown>): Logger {
    return new Logger({
      service: this.service,
      level: this.level,
      sink: this.sink,
      bindings: { ...this.bindings, ...bindings },
    });
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.emit('debug', message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.emit('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.emit('warn', message, context);
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.emit('error', message, context);
  }

  private emit(
    level: Exclude<LogLevel, 'silent'>,
    message: string,
    context?: Record<string, unknown>
  ): void {
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[this.level]) {
      return;
    }

    const merged = { ...this.bindings, ...context };
    const sanitized = sanitizeLogValue(merged) as Record<string, unknown>;
    const requestId = typeof sanitized.requestId === 'string' ? sanitized.requestId : undefined;
    const userId = typeof sanitized.userId === 'string' ? sanitized.userId : undefined;

    delete sanitized.requestId;
    delete sanitized.userId;

    const record: LogRecord = {
      timestamp: new Date().toISOString(),
      level,
      service: this.service,
      message,
      ...(requestId ? { requestId } : {}),
      ...(userId ? { userId } : {}),
      ...(Object.keys(sanitized).length > 0 ? { context: sanitized } : {}),
    };

    this.sink.write(record);
  }
}

export function createLogger(service: string, level: LogLevel = 'info', sink?: LogSink): Logger {
  return new Logger({ service, level, sink });
}
