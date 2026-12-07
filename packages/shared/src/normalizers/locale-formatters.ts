export function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const targetMs = new Date(isoDate).getTime();
  if (Number.isNaN(targetMs)) return isoDate;

  const diffSeconds = Math.round((targetMs - nowMs) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const isFuture = diffSeconds > 0;

  if (absSeconds < 45) return isFuture ? 'in a few seconds' : 'just now';

  const units: Array<[number, string]> = [
    [60, 'm'],
    [3600, 'h'],
    [86400, 'd'],
    [604800, 'w'],
    [2592000, 'mo'],
  ];

  let label = `${Math.round(absSeconds / 31536000)}y`;
  for (let i = units.length - 1; i >= 0; i--) {
    const [divisor, suffix] = units[i]!;
    if (absSeconds >= divisor) {
      label = `${Math.round(absSeconds / divisor)}${suffix}`;
      break;
    }
  }

  return isFuture ? `in ${label}` : `${label} ago`;
}

export function formatCompactNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}k`;
  return String(Math.round(value));
}

export function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const mins = Math.round(totalMinutes % 60);

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);
  return parts.join(' ');
}

export function formatPercentageDelta(current: number, previous: number): {
  deltaPct: number;
  label: string;
  direction: 'up' | 'down' | 'flat';
} {
  if (previous === 0) {
    if (current === 0) return { deltaPct: 0, label: '0.0%', direction: 'flat' };
    return { deltaPct: 100, label: '+100.0%', direction: 'up' };
  }
  const deltaPct = Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
  if (deltaPct > 0) return { deltaPct, label: `+${deltaPct}%`, direction: 'up' };
  if (deltaPct < 0) return { deltaPct, label: `${deltaPct}%`, direction: 'down' };
  return { deltaPct: 0, label: '0.0%', direction: 'flat' };
}

export type GpaScale = '4.0' | '10.0' | '100';

export function normalizeGpaToTenPoint(score: number, scale: GpaScale): number {
  if (score <= 0) return 0;
  if (scale === '10.0') return Math.min(10, Number(score.toFixed(2)));
  if (scale === '4.0') return Math.min(10, Number(((score / 4.0) * 10).toFixed(2)));
  return Math.min(10, Number((score / 10).toFixed(2)));
}

export function normalizeGpaToFourPoint(score: number, scale: GpaScale): number {
  const tenPoint = normalizeGpaToTenPoint(score, scale);
  return Math.min(4, Number(((tenPoint / 10) * 4).toFixed(2)));
}

export function normalizePhoneE164(raw: string, defaultCountryDialCode = '+1'): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replaceAll(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;

  if (hasPlus) {
    return `+${digits}`;
  }
  const cleanDial = defaultCountryDialCode.startsWith('+')
    ? defaultCountryDialCode
    : `+${defaultCountryDialCode}`;
  return `${cleanDial}${digits}`;
}

export function slugifyIdentifier(input: string, maxLength = 64): string {
  const slug = input
    .toLowerCase()
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
  return slug.slice(0, maxLength).replaceAll(/-+$/g, '') || 'item';
}
