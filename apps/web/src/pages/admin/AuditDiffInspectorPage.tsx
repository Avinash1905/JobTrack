import React, { useMemo, useState } from 'react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface AuditEventSample {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  timestamp: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

const SAMPLE_AUDIT_DIFFS: AuditEventSample[] = [
  {
    id: 'evt_audit_1',
    actor: 'avinash@jobtrack.dev',
    action: 'stage_changed',
    entityType: 'application',
    timestamp: '2026-12-06T14:22:00Z',
    before: { stageKey: 'applied', status: 'applied', priority: 'medium' },
    after: { stageKey: 'interview', status: 'interviewing', priority: 'high' },
  },
  {
    id: 'evt_audit_2',
    actor: 'admin@jobtrack.dev',
    action: 'role_assigned',
    entityType: 'user',
    timestamp: '2026-12-06T11:05:00Z',
    before: { role: 'student', mfaEnabled: false },
    after: { role: 'placement_officer', mfaEnabled: true },
  },
];

export const AuditDiffInspectorPage: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_AUDIT_DIFFS[0]!.id);
  const active = SAMPLE_AUDIT_DIFFS.find((e) => e.id === selectedId) ?? SAMPLE_AUDIT_DIFFS[0]!;

  const diffRows = useMemo(() => {
    const keys = Array.from(new Set([...Object.keys(active.before), ...Object.keys(active.after)]));
    return keys.map((key) => {
      const prev = JSON.stringify(active.before[key]);
      const next = JSON.stringify(active.after[key]);
      return { key, prev: prev ?? '—', next: next ?? '—', changed: prev !== next };
    });
  }, [active]);

  return (
    <Card>
      <CardHeader
        title="Audit Event JSON Diff Inspector"
        subtitle="Field-level before/after inspection for compliance, RBAC mutations, and pipeline updates"
      />
      <CardBody>
        <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          {SAMPLE_AUDIT_DIFFS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => setSelectedId(ev.id)}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: ev.id === active.id ? '2px solid #2563eb' : '1px solid var(--jt-border, #cbd5e1)',
                background: 'transparent',
                cursor: 'pointer',
                textAlign: 'left',
                fontSize: 12,
              }}
            >
              <strong>{ev.action}</strong> ({ev.entityType})<br />
              <span style={{ opacity: 0.7 }}>{ev.actor}</span>
            </button>
          ))}
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--jt-border, #e2e8f0)' }}>
              <th style={{ padding: 8 }}>Field</th>
              <th style={{ padding: 8 }}>Before</th>
              <th style={{ padding: 8 }}>After</th>
            </tr>
          </thead>
          <tbody>
            {diffRows.map((row) => (
              <tr
                key={row.key}
                style={{
                  borderBottom: '1px solid var(--jt-border, #e2e8f0)',
                  background: row.changed ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                }}
              >
                <td style={{ padding: 8, fontWeight: 600 }}>{row.key}</td>
                <td style={{ padding: 8, color: row.changed ? '#b91c1c' : 'inherit', fontFamily: 'monospace' }}>
                  {row.prev}
                </td>
                <td style={{ padding: 8, color: row.changed ? '#047857' : 'inherit', fontFamily: 'monospace' }}>
                  {row.next}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardBody>
    </Card>
  );
};
