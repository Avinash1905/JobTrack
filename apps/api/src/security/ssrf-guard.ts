import { isIP } from 'node:net';
import { ValidationError } from '@jobtrack/shared';

export interface UrlValidationOptions {
  allowHttp?: boolean;
  allowLocalhost?: boolean;
  allowedPorts?: readonly number[];
  blockedHostnames?: readonly string[];
}

export interface UrlCheckResult {
  valid: boolean;
  normalizedUrl: string | null;
  reason?: string;
}

const DEFAULT_BLOCKED_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
  '0.0.0.0',
  '::1',
  '::',
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    num = (num << 8) | octet;
  }
  return num >>> 0;
}

function inCidrV4(ipInt: number, base: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIpv4(ip: string): boolean {
  const ipInt = ipv4ToInt(ip);
  if (ipInt === null) return false;

  return (
    inCidrV4(ipInt, '0.0.0.0', 8) || // "This" network
    inCidrV4(ipInt, '10.0.0.0', 8) || // RFC1918
    inCidrV4(ipInt, '100.64.0.0', 10) || // CGNAT
    inCidrV4(ipInt, '127.0.0.0', 8) || // Loopback
    inCidrV4(ipInt, '169.254.0.0', 16) || // Link-local & cloud metadata
    inCidrV4(ipInt, '172.16.0.0', 12) || // RFC1918
    inCidrV4(ipInt, '192.0.0.0', 24) || // IETF protocol assignments
    inCidrV4(ipInt, '192.0.2.0', 24) || // TEST-NET-1
    inCidrV4(ipInt, '192.168.0.0', 16) || // RFC1918
    inCidrV4(ipInt, '198.18.0.0', 15) || // Benchmarking
    inCidrV4(ipInt, '224.0.0.0', 4) || // Multicast
    inCidrV4(ipInt, '240.0.0.0', 4) // Reserved
  );
}

export function isPrivateOrReservedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase().replaceAll(/^\[|\]$/g, '');
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('::ffff:')) {
    const mappedV4 = lower.slice(7);
    if (isIP(mappedV4) === 4) {
      return isPrivateOrReservedIpv4(mappedV4);
    }
  }
  // fc00::/7 Unique Local Address & fe80::/10 Link-Local
  if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(lower)) return true;
  return false;
}

export function validateSafeExternalUrl(rawUrl: string, options: UrlValidationOptions = {}): UrlCheckResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: null, reason: 'URL cannot be empty' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalizedUrl: null, reason: 'Malformed URL syntax' };
  }

  const allowedProtocols = options.allowHttp ? ['https:', 'http:'] : ['https:'];
  if (!allowedProtocols.includes(parsed.protocol.toLowerCase())) {
    return {
      valid: false,
      normalizedUrl: null,
      reason: `Disallowed protocol ${parsed.protocol}; expected ${allowedProtocols.join(' or ')}`,
    };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, normalizedUrl: null, reason: 'Embedded URL credentials are forbidden' };
  }

  const host = parsed.hostname.toLowerCase().replaceAll(/^\[|\]$/g, '');
  const extraBlocked = new Set((options.blockedHostnames ?? []).map((h) => h.toLowerCase()));

  if (!options.allowLocalhost) {
    if (DEFAULT_BLOCKED_HOSTS.has(host) || extraBlocked.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
      return { valid: false, normalizedUrl: null, reason: 'Internal or loopback hostnames are blocked' };
    }

    const ipFamily = isIP(host);
    if (ipFamily === 4 && isPrivateOrReservedIpv4(host)) {
      return { valid: false, normalizedUrl: null, reason: 'Private or reserved IPv4 address blocked' };
    }
    if (ipFamily === 6 && isPrivateOrReservedIpv6(host)) {
      return { valid: false, normalizedUrl: null, reason: 'Private or reserved IPv6 address blocked' };
    }
  }

  if (parsed.port) {
    const portNum = Number(parsed.port);
    const allowedPorts = options.allowedPorts ?? [80, 443, 8443];
    if (!allowedPorts.includes(portNum)) {
      return { valid: false, normalizedUrl: null, reason: `Port ${portNum} is not permitted` };
    }
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function assertSafeExternalUrl(rawUrl: string, options: UrlValidationOptions = {}): string {
  const result = validateSafeExternalUrl(rawUrl, options);
  if (!result.valid || !result.normalizedUrl) {
    throw new ValidationError(result.reason ?? 'Unsafe external URL');
  }
  return result.normalizedUrl;
}
