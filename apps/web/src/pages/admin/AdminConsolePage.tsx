import { useState } from 'react';
import { Activity, Flag, Shield, Users } from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
}

export interface FeatureFlagRow {
  key: string;
  enabled: boolean;
  rolloutPercentage: number;
  description: string;
}

export function AdminConsolePage({
  initialUsers = [
    { id: 'usr_1', email: 'avinash@jobtrack.dev', fullName: 'Avinash', role: 'admin', status: 'active' },
    { id: 'usr_2', email: 'student@uni.edu', fullName: 'Riya Patel', role: 'student', status: 'active' },
  ],
  initialFlags = [
    { key: 'ai_cover_letters', enabled: true, rolloutPercentage: 100, description: 'AI cover letter drafting' },
    { key: 'python_nlp_bridge', enabled: true, rolloutPercentage: 50, description: 'Remote Python BM25 ranker' },
  ],
}: {
  initialUsers?: AdminUserRow[];
  initialFlags?: FeatureFlagRow[];
}) {
  const { pushToast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [flags, setFlags] = useState<FeatureFlagRow[]>(initialFlags);

  function toggleUserStatus(userId: string) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' } : u
      )
    );
    pushToast({ title: 'Updated user account status', tone: 'info' });
  }

  function toggleFlag(key: string) {
    setFlags((prev) => prev.map((f) => (f.key === key ? { ...f, enabled: !f.enabled } : f)));
    pushToast({ title: `Toggled feature flag ${key}`, tone: 'success' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="jt-grid-stats">
        <StatCard label="Registered Users" value={users.length} icon={<Users size={18} />} />
        <StatCard label="Active Feature Flags" value={flags.filter((f) => f.enabled).length} icon={<Flag size={18} />} />
        <StatCard label="API Health" value="Healthy" delta="SQLite WAL Online" icon={<Activity size={18} />} />
      </div>

      <Card>
        <CardHeader title="User Directory & Moderation" actions={<Shield size={18} />} />
        <CardBody>
          <DataTable
            columns={[
              { key: 'name', header: 'Name', render: (u) => <strong>{u.fullName}</strong> },
              { key: 'email', header: 'Email', render: (u) => u.email },
              { key: 'role', header: 'Role', render: (u) => <Badge tone="info">{u.role}</Badge> },
              { key: 'status', header: 'Status', render: (u) => <StatusPill status={u.status} /> },
              {
                key: 'actions',
                header: 'Actions',
                render: (u) => (
                  <Button size="sm" variant="secondary" onClick={() => toggleUserStatus(u.id)}>
                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                  </Button>
                ),
              },
            ]}
            rows={users}
            rowKey={(u) => u.id}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Feature Flags & Progressive Rollout" />
        <CardBody>
          <DataTable
            columns={[
              { key: 'key', header: 'Flag Key', render: (f) => <code>{f.key}</code> },
              { key: 'desc', header: 'Description', render: (f) => f.description },
              { key: 'rollout', header: 'Rollout', render: (f) => `${f.rolloutPercentage}%` },
              {
                key: 'state',
                header: 'State',
                render: (f) => (
                  <Button size="sm" variant={f.enabled ? 'primary' : 'secondary'} onClick={() => toggleFlag(f.key)}>
                    {f.enabled ? 'Enabled' : 'Disabled'}
                  </Button>
                ),
              },
            ]}
            rows={flags}
            rowKey={(f) => f.key}
          />
        </CardBody>
      </Card>
    </div>
  );
}
