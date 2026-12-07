import type { NextFunction, Request, Response } from 'express';

const DANGEROUS_TAG_PATTERNS: readonly RegExp[] = [
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi,
  /<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,
  /<object\b[^>]*>[\s\S]*?<\/object>/gi,
  /<embed\b[^>]*>/gi,
  /<meta\b[^>]*>/gi,
  /<base\b[^>]*>/gi,
];

const DANGEROUS_ATTRIBUTE_PATTERNS: readonly RegExp[] = [
  /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
  /\b(?:javascript|vbscript|data:text\/html)\s*:/gi,
  /expression\s*\([^)]*\)/gi,
];

export interface SanitizeOptions {
  stripAllHtml?: boolean;
  trimStrings?: boolean;
  maxStringLength?: number;
  skipKeys?: readonly string[];
}

export function stripDangerousHtml(input: string): string {
  let result = input;
  for (const pattern of DANGEROUS_TAG_PATTERNS) {
    result = result.replaceAll(pattern, '');
  }
  for (const attr of DANGEROUS_ATTRIBUTE_PATTERNS) {
    result = result.replaceAll(attr, '');
  }
  return result;
}

export function stripAllHtmlTags(input: string): string {
  return stripDangerousHtml(input)
    .replaceAll(/<[^>]+>/g, '')
    .replaceAll(/&lt;script/gi, '&amp;lt;script')
    .trim();
}

export function sanitizePlainTextField(input: string, maxLength = 20_000): string {
  const withoutNullBytes = input.replaceAll('\u0000', '').trim();
  const scrubbed = stripDangerousHtml(withoutNullBytes);
  return scrubbed.length > maxLength ? scrubbed.slice(0, maxLength) : scrubbed;
}

export function sanitizeUnknownValue<T>(value: T, options: SanitizeOptions = {}, depth = 0): T {
  if (depth > 16 || value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    let cleaned = value.replaceAll('\u0000', '');
    if (options.trimStrings) cleaned = cleaned.trim();
    cleaned = options.stripAllHtml ? stripAllHtmlTags(cleaned) : stripDangerousHtml(cleaned);
    if (options.maxStringLength && cleaned.length > options.maxStringLength) {
      cleaned = cleaned.slice(0, options.maxStringLength);
    }
    return cleaned as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeUnknownValue(item, options, depth + 1)) as T;
  }

  if (typeof value === 'object') {
    const skipSet = new Set(options.skipKeys ?? ['password', 'currentPassword', 'newPassword', 'token']);
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      if (skipSet.has(key)) {
        out[key] = entry;
      } else {
        out[key] = sanitizeUnknownValue(entry, options, depth + 1);
      }
    }
    return out as T;
  }

  return value;
}

export function createXssSanitizerMiddleware(options: SanitizeOptions = {}) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeUnknownValue(req.body, options);
    }
    next();
  };
}
