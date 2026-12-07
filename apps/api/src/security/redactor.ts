const REDACTED_MARKER = '[REDACTED]';

const DEFAULT_SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'currentpassword',
  'newpassword',
  'mfasecret',
  'mfa_secret',
  'refreshtoken',
  'refresh_token',
  'accesstoken',
  'access_token',
  'apikey',
  'api_key',
  'secret',
  'clientsecret',
  'client_secret',
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'token',
  'privatekey',
  'private_key',
]);

const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._-]+/gi,
  /\bsk_(?:live|test)_[A-Za-z0-9]{12,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
];

export function redactSecretTokensInString(input: string): string {
  let out = input;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    out = out.replaceAll(pattern, REDACTED_MARKER);
  }
  return out;
}

export function maskEmailAddress(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  if (!local || !domain) return '***';
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replaceAll(/\s+/g, '');
  if (digits.length <= 4) return '****';
  return `${'*'.repeat(digits.length - 4)}${digits.slice(-4)}`;
}

export function redactSensitiveObject<T>(
  input: T,
  extraSensitiveKeys: readonly string[] = [],
  depth = 0,
): T {
  if (depth > 14 || input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    return redactSecretTokensInString(input) as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveObject(item, extraSensitiveKeys, depth + 1)) as T;
  }

  if (typeof input === 'object') {
    const customSet = new Set(extraSensitiveKeys.map((k) => k.toLowerCase()));
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      const normalizedKey = key.toLowerCase();
      if (DEFAULT_SENSITIVE_KEYS.has(normalizedKey) || customSet.has(normalizedKey)) {
        output[key] = REDACTED_MARKER;
      } else {
        output[key] = redactSensitiveObject(val, extraSensitiveKeys, depth + 1);
      }
    }
    return output as T;
  }

  return input;
}
