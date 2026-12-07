import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return <span className={`jt-badge jt-badge-${tone}`}>{children}</span>;
}

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  active: 'success',
  completed: 'success',
  offer_accepted: 'success',
  offer_received: 'success',
  interviewing: 'info',
  screening: 'info',
  scheduled: 'info',
  applied: 'info',
  pending_verification: 'warning',
  rescheduled: 'warning',
  preparing: 'warning',
  rejected: 'danger',
  suspended: 'danger',
  cancelled: 'danger',
};

export function StatusPill({ status }: { status: string }) {
  const tone = STATUS_TONE_MAP[status] ?? 'neutral';
  const label = status.replace(/_/g, ' ');
  return <Badge tone={tone}>{label}</Badge>;
}
