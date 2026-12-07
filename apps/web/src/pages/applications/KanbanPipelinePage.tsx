import { useState } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { ApplicationStatus } from '@jobtrack/shared';
import { apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { useToast } from '../../components/ui/Toast';
import type { ApplicationItem } from './ApplicationsPage';

export interface KanbanStageColumn {
  stage: {
    key: ApplicationStatus;
    label: string;
    wipLimit: number | null;
    color: string;
  };
  applications: ApplicationItem[];
  count: number;
  wipExceeded: boolean;
}

const NEXT_STAGE_MAP: Partial<Record<ApplicationStatus, ApplicationStatus>> = {
  saved: 'preparing',
  preparing: 'applied',
  applied: 'screening',
  screening: 'interviewing',
  assessment: 'interviewing',
  interviewing: 'final_round',
  final_round: 'offer_received',
  offer_received: 'offer_accepted',
};

export function KanbanPipelinePage({
  initialColumns = [],
}: {
  initialColumns?: KanbanStageColumn[];
}) {
  const { accessToken } = useAuth();
  const { pushToast } = useToast();
  const [columns, setColumns] = useState<KanbanStageColumn[]>(initialColumns);

  async function advanceStage(app: ApplicationItem) {
    const nextStage = NEXT_STAGE_MAP[app.status];
    if (!nextStage) return;

    if (accessToken) {
      try {
        await apiRequest(`/api/v1/applications/${app.id}/transition`, {
          method: 'POST',
          token: accessToken,
          body: { targetStatus: nextStage },
        });
      } catch (err) {
        pushToast({
          title: 'Transition blocked',
          description: err instanceof Error ? err.message : 'WIP or state rule rejected move',
          tone: 'danger',
        });
        return;
      }
    }

    setColumns((prev) =>
      prev.map((col) => {
        if (col.stage.key === app.status) {
          const remaining = col.applications.filter((a) => a.id !== app.id);
          return { ...col, applications: remaining, count: remaining.length };
        }
        if (col.stage.key === nextStage) {
          const updatedApp: ApplicationItem = { ...app, status: nextStage, stageKey: nextStage };
          const nextApps = [updatedApp, ...col.applications];
          return {
            ...col,
            applications: nextApps,
            count: nextApps.length,
            wipExceeded: col.stage.wipLimit !== null && nextApps.length > col.stage.wipLimit,
          };
        }
        return col;
      })
    );
    pushToast({ title: `Moved ${app.companyName} to ${nextStage.replace(/_/g, ' ')}`, tone: 'success' });
  }

  return (
    <Card>
      <CardHeader
        title="Application Pipeline Kanban"
        subtitle="Manage stage flow, WIP limits, and progression velocity."
      />
      <CardBody>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: 14,
            alignItems: 'start',
          }}
        >
          {columns.map((col) => (
            <div
              key={col.stage.key}
              style={{
                background: 'var(--bg-subtle)',
                borderRadius: 10,
                padding: 12,
                borderTop: `3px solid ${col.stage.color}`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <strong>{col.stage.label}</strong>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {col.wipExceeded && (
                    <Badge tone="danger">
                      <AlertTriangle size={11} /> WIP
                    </Badge>
                  )}
                  <Badge tone="neutral">
                    {col.count}
                    {col.stage.wipLimit ? `/${col.stage.wipLimit}` : ''}
                  </Badge>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {col.applications.map((app) => {
                  const next = NEXT_STAGE_MAP[app.status];
                  return (
                    <div
                      key={app.id}
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-default)',
                        borderRadius: 8,
                        padding: 10,
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>{app.jobTitle}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {app.companyName}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
                        <Badge tone={app.priority === 'high' ? 'warning' : 'neutral'}>
                          {app.priority}
                        </Badge>
                        {next && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Advance ${app.companyName} to ${next}`}
                            onClick={() => advanceStage(app)}
                          >
                            Advance <ArrowRight size={13} />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {col.applications.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: 12 }}>
                    No cards in stage
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
