import { useState, type FormEvent } from 'react';
import { Download, Plus, StickyNote, Users } from 'lucide-react';
import type { ApplicationPriority, ApplicationStatus } from '@jobtrack/shared';
import { apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface ApplicationItem {
  id: string;
  companyName: string;
  jobTitle: string;
  location: string | null;
  workMode: string;
  status: ApplicationStatus;
  stageKey: string;
  priority: ApplicationPriority;
  expectedSalary: number | null;
  currency: string;
  appliedAt: string | null;
  deadlineAt: string | null;
  updatedAt: string;
}

export function ApplicationsPage({
  initialApplications = [],
}: {
  initialApplications?: ApplicationItem[];
}) {
  const { accessToken } = useAuth();
  const { pushToast } = useToast();
  const [apps, setApps] = useState<ApplicationItem[]>(initialApplications);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchCompany, setSearchCompany] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailApp, setDetailApp] = useState<ApplicationItem | null>(null);
  const [noteText, setNoteText] = useState('');
  const [referrerName, setReferrerName] = useState('');

  // Create form state
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [priority, setPriority] = useState<ApplicationPriority>('medium');
  const [status, setStatus] = useState<ApplicationStatus>('applied');
  const [expectedSalary, setExpectedSalary] = useState('');

  const filtered = apps.filter((a) => {
    if (statusFilter && a.status !== statusFilter) return false;
    if (searchCompany && !a.companyName.toLowerCase().includes(searchCompany.toLowerCase())) {
      return false;
    }
    return true;
  });

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!accessToken) {
      pushToast({ title: 'Sign in to save applications', tone: 'warning' });
      return;
    }
    const created = await apiRequest<ApplicationItem>('/api/v1/applications', {
      method: 'POST',
      token: accessToken,
      body: {
        companyName,
        jobTitle,
        priority,
        status,
        ...(expectedSalary ? { expectedSalary: Number(expectedSalary) } : {}),
      },
    });
    setApps((prev) => [created, ...prev]);
    setCreateOpen(false);
    setCompanyName('');
    setJobTitle('');
    pushToast({ title: 'Application added', tone: 'success' });
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !detailApp || !noteText.trim()) return;
    await apiRequest(`/api/v1/applications/${detailApp.id}/notes`, {
      method: 'POST',
      token: accessToken,
      body: { category: 'general', content: noteText.trim(), isPinned: false },
    });
    setNoteText('');
    pushToast({ title: 'Note saved', tone: 'success' });
  }

  async function addReferral(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !detailApp || !referrerName.trim()) return;
    await apiRequest(`/api/v1/applications/${detailApp.id}/referrals`, {
      method: 'POST',
      token: accessToken,
      body: { referrerName: referrerName.trim(), status: 'requested' },
    });
    setReferrerName('');
    pushToast({ title: 'Referral recorded', tone: 'success' });
  }

  function exportCsvPreview() {
    const header = ['Company', 'Role', 'Status', 'Priority', 'ExpectedSalary', 'UpdatedAt'].join(',');
    const rows = filtered.map((a) =>
      [a.companyName, a.jobTitle, a.status, a.priority, a.expectedSalary ?? '', a.updatedAt]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header, ...rows].join('\n');
    pushToast({
      title: `Prepared CSV (${filtered.length} rows, ${csv.length} bytes)`,
      tone: 'info',
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Applications Tracker"
          subtitle="Track every role from saved draft to offer acceptance."
          actions={
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportCsvPreview}>
                Export CSV
              </Button>
              <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
                New Application
              </Button>
            </div>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <Input
                label="Filter by Company"
                value={searchCompany}
                onChange={(e) => setSearchCompany(e.target.value)}
                placeholder="Stripe, Linear..."
              />
            </div>
            <div style={{ width: 220 }}>
              <Select
                label="Status Filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { label: 'All Statuses', value: '' },
                  { label: 'Saved', value: 'saved' },
                  { label: 'Preparing', value: 'preparing' },
                  { label: 'Applied', value: 'applied' },
                  { label: 'Screening', value: 'screening' },
                  { label: 'Interviewing', value: 'interviewing' },
                  { label: 'Offer Received', value: 'offer_received' },
                  { label: 'Rejected', value: 'rejected' },
                ]}
              />
            </div>
          </div>

          <DataTable
            columns={[
              { key: 'company', header: 'Company', render: (a) => <strong>{a.companyName}</strong> },
              { key: 'role', header: 'Role', render: (a) => a.jobTitle },
              { key: 'status', header: 'Stage', render: (a) => <StatusPill status={a.status} /> },
              {
                key: 'priority',
                header: 'Priority',
                render: (a) => (
                  <Badge tone={a.priority === 'urgent' || a.priority === 'high' ? 'warning' : 'neutral'}>
                    {a.priority}
                  </Badge>
                ),
              },
              {
                key: 'salary',
                header: 'Expected Comp',
                render: (a) =>
                  a.expectedSalary ? `${a.currency} ${a.expectedSalary.toLocaleString()}` : '—',
              },
              {
                key: 'actions',
                header: 'Workspace',
                render: (a) => (
                  <Button size="sm" variant="secondary" onClick={() => setDetailApp(a)}>
                    Open
                  </Button>
                ),
              },
            ]}
            rows={filtered}
            rowKey={(a) => a.id}
            emptyMessage="No applications tracked yet."
          />
        </CardBody>
      </Card>

      <Modal open={createOpen} title="Track New Application" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Company" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Input label="Role Title" required value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          <Select
            label="Initial Stage"
            value={status}
            onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
            options={[
              { label: 'Saved', value: 'saved' },
              { label: 'Preparing', value: 'preparing' },
              { label: 'Applied', value: 'applied' },
              { label: 'Interviewing', value: 'interviewing' },
            ]}
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as ApplicationPriority)}
            options={[
              { label: 'Low', value: 'low' },
              { label: 'Medium', value: 'medium' },
              { label: 'High', value: 'high' },
              { label: 'Urgent', value: 'urgent' },
            ]}
          />
          <Input
            label="Expected Annual Salary"
            type="number"
            value={expectedSalary}
            onChange={(e) => setExpectedSalary(e.target.value)}
          />
          <Button type="submit">Save Application</Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailApp)}
        title={detailApp ? `${detailApp.jobTitle} at ${detailApp.companyName}` : ''}
        onClose={() => setDetailApp(null)}
      >
        {detailApp && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <StatusPill status={detailApp.status} />
              <Badge tone="neutral">{detailApp.workMode}</Badge>
              <Badge tone="neutral">{detailApp.priority}</Badge>
            </div>

            <form onSubmit={addNote} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Textarea
                label="Add Research / Interview Note"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={3}
              />
              <Button size="sm" type="submit" leftIcon={<StickyNote size={14} />}>
                Save Note
              </Button>
            </form>

            <form onSubmit={addReferral} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <Input
                  label="Add Referral Contact"
                  value={referrerName}
                  onChange={(e) => setReferrerName(e.target.value)}
                  placeholder="Contact full name"
                />
              </div>
              <Button size="sm" variant="secondary" type="submit" leftIcon={<Users size={14} />}>
                Add Referral
              </Button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
