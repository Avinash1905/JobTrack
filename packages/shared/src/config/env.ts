import { z } from 'zod';

export const NodeEnvSchema = z.enum(['development', 'test', 'staging', 'production']);
export type NodeEnv = z.infer<typeof NodeEnvSchema>;

export const LogLevelSchema = z.enum(['debug', 'info', 'warn', 'error', 'silent']);
export type LogLevel = z.infer<typeof LogLevelSchema>;

export const EnvConfigSchema = z.object({
  NODE_ENV: NodeEnvSchema.default('development'),
  APP_NAME: z.string().min(1).default('JobTrack'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_HOST: z.string().min(1).default('0.0.0.0'),
  LOG_LEVEL: LogLevelSchema.default('info'),
  DATABASE_URL: z.string().min(1).default('./data/jobtrack.db'),
  JWT_ACCESS_SECRET: z.string().min(16).default('jobtrack-dev-access-secret-key-2026'),
  JWT_REFRESH_SECRET: z.string().min(16).default('jobtrack-dev-refresh-secret-key-2026'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().min(300).default(604800),
  BCRYPT_OR_SCRYPT_COST: z.coerce.number().int().min(1024).max(65536).default(16384),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(120),
  PYTHON_MATCHING_URL: z.string().url().optional(),
  WEBHOOK_SIGNING_SECRET: z.string().min(12).default('jobtrack-webhook-dev-secret'),
  ENABLE_MFA: z
    .string()
    .transform((v) => v !== 'false' && v !== '0')
    .default('true'),
  ENABLE_BILLING_ENFORCEMENT: z
    .string()
    .transform((v) => v === 'true' || v === '1')
    .default('false'),
  ENABLE_WORKER_DISPATCH: z
    .string()
    .transform((v) => v !== 'false' && v !== '0')
    .default('true'),
});

export type EnvConfig = z.infer<typeof EnvConfigSchema>;

const SENSITIVE_KEYS = new Set<string>([
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'WEBHOOK_SIGNING_SECRET',
]);

export function loadEnvConfig(rawEnv: Record<string, string | undefined> = process.env): EnvConfig {
  const parsed = EnvConfigSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const config = parsed.data;
  if (config.NODE_ENV === 'production') {
    if (
      config.JWT_ACCESS_SECRET.includes('dev-access-secret') ||
      config.JWT_REFRESH_SECRET.includes('dev-refresh-secret')
    ) {
      throw new Error('Production environment requires explicit non-default JWT secrets.');
    }
  }

  return config;
}

export function parseCorsOrigins(originsRaw: string): string[] {
  return originsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export function redactEnvConfig(config: EnvConfig): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    if (SENSITIVE_KEYS.has(key) && typeof value === 'string') {
      output[key] = value.length <= 4 ? '****' : `${value.slice(0, 2)}***${value.slice(-2)}`;
    } else {
      output[key] = value;
    }
  }
  return output;
}
