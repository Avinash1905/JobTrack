export type EntityPrefix =
  | 'usr'
  | 'ses'
  | 'tok'
  | 'key'
  | 'prf'
  | 'res'
  | 'rvn'
  | 'cvl'
  | 'job'
  | 'sch'
  | 'app'
  | 'stg'
  | 'nte'
  | 'evt'
  | 'ref'
  | 'int'
  | 'qst'
  | 'str'
  | 'rbc'
  | 'cmp'
  | 'rec'
  | 'out'
  | 'skl'
  | 'rmp'
  | 'mil'
  | 'drv'
  | 'coh'
  | 'ntf'
  | 'rem'
  | 'sub'
  | 'inv'
  | 'cpn'
  | 'whk'
  | 'wdv'
  | 'imp'
  | 'aud'
  | 'flg';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function generateSortableId(prefix: EntityPrefix, nowMs = Date.now()): string {
  let timePart = '';
  let value = Math.max(0, Math.floor(nowMs));
  for (let i = 0; i < 10; i += 1) {
    timePart = CROCKFORD[value % 32]! + timePart;
    value = Math.floor(value / 32);
  }

  const rand = new Uint8Array(10);
  globalThis.crypto.getRandomValues(rand);
  let randPart = '';
  for (let i = 0; i < 10; i += 1) {
    randPart += CROCKFORD[rand[i]! & 31]!;
  }

  return `${prefix}_${timePart}${randPart}`;
}

export function slugify(input: string, maxLength = 72): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (normalized.length <= maxLength) return normalized || 'item';
  return normalized.slice(0, maxLength).replace(/-+$/g, '') || 'item';
}

export function nowIso(date = new Date()): string {
  return date.toISOString();
}

export function addSeconds(isoOrDate: string | Date, seconds: number): string {
  const base = typeof isoOrDate === 'string' ? new Date(isoOrDate) : new Date(isoOrDate.getTime());
  return new Date(base.getTime() + seconds * 1000).toISOString();
}

export function addDays(isoOrDate: string | Date, days: number): string {
  return addSeconds(isoOrDate, days * 86400);
}

export function addBusinessDays(isoOrDate: string | Date, businessDays: number): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : new Date(isoOrDate.getTime());
  const step = businessDays >= 0 ? 1 : -1;
  let remaining = Math.abs(Math.trunc(businessDays));
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + step);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return date.toISOString();
}

export function diffDays(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  return Math.round((end - start) / 86400000);
}

export function isExpired(expiresAtIso: string, now = new Date()): boolean {
  return new Date(expiresAtIso).getTime() <= now.getTime();
}

export function formatUtcDateOnly(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return d.toISOString().slice(0, 10);
}
